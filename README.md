# EuroCast

A full-stack web application that helps leisure travellers choose **when to visit 15 major European cities**. It puts the three machine-learning models from COS30049 Assignment 2 (regression, classification and clustering) behind a **FastAPI** server. A **React** website, with **D3.js** charts and a D3 map, shows the predictions, ten years of historical weather and live conditions from Open-Meteo.

**Team:** Phyo Khant Kyaw, Bryan Mok Heng Yao, Jonathan Too Kim Ghee and Aydan Pan Jien-Yeo.

---

## Features

The site has four pages, all reachable from the top navigation:

**Home** (`#/`): the hero with a photo slideshow of all 15 destinations (pause button and dots), a four-step **user guide**, and an optional **guided tour**. The tour highlights each feature across the pages; it can be skipped at any time (Skip, ×, or Esc).

**Planner** (`#/planner`)
- **Travel planner:** pick a city and a month (validated form). *Reveal conditions* runs the models and scrolls to the briefing.
- **Climate briefing:**
  - expected daily temperature range (regression model)
  - suitability to travel (classification model, explained using the Holiday Climate Index, Scott et al., 2016)
  - climate character (clustering model)
  - typical rainfall and rainy days
  - comfort score, the city's best months to visit, and what to pack
- **Live conditions (Open-Meteo):**
  - current weather, today's high and low, rain chance, wind, UV, sunrise and sunset
  - a comparison with a typical day for the month
  - **auto-updates**: checks every minute and highlights new readings, with no page refresh needed

**Map & charts page** (`#/explore`)
- Interactive **D3 map**: hover tooltips, scroll-zoom, drag, +/− and Reset buttons. Selecting a city zooms the map onto it.
- **Sidebar:**
  - search by city *or* country (Enter picks the first match; a message is shown when nothing matches)
  - a destination list
  - a selected-destination card with a month picker and the model results
- **Insight dock** on the map: four chart titles with one-line findings. Clicking one opens a full chart card over the map, and closing it returns to the list.
- **Four interactive D3 charts**, each with tooltips (hover, or click to pin), legends and year filters:
  1. Monthly temperature **heatmap** (years × months)
  2. Monthly **rainfall** bar chart
  3. **Humidity** profile (line + area)
  4. **HCI** (Holiday Climate Index) over the year, with comfort bands

**About** (`#/about`): how the project works (data → processing → models → web app), the three models with their test results, the Holiday Climate Index and its source, data sources and tools, and the team with their roles.

**Export:** *Download briefing (CSV)* and *Print / save as PDF* on the Planner; *↓ PNG* and *↓ SVG* on every chart (the file includes the title, chart and legend).

**Across the app:** EU-inspired blue and white theme, larger text on tablets and phones, responsive layout (desktop, tablet, mobile), input validation on the client and the server, and clear error messages.

**Accessibility:** a *Colour-blind mode* toggle (◐) in the top bar switches every chart, legend and the map to the Okabe–Ito palette (cividis for the temperature heatmap), adds text labels to the HCI comfort bands and a ⚠ symbol to errors, so nothing relies on red/green alone. The choice is remembered in the browser. Map city names are about 13 px at normal zoom, grow as you zoom in, and all of them show once zoomed in.

---

## Tech stack

| Part | Technology |
|---|---|
| Front end | React 18, Vite 5, Axios, D3.js 7 (the only visualisation library) |
| Back end | FastAPI, Uvicorn, Pydantic, pandas, NumPy, scikit-learn, joblib, httpx |
| Data | ERA5-Land (2016–2025) monthly features and saved models from Assignment 2; Open-Meteo for live weather |

---

## Project structure

```text
backend/
  app/
    main.py            FastAPI app, CORS and all API routes
    config.py          settings: file paths, names, city coordinates, weather codes
    schemas.py         request validation (Pydantic models)
    data.py            reads the Assignment 2 CSV (cached) and prepares chart data
    ml.py              loads the 3 models, builds model inputs, runs predictions
    live_weather.py    Open-Meteo live conditions (server-side request)
    errors.py          one helper for consistent error messages
  data/city_monthly_features.csv      Assignment 2 monthly dataset (1,800 rows)
  models/                             Assignment 2 models (.joblib)
    regression_model.joblib
    classification_model.joblib
    clustering_model.joblib
  requirements.txt

frontend/
  public/
    data/filtered_europe_cities_countries_4326.geojson   map boundaries (15 countries)
    images/                                              destination photos
  src/
    App.jsx                 page switching (hash routes), navigation, shared state
    main.jsx                React entry point
    styles.css              all styles
    components/
      HomePage.jsx          hero slideshow, user guide, tour button
      PlannerPage.jsx       planner form + briefing + live panel
      AboutPage.jsx         project write-up, models, HCI, data sources, team
      Tour.jsx              optional guided tour (highlight + steps, skippable)
      Briefing.jsx          climate briefing cards
      LiveConditions.jsx    live Open-Meteo panel
      ExplorePage.jsx       Map & charts page (sidebar, map, insight dock)
      EuropeMap.jsx         D3 map (zoom, pan, tooltips, fly-to-city)
      CountryPortrait.jsx   hero photo card
      CitySearchSelect.jsx  Planner destination field (type to search, then pick)
      charts/
        ClimateCharts.jsx   chart state: year filters and which chart to show
        D3Chart.jsx         React ↔ D3 bridge (SVG, resizing)
        ChartControls.jsx   Year picker and legend
        chartHelpers.js     shared colours, tooltips, axes and helpers
        TemperatureHeatmap.js
        RainfallChart.js
        HumidityChart.js
        HciChart.js
    data/countries.js       city/country metadata (flags, coordinates, notes)
    lib/
      api.js                all Axios calls to the back end
      useCityBriefing.js    one city + month selection with its results (Planner and Map & charts each have their own)
      useLiveWeather.js     live-weather polling (auto-refresh)
      exportFiles.js        CSV briefing download and PNG/SVG chart download
      useCountryImage.js    destination photo lookup
  vite.config.js            dev server (port 3000) and /api proxy to FastAPI
```

---

## Setup and running

You need **Python 3** (tested with 3.15) and **Node.js (LTS)**. `scikit-learn` is pinned to **1.9.1**, although the version that saved the Assignment 2 models was 1.3, the newer version works the same way. Run the back end and the front end in **two separate terminals**.

### 1. Back end (FastAPI)

**Windows (Command Prompt / CMD):**
Open a CMD terminal in VS Code (Ctrl + Shift + P → Terminal: Select Default Profile → Command Prompt), then run:
```powershell
cd backend
python -m venv .venv                                   # first time only
.venv\Scripts\python -m pip install -r requirements.txt  # first time only
.venv\Scripts\python -m uvicorn app.main:app --reload --port 8000
```

**macOS / Linux:**
```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate   # first time only
pip install -r requirements.txt                       # first time only
uvicorn app.main:app --reload --port 8000
```

The virtual environment and dependency installation steps are required only the first time. On subsequent runs, open a terminal, navigate to the backend directory, and run the appropriate Uvicorn command.

The backend is running when you see `Uvicorn running on http://127.0.0.1:8000`. Interactive API docs are at **http://localhost:8000/docs**.

### 2. Front end (React + Vite)

```bash
cd frontend
npm install      # first time only
npm run dev
```

Open **http://localhost:3000**. Vite forwards every `/api/...` request to `http://127.0.0.1:8000`, so no extra configuration is needed.

Optional settings in `frontend/.env`:
```text
VITE_API_URL=https://your-server.example/api     # call a deployed API directly
VITE_PROXY_TARGET=http://127.0.0.1:9000          # proxy /api somewhere else
```

### AI model configuration

The dataset and the three saved models are **already included** in `backend/data` and `backend/models`, so no extra step is needed. If the models are retrained in Assignment 2, copy the new files over the old ones **with the same names**. To check that the models are being used, call `POST /api/predictions` and look for `"model_status": "loaded"`. If a model file is missing, the API keeps running in a clearly labelled fallback mode (`"models_not_loaded"`), which is only meant for development.

---

## API documentation

Base URL: `http://localhost:8000`. Every error returns:
```json
{ "detail": { "message": "Readable explanation of the problem" } }
```
Status codes:
- **422**: invalid input. Pydantic validation errors use FastAPI's standard `detail` list.
- **502**: Open-Meteo is unavailable.
- **503**: a data or model file is missing.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Check the server is running |
| GET | `/api/cities` | List the 15 valid cities |
| GET | `/api/climate/{city}` | All 120 months (2016–2025) for one city, used by the charts |
| GET | `/api/live-weather/{city}` | Live Open-Meteo conditions |
| POST | `/api/predictions` | Run the three models for a city and month |
| PUT | `/api/selection` | Validate the Planner's city and month before predicting (nothing is stored) |

### `POST /api/predictions`
Request:
```json
{ "city": "Rome", "month": 7, "include_history": true }
```
- `city`: 2–60 characters, one of the 15 cities.
- `month`: an integer from 1 to 12.

Response (shortened):
```json
{
  "city": "Rome",
  "month": 7,
  "month_name": "July",
  "observations": 10,
  "model_status": "loaded",
  "predicted_max_temperature_c": 31.6,
  "suitability": "Ideal",
  "cluster": { "id": 2, "name": "Hot, dry & sunny" },
  "historical_average": { "temp_min_avg_c": 21.07, "precip_total_mm": 15.87, "rainy_days": 2.9, "hci_mean": 87.3, "...": "..." }
}
```

### `GET /api/climate/{city}`
Example: `/api/climate/Rome`. The response has 120 rows; each row has the year, month, temperatures, rainfall, rainy days, humidity, dew point and HCI.
```json
{
  "city": "Rome",
  "years": [2016, 2017, "...", 2025],
  "history": [
    { "year": 2016, "month": 1, "temp_mean_c": 8.81, "temp_max_avg_c": 12.11, "precip_total_mm": 82.59, "rainy_days": 12, "humidity_mean_pct": 80.81, "hci_mean": 66.77, "...": "..." }
  ]
}
```

### `GET /api/live-weather/{city}`
Example: `/api/live-weather/Rome`. Open-Meteo publishes a new reading every 15 minutes (`interval_seconds`).
```json
{
  "city": "Rome",
  "source": "Open-Meteo",
  "updated_at": "2026-11-10T17:45",
  "interval_seconds": 900,
  "conditions": { "temperature_2m": 18.7, "apparent_temperature": 20.1, "relative_humidity_2m": 85, "wind_speed_10m": 4.9, "uv_index": 0, "description": "Overcast", "...": "..." },
  "today": { "max_c": 20.4, "min_c": 13.5, "rain_chance_pct": 93, "sunrise": "2026-11-10T06:53", "sunset": "2026-11-10T16:53" },
  "typical": { "month": 11, "high_c": 16.8, "low_c": 9.8 }
}
```

### `PUT /api/selection`
Called by the Planner when the user presses *Reveal conditions*, **before** any model runs. If it fails, no prediction is requested.

Request: `{ "city": "rome", "month": 7 }`

Response:
```json
{ "message": "Selection is valid and ready to use.", "city": "Rome", "month": 7, "observations": 10, "preferred_units": "metric" }
```
Errors (422): `{"city": "Narnia"}` → "No data for Narnia. Choose one of: …"; `{"month": 13}` → "Month: Input should be less than or equal to 12".

### Other routes
- `GET /api/health` returns `{ "status": "ok" }`.
- `GET /api/cities` returns `{ "cities": ["Amsterdam", "Athens", "..."] }`.


---

## How the AI models are integrated

For each prediction, `backend/app/ml.py`:
1. takes every year's record for the chosen city and month (2016–2025) and averages them into a **typical month**;
2. rebuilds the exact input columns each saved model expects (weather features, month as sin/cos, city as one-hot);
3. runs the **regression** (expected daily high), **classification** (Ideal / Moderate / Unfavourable) and **clustering** (climate character) models. The clustering input is standardised with the saved scaler first;
4. returns one JSON response to React.

The models and CSV are loaded once and cached (`lru_cache`), so later requests are fast. Model files stay on the server and are never sent to the browser.

## Validation and error handling

- **Planner flow:** `PUT /api/selection` validates the city and month on the server first; only if it succeeds does the website call `POST /api/predictions`.
- **Front end:** the planner checks that a city and a valid month are chosen. The destination search explains when nothing matches. API errors are shown as readable messages.
- **Back end:** Pydantic validates request bodies (city length, month 1–12). Unknown cities return 422 with the list of valid cities. Missing files return 503, and Open-Meteo failures return 502.
- **Server unreachable / timeout:** every page shows "Can't reach the EuroCast server…" instead of empty or old results, and recovers on the next request.
- **Live data failure** never hides the model results: the live panel keeps the last reading and says it couldn't update.

---

## Data sources

- Copernicus Climate Change Service, **ERA5-Land** hourly data (2016–2025), processed in Assignment 2.
- **Eurostat** `tour_occ_nim` (tourism nights), used for the Assignment 2 labels.
- **Eurostat GISCO** `CNTR_RG_60M_2024_4326` country boundaries, filtered to 15 countries.
- **Open-Meteo** forecast API for live conditions.
- Holiday Climate Index: Scott, D., Rutty, M., Amelung, B. and Tang, M. (2016).

## Authors

Phyo Khant Kyaw, Bryan Mok Heng Yao, Jonathan Too Kim Ghee and Aydan Pan Jien-Yeo — COS30049 Computing Technology Innovation Project.
