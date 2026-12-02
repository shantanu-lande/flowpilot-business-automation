import importlib.util
import json
import socket
import sys
import types
import unittest
from pathlib import Path
from urllib.error import HTTPError
from unittest.mock import Mock, patch


class FakeClientError(Exception):
    pass


class FakeTypeSerializer:
    def serialize(self, value):
        if not isinstance(value, str):
            raise TypeError("Test serializer only accepts strings")
        return {"S": value}


class FakeKey:
    def __init__(self, name):
        self.name = name

    def eq(self, value):
        return (self.name, value)


class FakeTable:
    name = "FlowPilotDB"

    def __init__(self):
        self.query = Mock(return_value={"Items": []})


class FakeResponse:
    def __init__(self, body):
        self.body = body

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        return False

    def read(self):
        return self.body


class FakeDynamoResource:
    def __init__(self):
        self.table = FakeTable()
        self.meta = types.SimpleNamespace(
            client=types.SimpleNamespace(transact_write_items=Mock())
        )

    def Table(self, name):
        if name != "FlowPilotDB":
            raise AssertionError(f"Unexpected table: {name}")
        return self.table


def load_lambda_module():
    resource = FakeDynamoResource()
    boto3_module = types.ModuleType("boto3")
    boto3_module.resource = Mock(return_value=resource)

    dynamodb_module = types.ModuleType("boto3.dynamodb")
    dynamodb_module.__path__ = []
    conditions_module = types.ModuleType("boto3.dynamodb.conditions")
    conditions_module.Key = FakeKey
    types_module = types.ModuleType("boto3.dynamodb.types")
    types_module.TypeSerializer = FakeTypeSerializer
    boto3_module.dynamodb = dynamodb_module

    botocore_module = types.ModuleType("botocore")
    botocore_module.__path__ = []
    exceptions_module = types.ModuleType("botocore.exceptions")
    exceptions_module.ClientError = FakeClientError

    stub_modules = {
        "boto3": boto3_module,
        "boto3.dynamodb": dynamodb_module,
        "boto3.dynamodb.conditions": conditions_module,
        "boto3.dynamodb.types": types_module,
        "botocore": botocore_module,
        "botocore.exceptions": exceptions_module,
    }

    module_path = (
        Path(__file__).parents[1] / "lambda" / "lambda_function.py"
    )
    spec = importlib.util.spec_from_file_location(
        "flowpilot_lambda_under_test",
        module_path
    )
    module = importlib.util.module_from_spec(spec)
    with patch.dict(sys.modules, stub_modules):
        spec.loader.exec_module(module)
    return module, resource


class LeadWorkflowTransactionTests(unittest.TestCase):
    def setUp(self):
        self.lambda_module, self.resource = load_lambda_module()

    def test_lead_and_workflow_event_are_written_in_one_transaction(self):
        event = {
            "body": json.dumps({
                "name": "Asha Patel",
                "email": "asha@example.com",
                "phone": "1234567890",
                "course": "Automation",
                "message": "Please contact me",
            })
        }

        result = self.lambda_module.create_lead(event)

        self.assertEqual(result["statusCode"], 201)
        response_body = json.loads(result["body"])
        self.assertTrue(response_body["success"])

        transaction = self.resource.meta.client.transact_write_items
        transaction.assert_called_once()
        transact_items = transaction.call_args.kwargs["TransactItems"]
        self.assertEqual(len(transact_items), 2)

        lead = transact_items[0]["Put"]["Item"]
        self.assertEqual(lead["PK"], {"S": "LEADS"})
        self.assertEqual(lead["SK"]["S"], f"LEAD#{response_body['lead_id']}")
        self.assertEqual(lead["status"], {"S": "NEW"})

        workflow_event = transact_items[1]["Put"]["Item"]
        self.assertEqual(workflow_event["PK"], {"S": "WORKFLOWS"})
        self.assertTrue(workflow_event["SK"]["S"].startswith("EVENT#"))
        self.assertEqual(workflow_event["event_type"], {"S": "LEAD_CREATED"})
        self.assertEqual(
            workflow_event["lead_id"],
            {"S": response_body["lead_id"]}
        )
        self.assertEqual(
            workflow_event["execution_status"],
            {"S": "SUCCEEDED"}
        )

    def test_transaction_failure_returns_error_not_success(self):
        self.resource.meta.client.transact_write_items.side_effect = RuntimeError(
            "DynamoDB transaction failed"
        )

        result = self.lambda_module.create_lead({
            "body": json.dumps({
                "name": "Asha Patel",
                "email": "asha@example.com",
                "course": "Automation",
            })
        })

        self.assertEqual(result["statusCode"], 500)
        response_body = json.loads(result["body"])
        self.assertFalse(response_body.get("success", False))

    def test_workflow_request_without_bearer_token_is_unauthorized(self):
        with patch.dict("os.environ", {"ADMIN_API_TOKEN": "test-token"}):
            result = self.lambda_module.lambda_handler({
                "rawPath": "/workflows",
                "requestContext": {"http": {"method": "GET"}},
                "headers": {},
            }, None)

        self.assertEqual(result["statusCode"], 401)
        self.resource.table.query.assert_not_called()

    def test_authenticated_workflow_request_returns_event_details(self):
        self.resource.table.query.return_value = {
            "Items": [{
                "PK": "WORKFLOWS",
                "SK": "EVENT#20261201T120000.000000Z#event-id",
                "event_id": "event-id",
                "event_type": "LEAD_CREATED",
                "lead_id": "lead-id",
                "created_at": "2026-12-01T12:00:00+00:00",
                "execution_status": "SUCCEEDED",
            }]
        }

        with patch.dict("os.environ", {"ADMIN_API_TOKEN": "test-token"}):
            result = self.lambda_module.lambda_handler({
                "rawPath": "/workflows",
                "requestContext": {"http": {"method": "GET"}},
                "headers": {"authorization": "Bearer test-token"},
            }, None)

        self.assertEqual(result["statusCode"], 200)
        body = json.loads(result["body"])
        self.assertEqual(body["count"], 1)
        self.assertEqual(body["events"][0]["event_type"], "LEAD_CREATED")
        self.assertEqual(body["events"][0]["lead_id"], "lead-id")
        self.assertEqual(
            body["events"][0]["created_at"],
            "2026-12-01T12:00:00+00:00"
        )
        self.assertEqual(
            body["events"][0]["execution_status"],
            "SUCCEEDED"
        )
        self.assertNotIn("PK", body["events"][0])
        self.assertNotIn("SK", body["events"][0])


class ChatbotRequestTests(unittest.TestCase):
    def setUp(self):
        self.lambda_module, _ = load_lambda_module()

    def make_event(self, history=None):
        return {
            "body": json.dumps({
                "message": "And how should I follow up?",
                "history": history or [],
            })
        }

    def make_gemini_response(self, text="A helpful follow-up."):
        return FakeResponse(json.dumps({
            "candidates": [{
                "content": {
                    "parts": [{"text": text}]
                }
            }]
        }).encode("utf-8"))

    def make_http_error(self, status_code, headers=None):
        return HTTPError(
            "https://generativelanguage.googleapis.com/",
            status_code,
            "Provider error",
            headers or {},
            None
        )

    def test_chat_uses_key_header_and_sends_context_to_gemini(self):
        history = [
            {"role": "user", "text": "I run a small training business."},
            {"role": "model", "text": "I can help with that."},
        ]
        with (
            patch.dict("os.environ", {"GEMINI_API_KEY": "test-secret"}),
            patch.object(
                self.lambda_module,
                "urlopen",
                return_value=self.make_gemini_response()
            ) as urlopen,
        ):
            result = self.lambda_module.chat(self.make_event(history))

        self.assertEqual(result["statusCode"], 200)
        self.assertNotIn("test-secret", result["body"])
        request = urlopen.call_args.args[0]
        self.assertIn("gemini-2.5-flash:generateContent", request.full_url)
        self.assertNotIn("test-secret", request.full_url)
        self.assertEqual(
            request.get_header("X-goog-api-key"),
            "test-secret"
        )

        request_body = json.loads(request.data.decode("utf-8"))
        self.assertIn("conversation history", request_body["systemInstruction"]["parts"][0]["text"])
        self.assertEqual(
            request_body["contents"],
            [
                {
                    "role": "user",
                    "parts": [{"text": "I run a small training business."}]
                },
                {
                    "role": "model",
                    "parts": [{"text": "I can help with that."}]
                },
                {
                    "role": "user",
                    "parts": [{"text": "And how should I follow up?"}]
                },
            ]
        )

    def test_temporary_provider_failure_is_retried_then_succeeds(self):
        with (
            patch.dict("os.environ", {"GEMINI_API_KEY": "test-secret"}),
            patch.object(
                self.lambda_module,
                "urlopen",
                side_effect=[
                    self.make_http_error(503),
                    self.make_gemini_response()
                ]
            ) as urlopen,
            patch.object(self.lambda_module.time, "sleep") as sleep,
        ):
            result = self.lambda_module.chat(self.make_event())

        self.assertEqual(result["statusCode"], 200)
        self.assertEqual(urlopen.call_count, 2)
        sleep.assert_called_once_with(0.5)

    def test_rate_limit_retries_are_bounded_and_return_safe_error(self):
        with (
            patch.dict("os.environ", {"GEMINI_API_KEY": "test-secret"}),
            patch.object(
                self.lambda_module,
                "urlopen",
                side_effect=[
                    self.make_http_error(429),
                    self.make_http_error(429),
                    self.make_http_error(429),
                ]
            ) as urlopen,
            patch.object(self.lambda_module.time, "sleep") as sleep,
        ):
            result = self.lambda_module.chat(self.make_event())

        self.assertEqual(result["statusCode"], 503)
        self.assertEqual(urlopen.call_count, 3)
        self.assertEqual(
            [call.args[0] for call in sleep.call_args_list],
            [0.5, 1.0]
        )
        self.assertNotIn("test-secret", result["body"])

    def test_timeouts_are_retried_a_bounded_number_of_times(self):
        with (
            patch.dict("os.environ", {"GEMINI_API_KEY": "test-secret"}),
            patch.object(
                self.lambda_module,
                "urlopen",
                side_effect=[socket.timeout(), socket.timeout(), socket.timeout()]
            ) as urlopen,
            patch.object(self.lambda_module.time, "sleep") as sleep,
        ):
            result = self.lambda_module.chat(self.make_event())

        self.assertEqual(result["statusCode"], 504)
        self.assertEqual(urlopen.call_count, 3)
        self.assertEqual(sleep.call_count, 2)
        self.assertNotIn("test-secret", result["body"])

    def test_malformed_provider_response_returns_safe_error_without_retry(self):
        with (
            patch.dict("os.environ", {"GEMINI_API_KEY": "test-secret"}),
            patch.object(
                self.lambda_module,
                "urlopen",
                return_value=FakeResponse(b'{"candidates":')
            ) as urlopen,
        ):
            result = self.lambda_module.chat(self.make_event())

        self.assertEqual(result["statusCode"], 502)
        self.assertEqual(urlopen.call_count, 1)
        self.assertNotIn("test-secret", result["body"])


class ChatRateLimitTests(unittest.TestCase):
    def setUp(self):
        self.lambda_module, _ = load_lambda_module()

    def make_chat_event(self, source_ip="203.0.113.10"):
        return {
            "rawPath": "/chat",
            "requestContext": {
                "http": {
                    "method": "POST",
                    "sourceIp": source_ip,
                }
            },
            "body": json.dumps({"message": "Hello", "history": []}),
        }

    def test_chat_limit_returns_429_and_retry_after(self):
        with (
            patch.object(self.lambda_module, "chat", return_value={
                "statusCode": 200,
                "headers": {"Content-Type": "application/json"},
                "body": '{"success": true}',
            }) as chat,
            patch.object(self.lambda_module.time, "monotonic", return_value=100),
        ):
            for _ in range(self.lambda_module.CHAT_RATE_LIMIT_REQUESTS):
                result = self.lambda_module.lambda_handler(
                    self.make_chat_event(),
                    None
                )
                self.assertEqual(result["statusCode"], 200)

            limited_result = self.lambda_module.lambda_handler(
                self.make_chat_event(),
                None
            )

        self.assertEqual(limited_result["statusCode"], 429)
        self.assertEqual(limited_result["headers"]["Retry-After"], "60")
        self.assertEqual(chat.call_count, self.lambda_module.CHAT_RATE_LIMIT_REQUESTS)

    def test_lead_submission_is_not_affected_by_chat_limit(self):
        with patch.object(self.lambda_module.time, "monotonic", return_value=100):
            for _ in range(self.lambda_module.CHAT_RATE_LIMIT_REQUESTS + 1):
                self.lambda_module.lambda_handler(
                    self.make_chat_event(),
                    None
                )

            lead_result = self.lambda_module.lambda_handler({
                "rawPath": "/leads",
                "requestContext": {"http": {"method": "POST"}},
                "body": json.dumps({
                    "name": "Asha Patel",
                    "email": "asha@example.com",
                    "course": "Automation",
                }),
            }, None)

        self.assertEqual(lead_result["statusCode"], 201)

    def test_chat_limit_resets_after_window(self):
        time_values = [100] * (
            self.lambda_module.CHAT_RATE_LIMIT_REQUESTS + 1
        ) + [160]
        with (
            patch.object(self.lambda_module, "chat", return_value={
                "statusCode": 200,
                "headers": {"Content-Type": "application/json"},
                "body": '{"success": true}',
            }) as chat,
            patch.object(
                self.lambda_module.time,
                "monotonic",
                side_effect=time_values
            ),
        ):
            for _ in range(self.lambda_module.CHAT_RATE_LIMIT_REQUESTS + 1):
                self.lambda_module.lambda_handler(self.make_chat_event(), None)
            result = self.lambda_module.lambda_handler(
                self.make_chat_event(),
                None
            )

        self.assertEqual(result["statusCode"], 200)
        self.assertEqual(
            chat.call_count,
            self.lambda_module.CHAT_RATE_LIMIT_REQUESTS + 1
        )


if __name__ == "__main__":
    unittest.main()
