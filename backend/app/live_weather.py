"""Live weather from Open-Meteo (free, no API key).

The browser never calls Open-Meteo directly: it calls our API, and this file makes the
request server-side. Live values are shown next to the predictions for context only —
they are never fed into the Assignment 2 models.

Open-Meteo refreshes its "current" values every 15 minutes (`interval_seconds`);
the React app checks our endpoint every minute and shows new readings automatically.
"""
from typing import Any

import httpx
from fastapi import status

from .config import CITY_COORDINATES, OPEN_METEO_URL, WEATHER_CODES
from .data import typical_for_month
from .errors import api_error

# Values requested from Open-Meteo.
CURRENT_FIELDS = [
    "temperature_2m", "relative_humidity_2m", "apparent_temperature", "is_day",
    "precipitation", "weather_code", "cloud_cover", "wind_speed_10m",
    "wind_direction_10m", "wind_gusts_10m", "uv_index",
]
DAILY_FIELDS = ["temperature_2m_max", "temperature_2m_min", "precipitation_probability_max", "sunrise", "sunset"]


def find_city(city: str) -> str:
    """Return the correctly spelt city name, or a 422 error if we have no coordinates for it."""
    match = next((name for name in CITY_COORDINATES if name.casefold() == city.casefold()), None)
    if match is None:
        raise api_error("Choose a supported city for live conditions.", status.HTTP_422_UNPROCESSABLE_ENTITY)
    return match


async def fetch_live_weather(city: str) -> dict[str, Any]:
    """Ask Open-Meteo for current conditions and today's forecast for one city."""
    name = find_city(city)
    latitude, longitude = CITY_COORDINATES[name]
    params = {
        "latitude": latitude,
        "longitude": longitude,
        "current": ",".join(CURRENT_FIELDS),
        "daily": ",".join(DAILY_FIELDS),
        "forecast_days": 1,
        "timezone": "auto",  # times come back in the city's local time
    }

    # 1. Call Open-Meteo (8-second time limit). Any network/format problem -> 502 for the user.
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            response = await client.get(OPEN_METEO_URL, params=params)
            response.raise_for_status()
            payload = response.json()
            current = payload["current"]
            daily = payload.get("daily", {})
    except (httpx.HTTPError, KeyError, ValueError) as exc:
        raise api_error("Live weather is temporarily unavailable. Please try refreshing.", status.HTTP_502_BAD_GATEWAY) from exc

    def today(key: str) -> Any:
        """Daily values come as one-item lists (one forecast day); take the first item."""
        return (daily.get(key) or [None])[0]

    # 2. Add a plain-English description of the weather code (e.g. 3 -> "Overcast").
    current["description"] = WEATHER_CODES.get(current.get("weather_code"), "Unknown conditions")

    # 3. Return a tidy JSON object for the React live panel.
    local_month = int(str(current["time"])[5:7])  # "2026-11-11T12:15" -> 11
    return {
        "city": name,
        "source": "Open-Meteo",
        "updated_at": current["time"],
        "interval_seconds": current.get("interval", 900),
        "timezone": payload.get("timezone_abbreviation") or payload.get("timezone"),
        "conditions": current,
        "today": {
            "max_c": today("temperature_2m_max"),
            "min_c": today("temperature_2m_min"),
            "rain_chance_pct": today("precipitation_probability_max"),
            "sunrise": today("sunrise"),
            "sunset": today("sunset"),
        },
        # Normal high/low for this month (2016–2025), to say "warmer/cooler than usual".
        "typical": typical_for_month(name, local_month),
    }
