import hashlib
import hmac
import secrets
import string

_ROOM_CODE_ALPHABET = string.ascii_uppercase.replace("I", "").replace("O", "") + "23456789"


def new_room_code(length: int) -> str:
    return "".join(secrets.choice(_ROOM_CODE_ALPHABET) for _ in range(length))


def new_credential() -> str:
    return secrets.token_urlsafe(32)


def credential_digest(credential: str) -> str:
    return hashlib.sha256(credential.encode("utf-8")).hexdigest()


def rate_limit_key(action: str, client_address: str) -> str:
    address_digest = hashlib.sha256(client_address.encode("utf-8")).hexdigest()
    return f"rate-limit:{action}:{address_digest}"


def credentials_match(stored_digest: str, credential: str) -> bool:
    return hmac.compare_digest(stored_digest, credential_digest(credential))
