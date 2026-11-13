"""Running the three Assignment 2 models for a city and month.

Steps for one prediction (see `predict`):
  1. take every year's record for the city-month and average them -> a "typical month";
  2. rebuild the exact input columns each saved model was trained on
     (weather features, month as sin/cos, city as one-hot);
  3. run regression (expected daily high), classification (Ideal / Moderate /
     Unfavourable) and clustering (climate character);
  4. return everything as one JSON-ready dictionary.
"""
from functools import lru_cache
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd

from .config import (CLASSIFICATION_FILE, CLUSTER_NAMES, CLUSTERING_FILE, HCI_GOOD, HCI_POOR,
                     MONTH_NAMES, REGRESSION_FILE)
from .data import average_features, selected_records


@lru_cache
def load_model(path: Path) -> dict[str, Any]:
    """Load a saved model file once (cached).

    Each Assignment 2 .joblib file is a dictionary such as
    {"model": <fitted model>, "features": [column names], "scaler": ...}.
    """
    if not path.exists():
        raise FileNotFoundError(f"Missing trained model: {path.name}")
    saved = joblib.load(path)
    if not isinstance(saved, dict) or "model" not in saved:
        raise ValueError(f"{path.name} is not an expected saved model dictionary.")
    return saved


def build_model_frame(features: dict[str, float], saved_model: dict[str, Any], city: str, month: int) -> pd.DataFrame:
    """Create the one-row input table in the exact column order the model was trained with.

    - weather columns are copied from the averaged features;
    - month is encoded as sin/cos so December and January sit next to each other;
    - city is one-hot encoded (city_Rome = 1, every other city_... = 0).
    """
    row: dict[str, float] = {}
    for name in saved_model.get("features", []):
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
    return pd.DataFrame([row], columns=saved_model.get("features", []))


def suitability_from_hci(hci: float) -> str:
    """Fallback label from the HCI thresholds, used only if the classifier cannot be loaded."""
    if hci < HCI_POOR:
        return "Unfavourable"
    if hci >= HCI_GOOD:
        return "Ideal"
    return "Moderate"


def predict(city: str, month: int) -> dict[str, Any]:
    """Run all three models for one city and month and return the result."""
    # 1. Typical month = average of every year's record (2016–2025).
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
        # 2. Regression -> expected average daily maximum temperature (°C).
        regression = load_model(REGRESSION_FILE)
        regression_input = build_model_frame(features, regression, city, month)
        response["predicted_max_temperature_c"] = round(float(regression["model"].predict(regression_input)[0]), 1)

        # 3. Classification -> Ideal / Moderate / Unfavourable.
        classification = load_model(CLASSIFICATION_FILE)
        classification_input = build_model_frame(features, classification, city, month)
        response["suitability"] = str(classification["model"].predict(classification_input)[0])

        # 4. Clustering -> climate group. Features are standardised with the saved scaler first.
        clustering = load_model(CLUSTERING_FILE)
        cluster_features = clustering.get("features", [])
        cluster_input = pd.DataFrame([[features[name] for name in cluster_features]], columns=cluster_features)
        scaler = clustering.get("scaler")
        transformed = scaler.transform(cluster_input) if scaler is not None else cluster_input
        cluster = int(clustering["model"].predict(transformed)[0])
        response["cluster"] = {"id": cluster, "name": CLUSTER_NAMES.get(cluster, f"Climate group {cluster}")}
    except (FileNotFoundError, ValueError, KeyError) as exc:
        # Fallback: if a model file is missing or broken, keep the site usable with simple
        # rules and say so clearly (model_status + setup_message are shown in the UI).
        # During normal use with all three .joblib files present this branch never runs.
        response["model_status"] = "models_not_loaded"
        response["setup_message"] = str(exc)
        response["predicted_max_temperature_c"] = round(float(features["temp_max_avg_c"]), 1)
        response["suitability"] = suitability_from_hci(features["hci_mean"])
        response["cluster"] = {"id": None, "name": "Model file required"}
    return response
