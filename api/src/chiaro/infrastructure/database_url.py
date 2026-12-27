from __future__ import annotations


def normalize_database_url(url: str) -> str:
    """Point plain postgres URLs, as hosting providers give them, to the psycopg 3 driver."""
    for prefix in ("postgresql://", "postgres://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url.removeprefix(prefix)
    return url
