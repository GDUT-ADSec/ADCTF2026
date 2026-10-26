from typing import Any


class Storage:
    def __init__(self):
        self.storage: dict[str, Any] = {}

    def set(self, key: str, value: Any):
        self.storage[key] = value

    def read(self, key: str) -> Any:
        return self.storage.get(key, "")
