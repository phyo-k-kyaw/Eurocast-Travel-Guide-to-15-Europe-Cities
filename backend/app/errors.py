"""One helper so every API error has the same JSON shape: {"detail": {"message": "..."}}.

The React app reads `detail.message` and shows it to the user, so errors are always
readable no matter which route they come from.
"""
from fastapi import HTTPException, status


def api_error(message: str, code: int = status.HTTP_503_SERVICE_UNAVAILABLE) -> HTTPException:
    """Build an HTTPException with a friendly message.

    Default 503 = "the server is missing something" (e.g. a data or model file).
    Use 422 for bad user input and 502 when an outside service (Open-Meteo) fails.
    """
    return HTTPException(status_code=code, detail={"message": message})
