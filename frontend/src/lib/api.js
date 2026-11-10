import axios from "axios";

/**
 * All application data is fetched with Axios.
 *
 * `/api` is proxied to FastAPI by Vite in development, so the browser never
 * needs cross-origin access to the backend. Set VITE_API_URL to override.
 */
const API_BASE = import.meta.env.VITE_API_URL ?? "/api";
const client = axios.create({ baseURL: API_BASE, headers: { "Content-Type": "application/json" } });

/** Static assets (the Europe GeoJSON) are served by Vite from /public. */
const assetClient = axios.create({ baseURL: import.meta.env.BASE_URL ?? "/" });

/** Translate FastAPI's error response into a concise message for the UI. */
async function request(config) {
  try {
    const response = await client.request(config);
    return response.data;
  } catch (error) {
    const detail = error.response?.data?.detail;
    throw new Error(detail?.message ?? detail ?? "The server could not process the request.");
  }
}

/** Retrieve select-menu options from the same data source as the API. */
export const getCities = () => request({ url: "/cities" });

/** Submit a city-month selection for live model prediction. */
export const getPrediction = (selection) => request({ url: "/predictions", method: "POST", data: selection });

/**
 * Retrieve every recorded year for the selected city and month.
 * NOTE (to decide later): still called by App.jsx, but its data is no longer displayed.
 */
export const getClimateHistory = (city, month) => request({ url: `/climate/${encodeURIComponent(city)}/${month}` });

/** Retrieve all months of 2016–2025 for one city (heatmap and HCI line chart). */
export const getCityHistory = (city) => request({ url: `/climate/${encodeURIComponent(city)}` });

/** Retrieve current measured/forecast conditions proxied by FastAPI from Open-Meteo. */
export const getLiveWeather = (city) => request({ url: `/live-weather/${encodeURIComponent(city)}` });

/**
 * Fetch the filtered Eurostat 1:60M country boundaries used by the D3 map.
 * The file lives at `public/data/filtered_europe_cities_countries_4326.geojson`.
 */
export async function getEuropeGeoJson() {
  const response = await assetClient.get("data/filtered_europe_cities_countries_4326.geojson");
  return response.data;
}
