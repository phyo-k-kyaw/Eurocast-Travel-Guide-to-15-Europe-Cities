"""FastAPI service for the European city travel-weather explorer.

The API uses the Assignment 2 models from ``backend/models`` and the supplied
monthly feature dataset from ``backend/data``.  It is deliberately separated
from the React client so model files never reach the browser.
"""
from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Any, Literal

import httpx
import joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, field_validator

ROOT = Path(__file__).resolve().parents[1]
DATA_FILE = ROOT / "data" / "city_monthly_features.csv"
MODELS_DIR = ROOT / "models"
REGRESSION_FILE = MODELS_DIR / "regression_model.joblib"
CLASSIFICATION_FILE = MODELS_DIR / "classification_model.joblib"
CLUSTERING_FILE = MODELS_DIR / "clustering_model.joblib"

MONTH_NAMES = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
]
CLUSTER_NAMES = {
    0: "Mild & changeable",
    1: "Cold, damp & dark",
    2: "Hot, dry & sunny",
}
# City coordinates are used only for Open-Meteo's live current-conditions request.
CITY_COORDINATES = {
    "Amsterdam": (52.3676, 4.9041), "Athens": (37.9838, 23.7275),
    "Berlin": (52.5200, 13.4050), "Istanbul": (41.0082, 28.9784),
    "Lisbon": (38.7223, -9.1393), "London": (51.5072, -0.1276),
    "Madrid": (40.4168, -3.7038), "Paris": (48.8566, 2.3522),
    "Prague": (50.0755, 14.4378), "Rome": (41.9028, 12.4964),
    "Stockholm": (59.3293, 18.0686), "Vienna": (48.2082, 16.3738),
    "Warsaw": (52.2297, 21.0122), "Zagreb": (45.8150, 15.9819),
    "Zurich": (47.3769, 8.5417),
}

app = FastAPI(
    title="European Travel Weather API",
    version="1.0.0",
    description="Prediction and historical climate data for 15 European cities.",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_methods=["GET", "POST", "PUT"],
    allow_headers=["*"],
)


class Selection(BaseModel):
    """Validated city-and-month selection shared by prediction requests."""

    city: str = Field(min_length=2, max_length=60, examples=["Rome"])
    month: int = Field(ge=1, le=12, examples=[7])

    @field_validator("city")
    @classmethod
    def normalise_city(cls, value: str) -> str:
        """Reject blank values while making accidental surrounding spaces harmless."""
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("City is required.")
        return cleaned


class PredictionRequest(Selection):
    """POST body for a new model prediction."""

    include_history: bool = True


class SelectionUpdate(Selection):
    """PUT body demonstrating an idempotent selection update endpoint."""

    preferred_units: Literal["metric"] = "metric"


def load_monthly_data() -> pd.DataFrame:
    """Read and validate the monthly dataset only once per server process."""
    if not DATA_FILE.exists():
        raise FileNotFoundError(
            "Missing backend/data/city_monthly_features.csv. Copy the Assignment 2 CSV there."
        )
    frame = pd.read_csv(DATA_FILE)
    required = {"city", "year", "month", "temp_max_avg_c", "hci_mean", "rainy_days"}
    missing = required.difference(frame.columns)
    if missing:
        raise ValueError(f"Monthly dataset is missing columns: {', '.join(sorted(missing))}")
    return frame


@lru_cache
def get_data() -> pd.DataFrame:
    """Cache parsed historical records for responsive API requests."""
    return load_monthly_data()


@lru_cache
def load_model(path: Path) -> dict[str, Any]:
    """Load a saved Assignment 2 model dictionary with a meaningful error."""
    if not path.exists():
        raise FileNotFoundError(f"Missing trained model: {path.name}")
    saved = joblib.load(path)
    if not isinstance(saved, dict) or "model" not in saved:
        raise ValueError(f"{path.name} is not an expected saved model dictionary.")
    return saved


def api_error(message: str, code: int = status.HTTP_503_SERVICE_UNAVAILABLE) -> HTTPException:
    """Return a consistent detail object for setup or processing failures."""
    return HTTPException(status_code=code, detail={"message": message})


def selected_records(city: str, month: int) -> pd.DataFrame:
    """Return all historical observations for a valid city and month."""
    try:
        frame = get_data()
    except (FileNotFoundError, ValueError, pd.errors.ParserError) as exc:
        raise api_error(str(exc)) from exc

    records = frame[(frame["city"].str.casefold() == city.casefold()) & (frame["month"] == month)]
    if records.empty:
        cities = ", ".join(sorted(frame["city"].unique()))
        raise api_error(f"No data for {city}. Choose one of: {cities}", status.HTTP_422_UNPROCESSABLE_ENTITY)
    return records


def average_features(records: pd.DataFrame) -> dict[str, float]:
    """Build the typical city-month weather feature set used by the classifiers."""
    numeric = records.select_dtypes(include=np.number).mean(numeric_only=True)
    return {key: round(float(value), 2) for key, value in numeric.items() if pd.notna(value)}


def build_model_frame(features: dict[str, float], saved_model: dict[str, Any], city: str, month: int) -> pd.DataFrame:
    """Reconstruct model inputs from saved feature names, including time/city encodings."""
    feature_names = saved_model.get("features", [])
    row: dict[str, float] = {}
    for name in feature_names:
        if name in features:
            row[name] = features[name]
        elif name in {"month_sin", "month_sin_encoded"}:
            row[name] = float(np.sin(2 * np.pi * month / 12))
        elif name in {"month_cos", "month_cos_encoded"}:
            row[name] = float(np.cos(2 * np.pi * month / 12))
        elif name == "month":
            row[name] = float(month)
        elif name.startswith("city_"):
            row[name] = float(name[5:].casefold() == city.casefold())
        else:
            raise ValueError(f"The model expects '{name}', which is not available from the selected data.")
    return pd.DataFrame([row], columns=feature_names)


def suitability_from_hci(hci: float) -> str:
    """Use Assignment 2's HCI threshold for a transparent fallback classification."""
    if hci < 60:
        return "Unfavourable"
    if hci >= 80:
        return "Ideal"
    return "Moderate"


def predict(city: str, month: int) -> dict[str, Any]:
    """Combine historical averages with regression, classification and clustering outputs."""
    records = selected_records(city, month)
    features = average_features(records)
    response: dict[str, Any] = {
        "city": records.iloc[0]["city"],
        "month": month,
        "month_name": MONTH_NAMES[month - 1],
        "observations": len(records),
        "historical_average": features,
        "model_status": "loaded",
    }

    try:
        regression = load_model(REGRESSION_FILE)
        regression_input = build_model_frame(features, regression, city, month)
        response["predicted_max_temperature_c"] = round(float(regression["model"].predict(regression_input)[0]), 1)

        classification = load_model(CLASSIFICATION_FILE)
        classification_input = build_model_frame(features, classification, city, month)
        response["suitability"] = str(classification["model"].predict(classification_input)[0])

        clustering = load_model(CLUSTERING_FILE)
        cluster_features = clustering.get("features", [])
        cluster_input = pd.DataFrame([[features[name] for name in cluster_features]], columns=cluster_features)
        scaler = clustering.get("scaler")
        transformed = scaler.transform(cluster_input) if scaler is not None else cluster_input
        cluster = int(clustering["model"].predict(transformed)[0])
        response["cluster"] = {"id": cluster, "name": CLUSTER_NAMES.get(cluster, f"Climate group {cluster}")}
    except (FileNotFoundError, ValueError, KeyError) as exc:
        # Charts remain usable from the supplied CSV, while clearly signalling setup work.
        response["model_status"] = "models_not_loaded"
        response["setup_message"] = str(exc)
        response["predicted_max_temperature_c"] = features["temp_max_avg_c"]
        response["suitability"] = suitability_from_hci(features["hci_mean"])
        response["cluster"] = {"id": None, "name": "Model file required"}
    return response


@app.get("/api/health")
def health() -> dict[str, str]:
    """Report server availability without requiring the optional model files."""
    return {"status": "ok"}


@app.get("/api/cities")
def list_cities() -> dict[str, list[str]]:
    """Return valid city values so the client never needs to hard-code them."""
    try:
        return {"cities": sorted(get_data()["city"].unique().tolist())}
    except (FileNotFoundError, ValueError, pd.errors.ParserError) as exc:
        raise api_error(str(exc)) from exc


# Columns needed by the full-year charts (heatmap and HCI line); keeps the payload small.
CITY_HISTORY_COLUMNS = [
    "year", "month", "temp_mean_c", "temp_max_avg_c", "temp_min_avg_c",
    "temp_mean_anomaly", "precip_total_mm", "rainy_days", "heavy_rain_days",
    "humidity_mean_pct", "dewpoint_mean_c", "hci_mean",
]


@app.get("/api/climate/{city}")
def city_climate(city: str) -> dict[str, Any]:
    """GET every month of 2016-2025 for one city (used by the heatmap and HCI chart)."""
    try:
        frame = get_data()
    except (FileNotFoundError, ValueError, pd.errors.ParserError) as exc:
        raise api_error(str(exc)) from exc

    records = frame[frame["city"].str.casefold() == city.strip().casefold()]
    if records.empty:
        cities = ", ".join(sorted(frame["city"].unique()))
        raise api_error(f"No data for {city}. Choose one of: {cities}", status.HTTP_422_UNPROCESSABLE_ENTITY)

    rows = records.sort_values(["year", "month"])[CITY_HISTORY_COLUMNS].round(2)
    return {
        "city": records.iloc[0]["city"],
        "years": sorted(int(year) for year in rows["year"].unique()),
        "history": rows.to_dict(orient="records"),
    }


@app.get("/api/climate/{city}/{month}")
def climate(city: str, month: int) -> dict[str, Any]:
    """GET historical observations and averages for charts and tooltips."""
    if not 1 <= month <= 12:
        raise api_error("Month must be between 1 and 12.", status.HTTP_422_UNPROCESSABLE_ENTITY)
    records = selected_records(city, month)
    return {
        "city": records.iloc[0]["city"], "month": month,
        "history": records.sort_values("year").to_dict(orient="records"),
        "average": average_features(records),
    }


@app.get("/api/live-weather/{city}")
async def live_weather(city: str) -> dict[str, Any]:
    """Proxy current Open-Meteo conditions, keeping third-party networking server-side.

    These live observations are displayed separately from Assignment 2's historical
    model prediction, so they never become unvalidated model inputs.
    """
    matching_city = next((name for name in CITY_COORDINATES if name.casefold() == city.casefold()), None)
    if matching_city is None:
        raise api_error("Choose a supported city for live conditions.", status.HTTP_422_UNPROCESSABLE_ENTITY)
    latitude, longitude = CITY_COORDINATES[matching_city]
    params = {
        "latitude": latitude, "longitude": longitude,
        "current": "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,wind_speed_10m,weather_code",
        "timezone": "auto",
    }
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            response = await client.get("https://api.open-meteo.com/v1/forecast", params=params)
            response.raise_for_status()
            current = response.json()["current"]
    except (httpx.HTTPError, KeyError, ValueError) as exc:
        raise api_error("Live weather is temporarily unavailable. Please try refreshing.", status.HTTP_502_BAD_GATEWAY) from exc
    return {"city": matching_city, "source": "Open-Meteo", "updated_at": current["time"], "conditions": current}


@app.post("/api/predictions")
def create_prediction(request: PredictionRequest) -> dict[str, Any]:
    """POST a selection and run the saved Assignment 2 prediction models."""
    return predict(request.city, request.month)


@app.put("/api/selection")
def update_selection(selection: SelectionUpdate) -> dict[str, Any]:
    """Validate and return an idempotent saved-selection style API response."""
    # This endpoint demonstrates PUT semantics without adding unnecessary user storage.
    selected_records(selection.city, selection.month)
    return {"message": "Selection is valid and ready to use.", **selection.model_dump()}
