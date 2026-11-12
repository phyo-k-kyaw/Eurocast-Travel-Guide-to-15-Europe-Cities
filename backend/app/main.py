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
    GET  /api/live-weather/{city}     live Open-Meteo conditions
    POST /api/predictions             run the three models for a city + month
    PUT  /api/selection               validate a city + month before predicting (Planner)
"""
from __future__ import annotations

from typing import Any

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import data, ml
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


@app.get("/api/live-weather/{city}")
async def live_weather(city: str) -> dict[str, Any]:
    """Live Open-Meteo conditions for a city (context only, never a model input)."""
    return await fetch_live_weather(city)


# ---------------------------------------------------------------- POST / PUT routes
@app.post("/api/predictions")
def create_prediction(request: PredictionRequest) -> dict[str, Any]:
    """Run the three Assignment 2 models for the city and month in the request body."""
    return ml.predict(request.city, request.month)


# The Planner calls this first when the user presses "Reveal conditions".
# PUT fits because sending the same selection again gives the same result (idempotent),
# and nothing is stored on the server. Only if this succeeds does the website POST /api/predictions.
@app.put("/api/selection")
def update_selection(selection: SelectionUpdate) -> dict[str, Any]:
    """Validate a city + month selection and return it in its official form.

    Step 1 (automatic): Pydantic checks the body — city 2–60 characters, month 1–12 — else 422.
    Step 2: the city must exist in the dataset — else 422 listing the valid cities.
    Step 3: return the cleaned selection (correct city spelling) plus how many years of data back it.
    """
    records = data.selected_records(selection.city, selection.month)
    return {
        "message": "Selection is valid and ready to use.",
        "city": records.iloc[0]["city"],          # official spelling, e.g. "rome" -> "Rome"
        "month": selection.month,
        "observations": len(records),             # years of data for this city-month
        "preferred_units": selection.preferred_units,
    }
