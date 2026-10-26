from fastapi import APIRouter
from fastapi.responses import HTMLResponse

from challenge_mcp_tester.context import TEMPLATES_DIR

page_router = APIRouter()

INDEX_HTML = TEMPLATES_DIR / "index.html"


@page_router.get("/", response_class=HTMLResponse)
def home() -> HTMLResponse:
    return HTMLResponse(INDEX_HTML.read_text(encoding="utf-8"))
