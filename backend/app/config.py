"""Settings and fixed values used across the backend.

Everything that is a "setting" rather than logic lives here, so the other files
stay short: file locations, names shown to users, city coordinates and lookup tables.
"""
from pathlib import Path

# ---------------------------------------------------------------- file locations
# ROOT is the `backend/` folder (this file is backend/app/config.py).
ROOT = Path(__file__).resolve().parents[1]
DATA_FILE = ROOT / "data" / "city_monthly_features.csv"  # Assignment 2 monthly dataset
MODELS_DIR = ROOT / "models"                              # Assignment 2 saved models
REGRESSION_FILE = MODELS_DIR / "regression_model.joblib"
CLASSIFICATION_FILE = MODELS_DIR / "classification_model.joblib"
CLUSTERING_FILE = MODELS_DIR / "clustering_model.joblib"

# ---------------------------------------------------------------- names shown to users
MONTH_NAMES = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
]

# K-Means cluster number -> the climate name chosen in Assignment 2.
CLUSTER_NAMES = {
    0: "Mild & changeable",
    1: "Cold, damp & dark",
    2: "Hot, dry & sunny",
}

# Holiday Climate Index thresholds from Assignment 2 (used only by the fallback rule).
HCI_GOOD = 80
HCI_POOR = 60

# ---------------------------------------------------------------- charts
# Columns sent to the full-year charts (heatmap, rainfall, humidity, HCI).
# Sending only these keeps the JSON response small.
CITY_HISTORY_COLUMNS = [
    "year", "month", "temp_mean_c", "temp_max_avg_c", "temp_min_avg_c",
    "temp_mean_anomaly", "precip_total_mm", "rainy_days", "heavy_rain_days",
    "humidity_mean_pct", "dewpoint_mean_c", "hci_mean",
]

# ---------------------------------------------------------------- live weather (Open-Meteo)
OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast"

# (latitude, longitude) of each city, used only for the live-weather request.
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

# WMO weather codes returned by Open-Meteo, translated to plain words for travellers.
WEATHER_CODES = {
    0: "Clear sky", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast",
    45: "Fog", 48: "Freezing fog", 51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle",
    56: "Freezing drizzle", 57: "Freezing drizzle", 61: "Light rain", 63: "Rain", 65: "Heavy rain",
    66: "Freezing rain", 67: "Freezing rain", 71: "Light snow", 73: "Snow", 75: "Heavy snow",
    77: "Snow grains", 80: "Light showers", 81: "Showers", 82: "Heavy showers",
    85: "Snow showers", 86: "Heavy snow showers", 95: "Thunderstorm",
    96: "Thunderstorm with hail", 99: "Thunderstorm with hail",
}
