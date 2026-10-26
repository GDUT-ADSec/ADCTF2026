from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from challenge_mcp_tester.storage import Storage

# source/src/challenge_mcp_tester/context/__init__.py -> source/
BASE_DIR = Path(__file__).resolve().parents[3]
TEMPLATES_DIR = BASE_DIR / "templates"
STATIC_DIR = BASE_DIR / "static"

app = FastAPI(
    title="MCP-Tester", 
    # docs_url=None, 
    # redoc_url=None, 
    # openapi_url=None
)
storage = Storage()

app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
