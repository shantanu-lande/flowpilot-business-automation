
import json
import boto3
import hmac
import math
import re
import uuid
import os
import socket
import time
from datetime import datetime, timezone
from urllib.parse import quote, unquote
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
from botocore.exceptions import ClientError
from boto3.dynamodb.types import TypeSerializer
from boto3.dynamodb.conditions import Key

dynamodb = boto3.resource("dynamodb")
table = dynamodb.Table("FlowPilotDB")
dynamodb_serializer = TypeSerializer()
VALID_LEAD_STATUSES = {"NEW", "CONTACTED", "CONVERTED"}
CHAT_MAX_MESSAGE_LENGTH = 2000
CHAT_MAX_HISTORY_MESSAGES = 12
CHAT_MAX_HISTORY_TEXT_LENGTH = 2000
GEMINI_TIMEOUT_SECONDS = 25
GEMINI_MAX_RETRIES = 2
GEMINI_RETRY_BASE_DELAY_SECONDS = 0.5
GEMINI_MAX_RETRY_DELAY_SECONDS = 2
CHAT_RATE_LIMIT_REQUESTS = 10
CHAT_RATE_LIMIT_WINDOW_SECONDS = 60
CHAT_RATE_LIMIT_MAX_CLIENTS = 10000
_CHAT_RATE_LIMIT_BUCKETS = {}


def lambda_handler(event, context):
    path = event.get("rawPath", "/")
    method = event.get("requestContext", {}).get(
        "http", {}
    ).get("method", "GET")

    if path == "/health" and method == "GET":
        return response(200, {
            "status": "healthy",
            "application": "FlowPilot",
            "message": "FlowPilot API is running"
        })

    if path == "/leads" and method == "POST":
        return create_lead(event)

    if path == "/leads" and method == "GET":
        authorization_error = authorize_admin(event)
        if authorization_error:
            return authorization_error
        return get_leads()

    if path == "/workflows" and method == "GET":
        authorization_error = authorize_admin(event)
        if authorization_error:
            return authorization_error
        return get_workflows()

    if path == "/chat" and method == "POST":
        rate_limit_error = check_chat_rate_limit(event)
        if rate_limit_error:
            return rate_limit_error
        return chat(event)

    if method == "PATCH" and path.startswith("/leads/"):
        authorization_error = authorize_admin(event)
        if authorization_error:
            return authorization_error

        encoded_lead_id = path[len("/leads/"):]
        if encoded_lead_id and "/" not in encoded_lead_id:
            lead_id = unquote(encoded_lead_id)
            if lead_id and "/" not in lead_id:
                return update_lead_status(event, lead_id)

    return response(404, {"error": "Route not found"})


def check_chat_rate_limit(event):
    request_context = event.get("requestContext") or {}
    http_context = request_context.get("http") or {}
    source_ip = http_context.get("sourceIp")
    client_key = source_ip if isinstance(source_ip, str) and source_ip else "unknown"
    now = time.monotonic()

    bucket = _CHAT_RATE_LIMIT_BUCKETS.get(client_key)
    if bucket:
        window_start, request_count = bucket
        elapsed = now - window_start

        if elapsed < CHAT_RATE_LIMIT_WINDOW_SECONDS:
            if request_count >= CHAT_RATE_LIMIT_REQUESTS:
                retry_after = max(
                    1,
                    math.ceil(CHAT_RATE_LIMIT_WINDOW_SECONDS - elapsed)
                )
                return response(
                    429,
                    {"error": "Too many assistant requests. Please try again later."},
                    {"Retry-After": str(retry_after)}
                )

            _CHAT_RATE_LIMIT_BUCKETS[client_key] = (
                window_start,
                request_count + 1
            )
            return None

        del _CHAT_RATE_LIMIT_BUCKETS[client_key]

    if len(_CHAT_RATE_LIMIT_BUCKETS) >= CHAT_RATE_LIMIT_MAX_CLIENTS:
        expired_clients = [
            key
            for key, (window_start, _) in _CHAT_RATE_LIMIT_BUCKETS.items()
            if now - window_start >= CHAT_RATE_LIMIT_WINDOW_SECONDS
        ]
        for key in expired_clients:
            del _CHAT_RATE_LIMIT_BUCKETS[key]

        if len(_CHAT_RATE_LIMIT_BUCKETS) >= CHAT_RATE_LIMIT_MAX_CLIENTS:
            return response(
                429,
                {"error": "Too many assistant requests. Please try again later."},
                {"Retry-After": str(CHAT_RATE_LIMIT_WINDOW_SECONDS)}
            )

    _CHAT_RATE_LIMIT_BUCKETS[client_key] = (now, 1)
    return None


def authorize_admin(event):
    expected_token = os.environ.get("ADMIN_API_TOKEN")
    if not expected_token:
        return response(503, {
            "error": "Admin authorization is not configured"
        })

    headers = event.get("headers") or {}
    authorization = next(
        (
            value
            for name, value in headers.items()
            if name.lower() == "authorization"
        ),
        ""
    )
    parts = authorization.split(None, 1) if isinstance(authorization, str) else []

    if (
        len(parts) != 2
        or parts[0].lower() != "bearer"
        or not hmac.compare_digest(
            parts[1].encode("utf-8"),
            expected_token.encode("utf-8")
        )
    ):
        return response(
            401,
            {"error": "Unauthorized"},
            {"WWW-Authenticate": "Bearer"}
        )

    return None


def create_lead(event):
    try:
        body = event.get("body")

        if not body:
            return response(400, {"error": "Request body is required"})

        data = json.loads(body)

        name = str(data.get("name", "")).strip()
        email = str(data.get("email", "")).strip().lower()
        phone = str(data.get("phone", "")).strip()
        course = str(data.get("course", "")).strip()
        message = str(data.get("message", "")).strip()

        if not name or not email or not course:
            return response(400, {
                "error": "Name, email and course are required"
            })

        if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email):
            return response(400, {"error": "Invalid email address"})

        if len(name) > 100 or len(email) > 254:
            return response(400, {"error": "Input is too long"})

        if len(phone) > 20 or len(course) > 100 or len(message) > 1000:
            return response(400, {"error": "Input is too long"})

        lead_id = str(uuid.uuid4())
        created_at_datetime = datetime.now(timezone.utc)
        created_at = created_at_datetime.isoformat()

        lead = {
            "PK": "LEADS",
            "SK": f"LEAD#{lead_id}",
            "lead_id": lead_id,
            "name": name,
            "email": email,
            "phone": phone,
            "course": course,
            "message": message,
            "status": "NEW",
            "created_at": created_at
        }

        event_id = str(uuid.uuid4())
        workflow_event = {
            "PK": "WORKFLOWS",
            "SK": (
                "EVENT#"
                f"{created_at_datetime.strftime('%Y%m%dT%H%M%S.%fZ')}"
                f"#{event_id}"
            ),
            "event_id": event_id,
            "event_type": "LEAD_CREATED",
            "lead_id": lead_id,
            "lead_name": name,
            "course": course,
            "created_at": created_at,
            "execution_status": "SUCCEEDED"
        }

        dynamodb.meta.client.transact_write_items(
            TransactItems=[
                {
                    "Put": {
                        "TableName": table.name,
                        "Item": {
                            key: dynamodb_serializer.serialize(value)
                            for key, value in item.items()
                        },
                        "ConditionExpression": (
                            "attribute_not_exists(PK) "
                            "AND attribute_not_exists(SK)"
                        )
                    }
                }
                for item in (lead, workflow_event)
            ]
        )

        return response(201, {
            "success": True,
            "message": "Your enquiry has been submitted successfully",
            "lead_id": lead_id,
            "status": "NEW"
        })

    except json.JSONDecodeError:
        return response(400, {"error": "Invalid JSON request"})

    except Exception as error:
        print("Lead creation failed:", str(error))
        return response(500, {
            "error": "Unable to submit your enquiry right now"
        })


def get_leads():
    try:
        result = table.query(
            KeyConditionExpression=Key("PK").eq("LEADS"),
            Limit=100
        )

        leads = result.get("Items", [])

        # Show newest leads first
        leads.sort(
            key=lambda lead: lead.get("created_at", ""),
            reverse=True
        )

        # Hide internal DynamoDB keys from the frontend
        formatted_leads = [
            {
                key: value
                for key, value in lead.items()
                if key not in ("PK", "SK")
            }
            for lead in leads
        ]

        return response(200, {
            "success": True,
            "count": len(formatted_leads),
            "leads": formatted_leads
        })

    except Exception as error:
        print("Lead retrieval failed:", str(error))
        return response(500, {
            "error": "Unable to retrieve leads right now"
        })


def get_workflows():
    try:
        result = table.query(
            KeyConditionExpression=Key("PK").eq("WORKFLOWS"),
            Limit=100,
            ScanIndexForward=False
        )

        events = [
            {
                key: value
                for key, value in workflow_event.items()
                if key not in ("PK", "SK")
            }
            for workflow_event in result.get("Items", [])
        ]

        return response(200, {
            "success": True,
            "count": len(events),
            "events": events
        })

    except Exception as error:
        print("Workflow retrieval failed:", str(error))
        return response(500, {
            "error": "Unable to retrieve workflow events right now"
        })


def update_lead_status(event, lead_id):
    try:
        body = event.get("body")

        if not body:
            return response(400, {"error": "Request body is required"})

        try:
            data = json.loads(body)
        except (json.JSONDecodeError, TypeError, UnicodeDecodeError):
            return response(400, {"error": "Invalid JSON request"})

        if not isinstance(data, dict):
            return response(400, {"error": "Request body must be a JSON object"})

        status = data.get("status")
        if not isinstance(status, str) or status not in VALID_LEAD_STATUSES:
            return response(400, {
                "error": "Status must be NEW, CONTACTED or CONVERTED"
            })

        updated_at = datetime.now(timezone.utc).isoformat()
        result = table.update_item(
            Key={
                "PK": "LEADS",
                "SK": f"LEAD#{lead_id}"
            },
            UpdateExpression="SET #status = :status, updated_at = :updated_at",
            ConditionExpression="attribute_exists(PK) AND attribute_exists(SK)",
            ExpressionAttributeNames={
                "#status": "status"
            },
            ExpressionAttributeValues={
                ":status": status,
                ":updated_at": updated_at
            },
            ReturnValues="ALL_NEW"
        )

        lead = result.get("Attributes")
        if not lead:
            print("Lead status update returned no updated item:", lead_id)
            return response(500, {
                "error": "Unable to update lead status right now"
            })

        formatted_lead = {
            key: value
            for key, value in lead.items()
            if key not in ("PK", "SK")
        }

        return response(200, {
            "success": True,
            "lead": formatted_lead
        })

    except ClientError as error:
        error_code = error.response.get("Error", {}).get("Code")
        if error_code == "ConditionalCheckFailedException":
            return response(404, {"error": "Lead not found"})

        print("Lead status update failed:", str(error))
        return response(500, {
            "error": "Unable to update lead status right now"
        })

    except Exception as error:
        print("Lead status update failed:", str(error))
        return response(500, {
            "error": "Unable to update lead status right now"
        })


def chat(event):
    body = event.get("body")
    if not body:
        return response(400, {"error": "Request body is required"})

    try:
        data = json.loads(body)
    except (json.JSONDecodeError, TypeError, UnicodeDecodeError):
        return response(400, {"error": "Invalid JSON request"})

    if not isinstance(data, dict):
        return response(400, {"error": "Request body must be a JSON object"})

    message = data.get("message")
    if not isinstance(message, str) or not message.strip():
        return response(400, {"error": "A message is required"})
    message = message.strip()
    if len(message) > CHAT_MAX_MESSAGE_LENGTH:
        return response(400, {
            "error": f"Message must be {CHAT_MAX_MESSAGE_LENGTH} characters or fewer"
        })

    history = data.get("history", [])
    if not isinstance(history, list):
        return response(400, {"error": "Conversation history must be a list"})
    if len(history) > CHAT_MAX_HISTORY_MESSAGES:
        return response(400, {
            "error": (
                "Conversation history must contain "
                f"{CHAT_MAX_HISTORY_MESSAGES} messages or fewer"
            )
        })

    contents = []
    for item in history:
        if not isinstance(item, dict) or item.get("role") not in ("user", "model"):
            return response(400, {
                "error": "Each history message must have a user or model role"
            })

        text = item.get("text")
        if not isinstance(text, str) or not text.strip():
            return response(400, {
                "error": "Each history message must contain text"
            })
        if len(text) > CHAT_MAX_HISTORY_TEXT_LENGTH:
            return response(400, {
                "error": (
                    "Each history message must be "
                    f"{CHAT_MAX_HISTORY_TEXT_LENGTH} characters or fewer"
                )
            })

        contents.append({
            "role": item["role"],
            "parts": [{"text": text.strip()}]
        })

    contents.append({
        "role": "user",
        "parts": [{"text": message}]
    })

    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key:
        return response(503, {"error": "The AI assistant is not configured"})

    model = os.environ.get("GEMINI_MODEL", "gemini-2.5-flash").strip()
    if not model:
        return response(500, {"error": "The AI assistant model is not configured"})

    endpoint = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        f"{quote(model, safe='')}:generateContent"
    )
    request_body = {
        "systemInstruction": {
            "parts": [{
                "text": (
                    "You are FlowPilot's friendly AI business assistant. "
                    "Respond naturally, clearly, and helpfully. Treat the "
                    "provided conversation history as context: remember "
                    "relevant details, answer follow-up questions in that "
                    "context, and do not ask the user to repeat information "
                    "they have already provided. Give practical, actionable "
                    "guidance about business operations, lead management, and "
                    "workflow automation. Ask a concise follow-up only when "
                    "important information is missing. Use readable Markdown "
                    "when it improves the answer, including lists, headings, "
                    "tables, or fenced code blocks as appropriate. Be clear "
                    "about uncertainty, and never claim access to the user's "
                    "account, leads, or systems unless that information was "
                    "provided in the conversation."
                )
            }]
        },
        "contents": contents,
        "generationConfig": {"maxOutputTokens": 700}
    }
    request = Request(
        endpoint,
        data=json.dumps(request_body).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "x-goog-api-key": api_key
        },
        method="POST"
    )

    upstream_data = None
    for attempt in range(GEMINI_MAX_RETRIES + 1):
        try:
            with urlopen(request, timeout=GEMINI_TIMEOUT_SECONDS) as upstream:
                upstream_data = json.loads(upstream.read().decode("utf-8"))
            break
        except HTTPError as error:
            status_code = error.code
            retry_after = (error.headers or {}).get("Retry-After")
            error.close()

            if status_code == 429 or 500 <= status_code <= 599:
                if attempt < GEMINI_MAX_RETRIES:
                    time.sleep(gemini_retry_delay(attempt, retry_after))
                    continue
                print("Gemini request exhausted retries with HTTP status:", status_code)
                return response(503, {
                    "error": (
                        "The assistant is temporarily unavailable. "
                        "Please try again shortly"
                    )
                })

            print("Gemini request failed with HTTP status:", status_code)
            return response(502, {
                "error": "The assistant service could not process the request"
            })
        except (socket.timeout, TimeoutError):
            if attempt < GEMINI_MAX_RETRIES:
                time.sleep(gemini_retry_delay(attempt))
                continue
            return response(504, {"error": "The assistant request timed out"})
        except URLError as error:
            reason = error.reason
            if attempt < GEMINI_MAX_RETRIES:
                time.sleep(gemini_retry_delay(attempt))
                continue
            if isinstance(reason, (socket.timeout, TimeoutError)):
                return response(504, {"error": "The assistant request timed out"})
            print("Gemini connection failed:", type(reason).__name__)
            return response(502, {
                "error": "Unable to connect to the assistant service"
            })
        except (json.JSONDecodeError, UnicodeDecodeError):
            print("Gemini returned a malformed response")
            return response(502, {
                "error": "The assistant service returned an invalid response"
            })
        except Exception as error:
            print("Gemini request failed:", type(error).__name__)
            return response(502, {
                "error": "The assistant service could not process the request"
            })

    if not isinstance(upstream_data, dict):
        print("Gemini returned an invalid response structure")
        return response(502, {
            "error": "The assistant service returned an invalid response"
        })

    try:
        candidates = upstream_data.get("candidates", [])
        parts = candidates[0].get("content", {}).get("parts", [])
        reply = "\n".join(
            part["text"]
            for part in parts
            if isinstance(part.get("text"), str) and part["text"].strip()
        ).strip()
    except (AttributeError, IndexError, TypeError):
        reply = ""

    if not reply:
        return response(502, {
            "error": "The assistant did not return a response. Please try again"
        })

    return response(200, {"success": True, "reply": reply})


def gemini_retry_delay(attempt, retry_after=None):
    if retry_after:
        try:
            return min(
                max(float(retry_after), 0),
                GEMINI_MAX_RETRY_DELAY_SECONDS
            )
        except ValueError:
            pass

    return min(
        GEMINI_RETRY_BASE_DELAY_SECONDS * (2 ** attempt),
        GEMINI_MAX_RETRY_DELAY_SECONDS
    )


def response(status_code, body, additional_headers=None):
    headers = {"Content-Type": "application/json"}
    if additional_headers:
        headers.update(additional_headers)

    return {
        "statusCode": status_code,
        "headers": headers,
        "body": json.dumps(body)
    }
