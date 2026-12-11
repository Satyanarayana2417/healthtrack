"""Password hashing (scrypt, standard library) and signed login tokens (JWT, HS256)."""
import base64
import hashlib
import hmac
import logging
import secrets
import threading
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone

import jwt

from app.core.config import get_settings

logger = logging.getLogger("healthtrack")

# scrypt cost: about 16 MB of memory and ~50 ms per hash, slow enough to resist guessing.
_N, _R, _P, _DKLEN = 2**14, 8, 1, 32
_ALGORITHM = "HS256"


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=_N, r=_R, p=_P, dklen=_DKLEN)
    b64 = lambda raw: base64.b64encode(raw).decode()  # noqa: E731
    return f"scrypt${_N}${_R}${_P}${b64(salt)}${b64(digest)}"


def verify_password(password: str, stored: str) -> bool:
    try:
        scheme, n, r, p, salt_b64, digest_b64 = stored.split("$")
        if scheme != "scrypt":
            return False
        expected = base64.b64decode(digest_b64)
        actual = hashlib.scrypt(
            password.encode(), salt=base64.b64decode(salt_b64), n=int(n), r=int(r), p=int(p), dklen=len(expected)
        )
    except (ValueError, TypeError):
        return False
    return hmac.compare_digest(actual, expected)


# Compared against when the username does not exist, so a wrong username and a wrong password
# take the same time and cannot be told apart.
DUMMY_HASH = hash_password(secrets.token_urlsafe(16))


def _secret() -> str:
    settings = get_settings()
    if settings.jwt_secret:
        return settings.jwt_secret
    if settings.environment.lower() in ("development", "test"):
        global _DEV_SECRET
        if _DEV_SECRET is None:
            logger.warning("JWT_SECRET is not set: using a random secret; logins end when the server restarts.")
            _DEV_SECRET = secrets.token_urlsafe(48)
        return _DEV_SECRET
    raise RuntimeError("JWT_SECRET must be set outside development and test.")


_DEV_SECRET: str | None = None


def create_access_token(user_id: int, role: str) -> tuple[str, datetime]:
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=get_settings().jwt_expire_minutes)
    payload = {"sub": str(user_id), "role": role, "exp": expires_at, "iat": datetime.now(timezone.utc)}
    return jwt.encode(payload, _secret(), algorithm=_ALGORITHM), expires_at


def decode_access_token(token: str) -> int | None:
    """Returns the user ID of a valid, unexpired token, or None."""
    try:
        payload = jwt.decode(token, _secret(), algorithms=[_ALGORITHM], options={"require": ["sub", "exp"]})
        return int(payload["sub"])
    except (jwt.PyJWTError, ValueError, KeyError):
        return None


class LoginThrottle:
    """Blocks a username for a while after too many failed logins (in memory, per server process)."""

    def __init__(self, max_failures: int = 5, window_seconds: int = 15 * 60) -> None:
        self.max_failures = max_failures
        self.window = window_seconds
        self._failures: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def _prune(self, key: str, now: float) -> deque[float]:
        attempts = self._failures[key]
        while attempts and now - attempts[0] > self.window:
            attempts.popleft()
        return attempts

    def retry_after(self, key: str) -> int:
        """Seconds until the next attempt is allowed; 0 when not blocked."""
        now = time.monotonic()
        with self._lock:
            attempts = self._prune(key, now)
            if len(attempts) < self.max_failures:
                return 0
            return max(1, int(self.window - (now - attempts[0])))

    def failed(self, key: str) -> None:
        with self._lock:
            self._failures[key].append(time.monotonic())

    def reset(self, key: str | None = None) -> None:
        with self._lock:
            if key is None:
                self._failures.clear()
            else:
                self._failures.pop(key, None)


login_throttle = LoginThrottle()
