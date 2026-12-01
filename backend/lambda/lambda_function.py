
import json
import boto3
import re
import uuid
from datetime import datetime, timezone
from urllib.parse import unquote
from botocore.exceptions import ClientError
from boto3.dynamodb.conditions import Key

dynamodb = boto3.resource("dynamodb")
table = dynamodb.Table("FlowPilotDB")
VALID_LEAD_STATUSES = {"NEW", "CONTACTED", "CONVERTED"}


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
        return get_leads()

    if method == "PATCH" and path.startswith("/leads/"):
        encoded_lead_id = path[len("/leads/"):]
        if encoded_lead_id and "/" not in encoded_lead_id:
            lead_id = unquote(encoded_lead_id)
            if lead_id and "/" not in lead_id:
                return update_lead_status(event, lead_id)

    return response(404, {"error": "Route not found"})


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
        created_at = datetime.now(timezone.utc).isoformat()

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

        table.put_item(Item=lead)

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


def response(status_code, body):
    return {
        "statusCode": status_code,
        "headers": {
            "Content-Type": "application/json"
        },
        "body": json.dumps(body)
    }
