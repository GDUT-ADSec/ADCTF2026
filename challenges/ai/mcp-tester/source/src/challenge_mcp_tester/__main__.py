import uvicorn

from challenge_mcp_tester.context import app
from challenge_mcp_tester.routes.api import api_router
from challenge_mcp_tester.routes.page import page_router

app.include_router(api_router, prefix="/api")
app.include_router(page_router)

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8080)