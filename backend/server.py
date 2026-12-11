import http.server
import json
import socketserver
from typing import Any
from urllib.parse import parse_qs, urlparse

from app.ml.service import MetaShieldService

PORT = 8000
MAX_BODY_BYTES = 64 * 1024  # 64 KB cap against memory-exhaustion DoS
ALLOWED_ORIGINS = {
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:3002",
    "http://127.0.0.1:3002",
}

DEFAULT_SERVICE = MetaShieldService()


class ThreadingTCPServer(socketserver.ThreadingMixIn, socketserver.TCPServer):
    allow_reuse_address = True
    daemon_threads = True


def create_handler(service: MetaShieldService):
    class MetaShieldAPIHandler(http.server.BaseHTTPRequestHandler):
        def log_message(self, format: str, *args: Any) -> None:
            return

        def _send_security_and_cors_headers(self) -> None:
            origin = self.headers.get("Origin")
            if origin in ALLOWED_ORIGINS:
                self.send_header("Access-Control-Allow-Origin", origin)
                self.send_header("Vary", "Origin")
            else:
                self.send_header("Access-Control-Allow-Origin", "http://localhost:3000")
            self.send_header("Access-Control-Allow-Methods", "GET, OPTIONS, POST")
            self.send_header(
                "Access-Control-Allow-Headers",
                "X-Requested-With, Content-Type, Authorization, X-API-Key",
            )
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("X-Frame-Options", "DENY")
            self.send_header("Referrer-Policy", "no-referrer")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Security-Policy", "default-src 'none'")

        def _send_json(self, status_code: int, payload: Any, extra_headers: dict | None = None) -> None:
            body = json.dumps(payload).encode("utf-8")
            self.send_response(status_code)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            if extra_headers:
                for k, v in extra_headers.items():
                    self.send_header(k, v)
            self._send_security_and_cors_headers()
            self.end_headers()
            self.wfile.write(body)

        def _require_auth(self) -> bool:
            ok = service.is_authorized(
                self.headers.get("X-API-Key"),
                self.headers.get("Authorization"),
            )
            if not ok:
                self._send_json(
                    401,
                    {"error": "Unauthorized: valid API key required"},
                    extra_headers={"WWW-Authenticate": "Bearer"},
                )
            return ok

        def do_OPTIONS(self) -> None:
            self.send_response(204)
            self._send_security_and_cors_headers()
            self.end_headers()

        def do_GET(self) -> None:
            client_ip = self.client_address[0]
            if not service.check_rate_limit(client_ip):
                self._send_json(429, {"error": "Rate limit exceeded"})
                return

            parsed = urlparse(self.path)
            path = parsed.path

            if path == "/api/v1/events":
                self._send_json(200, service.list_events())
                return

            if path.startswith("/api/v1/events/"):
                event_id = path.split("/")[-1]
                match = service.get_event(event_id)
                if match:
                    self._send_json(200, match)
                else:
                    self._send_json(404, {"error": "Event not found"})
                return

            if path == "/api/v1/metrics":
                self._send_json(200, service.get_metrics())
                return

            if path == "/api/v1/models/evaluate":
                if not self._require_auth():
                    return
                qs = parse_qs(parsed.query)
                use_variance = qs.get("variance", ["true"])[0].lower() != "false"
                use_novelty = qs.get("novelty", ["true"])[0].lower() != "false"
                self._send_json(200, service.evaluate_models(use_variance, use_novelty))
                return

            if path == "/api/v1/fewshot/catalog":
                self._send_json(200, service.get_fewshot_catalog())
                return

            self._send_json(404, {"error": "Endpoint not found"})

        def do_POST(self) -> None:
            client_ip = self.client_address[0]
            if not service.check_rate_limit(client_ip):
                self._send_json(429, {"error": "Rate limit exceeded"})
                return

            if not self._require_auth():
                return

            raw_len = self.headers.get("Content-Length", "0")
            try:
                content_length = int(raw_len)
            except ValueError:
                self._send_json(400, {"error": "Invalid Content-Length header"})
                return

            if content_length < 0:
                self._send_json(400, {"error": "Negative Content-Length"})
                return
            if content_length > MAX_BODY_BYTES:
                self._send_json(413, {"error": "Payload exceeds 64 KB safety limit"})
                return

            post_data = self.rfile.read(content_length) if content_length > 0 else b"{}"
            try:
                body = json.loads(post_data.decode("utf-8"))
            except (UnicodeDecodeError, json.JSONDecodeError):
                self._send_json(400, {"error": "Invalid UTF-8 JSON payload"})
                return

            path = urlparse(self.path).path
            if path == "/api/v1/events":
                status_code, resp = service.ingest_event(body)
                self._send_json(status_code, resp)
                return

            if path == "/api/v1/adapt":
                status_code, resp = service.adapt_prototypes(body)
                self._send_json(status_code, resp)
                return

            self._send_json(404, {"error": "Endpoint not found"})

    return MetaShieldAPIHandler


if __name__ == "__main__":
    handler_cls = create_handler(DEFAULT_SERVICE)
    with ThreadingTCPServer(("", PORT), handler_cls) as httpd:
        print(f"MetaShield-X Native Intelligence Server active on port {PORT}")
        httpd.serve_forever()
