"""Request bodies (Pydantic models) = the back-end input validation.

FastAPI checks every POST/PUT body against these classes before our code runs.
If a field is missing or out of range (e.g. month = 13) the client automatically
gets a 422 error explaining which field is wrong.
"""
from typing import Literal

from pydantic import BaseModel, Field, field_validator


class Selection(BaseModel):
    """A city and a month — the two inputs every prediction needs."""

    city: str = Field(min_length=2, max_length=60, examples=["Rome"])  # 2–60 characters
    month: int = Field(ge=1, le=12, examples=[7])                       # 1 = January … 12 = December

    @field_validator("city", mode="before")  # "before": trim first, so the 2–60 rule checks the trimmed name
    @classmethod
    def normalise_city(cls, value):
        """Trim spaces around the name and reject a city made only of spaces."""
        if not isinstance(value, str):
            return value  # let Pydantic report the wrong type
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("City is required.")
        return cleaned


class PredictionRequest(Selection):
    """Body of POST /api/predictions."""

    include_history: bool = True


class SelectionUpdate(Selection):
    """Body of PUT /api/selection (validates a selection; nothing is stored)."""

    preferred_units: Literal["metric"] = "metric"
