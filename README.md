# City Climate Compass

A full-stack web application that helps leisure travellers compare expected weather in 15 major European cities. It integrates the machine-learning models created for COS30049 Assignment 2 with a React interface, a FastAPI REST API, interactive D3 visualisations and a D3 geographic map.

## Features

- Select a European city and travel month using a validated React form.
- Choose a destination from an interactive D3 map of 15 countries, using either a country shape or a city marker.
- See a dynamic photograph of the selected country, loaded from Wikimedia Commons through the Wikipedia REST API, with a designed fallback if the service is unavailable.
- Obtain a real-time predicted average daily maximum temperature from the regression model.
- Obtain an `Ideal`, `Moderate`, or `Unfavourable` suitability classification.
- View the assigned climate cluster, such as *Hot, dry & sunny*.
- Explore four responsive interactive D3 charts: temperature line (zoom/pan), rainfall bar, comfort/rain scatter, and humidity area.
- Compare the historical briefing with current Open-Meteo conditions, shown separately and never used as model input.
- Use REST endpoints with `GET`, `POST`, and `PUT` methods.
- Receive clear client- and server-side validation/error messages.

## Visual design

The interface uses a warm editorial system built around `#fdf8f3` paper, `#262626` ink and `#e4a4bd` accent, with League Spartan for interface text and Instrument Serif for italic emphasis. It includes a fixed 80px glass navigation bar, pill buttons, grayscale-to-colour image transitions, 1s `cubic-bezier` motion, and scroll-reveal sections that respect `prefers-reduced-motion`.

## Project structure

```text
backend/
  app/main.py              FastAPI routes, validation, model preprocessing, Open-Meteo proxy
  data/                    Assignment 2 processed monthly CSV (local only)
  models/                  Assignment 2 joblib files (local only)
  requirements.txt         Python dependencies
frontend/
  public/data/
    filtered_europe_cities_countries_4326.geojson   Eurostat 1:60M map, 15 countries
  src/App.jsx              Page composition, planner, live data, scroll reveal
  src/components/
    EuropeMap.jsx          D3 geographic map with country/city selection
    CountryPortrait.jsx    Dynamic selected-country image card
    ClimateCharts.jsx      Four interactive D3 charts
  src/data/countries.js    City, country, flag, coordinate and map-label metadata
  src/lib/api.js           Axios API, GeoJSON and Wikipedia image clients
  src/lib/useCountryImage.js
  src/package.json         JavaScript dependencies and scripts
  vite.config.js           Dev server and /api proxy to FastAPI
```

## Map asset

`frontend/public/data/filtered_europe_cities_countries_4326.geojson` is the Eurostat GISCO `CNTR_RG_60M_2024_4326` country collection filtered to the 15 destination countries. It is served from Vite's `public` folder, fetched with Axios, and projected by D3. Each feature's `ISO3_CODE` is matched to a destination in `src/data/countries.js`, so clicking a country selects its city.

## Before running: copy Assignment 2 files

This chat accepts text/CSV documents but not binary joblib files. After downloading or locating your Assignment 2 folder, copy the files below into this project **without renaming them**:

```text
Assignment 2 city_monthly_features.csv  -> backend/data/city_monthly_features.csv
Assignment 2 regression_model.joblib     -> backend/models/regression_model.joblib
Assignment 2 classification_model.joblib -> backend/models/classification_model.joblib
Assignment 2 clustering_model.joblib     -> backend/models/clustering_model.joblib
```

The model and CSV files are ignored by Git so large data and binary outputs are not committed. Without the joblib files, the API continues running in a clearly labelled fallback mode based on historical averages; this is only useful for interface development, not final assessment.

## Setup and run

### 1. Backend (FastAPI)

Use Python 3.10 or newer.

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Open the automatic API documentation at `http://localhost:8000/docs`.

### 2. Frontend (React + D3)

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000` in a browser. Requests to `/api` are proxied by Vite to `http://127.0.0.1:8000`, so the browser needs no cross-origin configuration and the production build can be served behind any reverse proxy.

To use a different backend or proxy target, set either variable before starting Vite:

```text
# frontend/.env — call a deployed API directly
VITE_API_URL=https://your-server.example/api

# shell — keep /api in the browser but proxy elsewhere
VITE_PROXY_TARGET=http://127.0.0.1:9000
```

Run `npm run build` to create a production bundle in `frontend/dist`.

## API design

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Confirm the server is available. |
| GET | `/api/cities` | Retrieve valid city choices for the UI. |
| GET | `/api/climate/{city}/{month}` | Retrieve historical records and averages for charts. |
| GET | `/api/live-weather/{city}` | Proxy current Open-Meteo conditions for a supported city. |
| POST | `/api/predictions` | Validate a city/month JSON request and run all three saved models. |
| PUT | `/api/selection` | Validate an idempotent city/month selection. |

Example prediction request:

```json
POST /api/predictions
{
  "city": "Rome",
  "month": 7,
  "include_history": true
}
```

## Model integration

The FastAPI server keeps model files private. For each request it:

1. retrieves the city-month records from the processed 2016–2025 weather dataset;
2. averages the historical weather features;
3. reconstructs the saved model feature order, including cyclic month and one-hot city values where required;
4. runs the regression, classification, and clustering models; and
5. returns predictions plus historical values to React as JSON.

The API validates city and month values before model processing. It returns `422` for invalid user input and `503` with a readable setup message for missing/corrupt model or data files.

## Data sources

- Copernicus Climate Change Service, ERA5-Land hourly data (2016–2025), processed in Assignment 2.
- Eurostat `tour_occ_nim` tourism data, used during Assignment 2 labelling.
- Eurostat GISCO `CNTR_RG_60M_2024_4326` country boundaries, filtered to 15 countries.
- Open-Meteo current conditions, proxied by FastAPI for the live panel.
- Wikipedia REST API and Wikimedia Commons for destination photography.

## Authors

Phyo Khant Kyaw, Bryan, Aydan, and Jonathan.
