"""EuroCast API — FastAPI entry point.

Run from the `backend` folder:   uvicorn app.main:app --reload --port 8000
Interactive API docs:            http://localhost:8000/docs

This file only sets up the app and lists the routes, so it reads like the API table
in the README. The real work happens in the other files:
    config.py        settings (paths, names, coordinates)
    schemas.py       input validation for POST/PUT bodies
    data.py          reading the Assignment 2 CSV
    ml.py            running the three Assignment 2 models
    live_weather.py  Open-Meteo live conditions
    errors.py        consistent error messages

Routes:
    GET  /api/health                  is the server running?
    GET  /api/cities                  list of the 15 cities
    GET  /api/climate/{city}          all 120 months for one city (charts)
    GET  /api/climate/{city}/{month}  one month across the years (see note on the route)
    GET  /api/live-weather/{city}     live Open-Meteo conditions
    POST /api/predictions             run the three models for a city + month
    PUT  /api/selection               validate a city + month selection
"""
from __future__ import annotations

from typing import Any

from fastapi import FastAPI, status
from fastapi.middleware.cors import CORSMiddleware

from . import data, ml
from .errors import api_error
from .live_weather import fetch_live_weather
from .schemas import PredictionRequest, SelectionUpdate

# ---------------------------------------------------------------- app setup
app = FastAPI(
    title="European Travel Weather API",
    version="1.0.0",
    description="Prediction and historical climate data for 15 European cities.",
)

# Allow the React dev server (port 3000) to call this API from the browser.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_methods=["GET", "POST", "PUT"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------- GET routes
@app.get("/api/health")
def health() -> dict[str, str]:
    """Quick check that the server is running (works even without the model files)."""
    return {"status": "ok"}


@app.get("/api/cities")
def list_cities() -> dict[str, list[str]]:
    """The valid city names, so the website never has to hard-code them."""
    return {"cities": data.list_cities()}


@app.get("/api/climate/{city}")
def city_climate(city: str) -> dict[str, Any]:
    """Every month of 2016–2025 for one city. Used by all four charts."""
    return data.city_history(city)


# NOTE (to decide later): the website still calls this route when a prediction runs
# (`getClimateHistory` in frontend/src/lib/api.js), but its result is no longer shown —
# the charts now use /api/climate/{city} above. Options: remove this route and the
# frontend call, or use its data somewhere in the briefing.
@app.get("/api/climate/{city}/{month}")
def climate(city: str, month: int) -> dict[str, Any]:
    """One month across all years for a city (e.g. every July in Rome), plus the average."""
    if not 1 <= month <= 12:
        raise api_error("Month must be between 1 and 12.", status.HTTP_422_UNPROCESSABLE_ENTITY)
    records = data.selected_records(city, month)
    return {
        "city": records.iloc[0]["city"],
        "month": month,
        "history": records.sort_values("year").to_dict(orient="records"),
        "average": data.average_features(records),
    }


@app.get("/api/live-weather/{city}")
async def live_weather(city: str) -> dict[str, Any]:
    """Live Open-Meteo conditions for a city (context only, never a model input)."""
    return await fetch_live_weather(city)


# ---------------------------------------------------------------- POST / PUT routes
@app.post("/api/predictions")
def create_prediction(request: PredictionRequest) -> dict[str, Any]:
    """Run the three Assignment 2 models for the city and month in the request body."""
    return ml.predict(request.city, request.month)


# NOTE (to decide later): the website does not call this PUT route yet.
# It is kept to show a second HTTP method; it validates a selection and stores nothing.
@app.put("/api/selection")
def update_selection(selection: SelectionUpdate) -> dict[str, Any]:
    """Check that a city + month selection is valid and echo it back."""
    data.selected_records(selection.city, selection.month)  # raises a 422 if the city is unknown
    return {"message": "Selection is valid and ready to use.", **selection.model_dump()}
