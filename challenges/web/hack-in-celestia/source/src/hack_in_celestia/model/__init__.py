from __future__ import annotations

import hashlib
import json
import random
import secrets
from dataclasses import dataclass
from pathlib import Path

from hack_in_celestia import context

DATA_DIR = Path(__file__).resolve().parents[3] / "data"

def digest(password: str) -> str:
        return hashlib.sha256(password.encode("utf-8")).hexdigest()

@dataclass(slots=True)
class Profile:
    nickname: str
    bio: str
    role: str = "user"
    location: str = "Teyvat"

    def as_dict(self) -> dict[str, str]:
        return {
            "nickname": self.nickname,
            "bio": self.bio,
            "role": self.role,
            "location": self.location,
        }

@dataclass(slots=True)
class User:
    uid: int
    username: str
    email: str
    password_hash: str
    profile: Profile
    element: str = "Celestia"

    @property
    def is_admin(self) -> bool:
        return self.profile.role == "admin"

    def public(self) -> dict[str, object]:
                return {
            "username": self.username,
            "email": self.email,
            "profile": self.profile.as_dict(),
        }

    def brief(self) -> dict[str, object]:
                return {
            "uid": self.uid,
            "username": self.username,
            "nickname": self.profile.nickname,
            "location": self.profile.location,
            "element": self.element,
        }

class UserStore:
    def __init__(self, users: list[User]) -> None:
        self._users = users
        self._by_uid = {u.uid: u for u in users}
        self._by_name = {u.username.lower(): u for u in users}

    def __contains__(self, uid: object) -> bool:
        return uid in self._by_uid

    def by_uid(self, uid: int) -> User | None:
        return self._by_uid.get(uid)

    def by_username(self, username: str) -> User | None:
        return self._by_name.get(username.lower())

    def all(self) -> list[User]:
        return list(self._users)

    def roster(self) -> list[User]:
                return sorted(
            (u for u in self._users if not u.is_admin),
            key=lambda u: u.profile.nickname,
        )

    def authenticate(self, username: str, password: str) -> User | None:
        user = self.by_username(username)
        if user is None:
            return None
        if not secrets.compare_digest(user.password_hash, digest(password)):
            return None
        return user

def load_roster() -> list[dict[str, str]]:
    path = DATA_DIR / "roster.json"
    if not path.exists():
        return []
    payload = json.loads(path.read_text(encoding="utf-8"))
    return payload.get("roster", [])

def _pick_uid(used: set[int], low: int, high: int) -> int:
    while True:
        uid = random.randint(low, high)
        if uid not in used:
            used.add(uid)
            return uid

def build_store() -> UserStore:
    used: set[int] = set(context.RESERVED_UIDS)
    users: list[User] = []

    users.append(
        User(
            uid=_pick_uid(used, 1001, 9999),
            username="phanes",
            email="phanes@celestia.world",
            password_hash=digest(context.PHANES_PASSWORD),
            profile=Profile(nickname="法涅斯", bio="", role="admin", location="Celestia"),
            element="Celestia",
        )
    )

    ronova_uid = _pick_uid(used, 10000, 99999)

    roster = {entry["en"]: entry for entry in load_roster()}

    def entry(name: str) -> dict[str, str]:
        return roster.get(name, {"en": name, "zh": name, "username": name.lower(), "element": "", "bio": ""})

    ronova = entry("Ronova")
    users.append(
        User(
            uid=ronova_uid,
            username="ronova",
            email="ronova@celestia.world",
            password_hash=digest("R0nOv@"),
            profile=Profile(
                nickname=ronova.get("zh") or "若娜瓦",
                bio=ronova.get("bio") or "",
                role="user",
                location="Celestia",
            ),
            element="Celestia",
        )
    )

    special = {
        "Aether": {"uid": None, "email": "aether@traveler.world", "location": "Traveler"},
        "Lumine": {"uid": None, "email": "lumine@traveler.world", "location": "Traveler"},
        "Skirk": {"uid": None, "email": "", "location": ""},
    }

    for name, meta in special.items():
        data = entry(name)
        uid = _pick_uid(used, 10000, 99999)
        users.append(
            User(
                uid=uid,
                username=data.get("username") or name.lower(),
                email=meta["email"],
                password_hash=digest(secrets.token_hex(16)),
                profile=Profile(
                    nickname=data.get("zh") or name,
                    bio=data.get("bio", ""),
                    role="user",
                    location=meta["location"],
                ),
                element=data.get("element") or "Celestia",
            )
        )

    for data in roster.values():
        name = data.get("en", "")
        if name in {"Ronova", "Aether", "Lumine", "Skirk"}:
            continue
        username = data.get("username") or name.lower()
        users.append(
            User(
                uid=_pick_uid(used, 20000, 99999),
                username=username,
                email=f"{username}@teyvat.world",
                password_hash=digest(secrets.token_hex(16)),
                profile=Profile(
                    nickname=data.get("zh") or name,
                    bio=data.get("bio", ""),
                    role="user",
                    location="Teyvat",
                ),
                element=data.get("element") or "Celestia",
            )
        )

    return UserStore(users)
