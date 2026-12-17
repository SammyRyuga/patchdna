from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from threading import Thread
from urllib.parse import parse_qs, urlparse

import httpx

from app.contracts import Diagnosis, Repair
from app.reasoning import GroqReasoner


@contextmanager
def hindsight_server():
    """Local stand-in for the HTTP service. The app still uses the real SDK."""
    state = {"documents": {}, "requests": [], "offline": False}

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def handle_request(self):
            url = urlparse(self.path)
            parts = url.path.split("/")
            bank = parts[4]
            length = int(self.headers.get("Content-Length", 0))
            request = json.loads(self.rfile.read(length)) if length else {}
            state["requests"].append((self.command, url.path, request))
            assert self.headers["Authorization"] == "Bearer test-hindsight"
            documents = state["documents"].setdefault(bank, {})
            if state["offline"]:
                self.reply({"detail": "test offline"}, 403)
            elif self.command == "PUT":
                traits = {"skepticism": 3, "literalism": 3, "empathy": 3}
                self.reply({"bank_id": bank, "name": bank, "mission": "", "disposition": traits})
            elif url.path.endswith("/documents"):
                query = parse_qs(url.query)
                rows = [{"id": id_, "document_metadata": item["metadata"]} for id_, item in documents.items()]
                limit = int(query.get("limit", ["20"])[0])
                offset = int(query.get("offset", ["0"])[0])
                self.reply({"items": rows[offset:offset + limit], "total": len(rows), "limit": limit, "offset": offset})
            elif url.path.endswith("/recall"):
                rows = [{"id": f"fact-{id_}", "document_id": id_, "metadata": None if index == 0 else item["metadata"],
                         "text": item["content"].splitlines()[0], "type": "experience"}
                        for index, (id_, item) in enumerate(documents.items()) if set(request["tags"]) <= set(item["tags"])]
                self.reply({"results": rows})
            elif url.path.endswith("/reflect"):
                self.reply({"text": "Synthetic HTTP fixture summary", "based_on": {"memories": [{"id": "reflect-fact", "text": "fixture fact"}]}})
            else:
                for item in request["items"]:
                    documents[item["document_id"]] = item
                self.reply({"success": True, "async": False, "bank_id": bank, "items_count": len(request["items"])})

        def reply(self, payload, status=200):
            value = json.dumps(payload).encode()
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(value)))
            self.end_headers()
            self.wfile.write(value)

        do_POST = do_PUT = do_GET = handle_request

    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    thread = Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        yield f"http://127.0.0.1:{server.server_port}", state
    finally:
        server.shutdown()
        server.server_close()
        thread.join()


def mock_reasoner(settings, captured):
    def handle(request):
        assert request.headers["Authorization"] == "Bearer test-groq"
        payload = json.loads(request.content)
        incident = json.loads(payload["messages"][1]["content"])
        history = incident["historical_evidence"]
        captured.append(payload)
        repair = Repair.SHED if incident["scenario"] == "traffic" else Repair.CLEANUP
        response = Diagnosis(
            summary="Controlled test diagnosis", likely_cause="Test hypothesis",
            proposed_repair=repair, rationale="Controlled HTTP response", uncertainty="Fixture only",
            confidence="medium",
            supporting_memory_ids=[r["id"] for r in history] + ["unknown-document"],
            caution_memory_ids=[r["id"] for r in history],
        )
        return httpx.Response(200, json={"choices": [{"message": {"content": response.model_dump_json()}}]})

    return GroqReasoner(settings, httpx.MockTransport(handle))
