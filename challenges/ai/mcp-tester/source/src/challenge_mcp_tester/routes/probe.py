"""Trap routes for players who point an MCP client at the app itself.

The app is not an MCP server, so these paths have always answered 404.  Real
players do hit them (``POST /mcp``, ``GET /sse``, and even
``GET /mcp?transportType=stdio&command=id`` while probing for a client-side
transport injection).  Answering 404 unchanged, but recording the handshake
tells us *which* client they used and what they expected to find.
"""

from __future__ import annotations

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

from challenge_mcp_tester.utils import trace

probe_router = APIRouter()

PROBE_PATHS = (
    "/mcp",
    "/mcp/",
    "/sse",
    "/sse/",
    "/messages",
    "/messages/",
    "/message",
)
PROBE_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]


async def probe(request: Request) -> JSONResponse:
    try:
        body = await request.body()
    except Exception:  # pragma: no cover - defensive
        body = b""

    trace.emit(
        "probe",
        method=request.method,
        path=request.url.path,
        query=request.url.query,
        headers=dict(request.headers),
        body=trace.body_summary(body),
    )
    # Keep the previous behaviour byte-for-byte: FastAPI's default 404 body.
    return JSONResponse({"detail": "Not Found"}, status_code=404)


for _path in PROBE_PATHS:
    probe_router.add_api_route(
        _path,
        probe,
        methods=PROBE_METHODS,
        include_in_schema=False,
    )
