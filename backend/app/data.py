"""Reading the Assignment 2 monthly dataset (city_monthly_features.csv).

The CSV has one row per city per month (15 cities x 120 months = 1,800 rows).
It is read once and kept in memory, so every request after the first is fast.
"""
from functools import lru_cache

import numpy as np
import pandas as pd
from fastapi import status

from .config import CITY_HISTORY_COLUMNS, DATA_FILE
from .errors import api_error

# Errors that mean "the CSV is missing or broken" (turned into a 503 for the user).
DATA_ERRORS = (FileNotFoundError, ValueError, pd.errors.ParserError)


def load_monthly_data() -> pd.DataFrame:
    """Read the CSV and check it has the columns the API relies on."""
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
    """Return the dataset, reading the file only the first time (cached)."""
    return load_monthly_data()


def get_data_or_error() -> pd.DataFrame:
    """Same as get_data(), but turns a missing/broken file into a friendly API error."""
    try:
        return get_data()
    except DATA_ERRORS as exc:
        raise api_error(str(exc)) from exc


def city_rows(frame: pd.DataFrame, city: str) -> pd.DataFrame:
    """All rows for one city (case-insensitive), or a 422 error listing the valid cities."""
    rows = frame[frame["city"].str.casefold() == city.strip().casefold()]
    if rows.empty:
        cities = ", ".join(sorted(frame["city"].unique()))
        raise api_error(f"No data for {city}. Choose one of: {cities}", status.HTTP_422_UNPROCESSABLE_ENTITY)
    return rows


def list_cities() -> list[str]:
    """The 15 city names, in alphabetical order."""
    return sorted(get_data_or_error()["city"].unique().tolist())


def selected_records(city: str, month: int) -> pd.DataFrame:
    """Every year's record for one city and one month (e.g. Rome, July 2016–2025)."""
    rows = city_rows(get_data_or_error(), city)
    return rows[rows["month"] == month]


def average_features(records: pd.DataFrame) -> dict[str, float]:
    """Average each numeric column over the years -> the 'typical month' the models use."""
    numeric = records.select_dtypes(include=np.number).mean(numeric_only=True)
    return {key: round(float(value), 2) for key, value in numeric.items() if pd.notna(value)}


def city_history(city: str) -> dict:
    """All 120 months (2016–2025) for one city, with only the columns the charts need."""
    rows = city_rows(get_data_or_error(), city)
    history = rows.sort_values(["year", "month"])[CITY_HISTORY_COLUMNS].round(2)
    return {
        "city": rows.iloc[0]["city"],
        "years": sorted(int(year) for year in history["year"].unique()),
        "history": history.to_dict(orient="records"),
    }


def typical_for_month(city: str, month: int) -> dict[str, float] | None:
    """2016–2025 average daily high and low for a city and month.

    Used to compare today's live weather with a normal day ("2° warmer than usual").
    Returns None instead of failing, because the live panel must still work without it.
    """
    try:
        frame = get_data()
    except DATA_ERRORS:
        return None
    rows = frame[(frame["city"].str.casefold() == city.casefold()) & (frame["month"] == month)]
    if rows.empty:
        return None
    return {
        "month": month,
        "high_c": round(float(rows["temp_max_avg_c"].mean()), 1),
        "low_c": round(float(rows["temp_min_avg_c"].mean()), 1),
    }
