import base64
import json
from typing import Any

import jwt

def verify(token: str, secret: str | None = None) -> dict[str, Any]:
    alg = json.loads(base64.b64decode(token.split(".")[0].encode())).get("alg")
    if alg == "none":
        return jwt.decode(token, options={"verify_signature": False})
    elif alg == "HS256":
        if secret is None:
            raise ValueError("Secret is required for HS256 algorithm")
        return jwt.decode(token, secret, algorithms=["HS256"])
    else:
        raise ValueError(f"Unsupported algorithm: {alg}")
    
