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

/** Requests that take longer than this are stopped with a clear message. */
const TIMEOUT_MS = 15000;

/**
 * Turn any failed request into one short, readable message for the user.
 * Handles: our API's {"detail": {"message"}} errors, FastAPI/Pydantic validation
 * lists, a server that cannot be reached, timeouts and unexpected server errors.
 */
export function friendlyError(error) {
  if (error.code === "ECONNABORTED") return "The server took too long to answer. Please try again.";
  if (!error.response) return "Can't reach the EuroCast server. Check that the back end is running, then try again.";

  const { status, data } = error.response;
  const detail = data?.detail;
  if (detail?.message) return detail.message;                       // our own api_error() messages
  if (Array.isArray(detail)) {                                       // Pydantic validation errors (422)
    return detail.map(item => {
      const field = String(item.loc?.slice(-1)[0] ?? "input");
      const label = field.charAt(0).toUpperCase() + field.slice(1);      // "month" -> "Month"
      return `${label}: ${String(item.msg).replace(/^Value error, /, "")}`;
    }).join("; ");
  }
  if (typeof detail === "string") return detail;
  if (status >= 500) return "The EuroCast server is unavailable right now. Please try again in a moment.";
  return "The request could not be completed. Please check your input and try again.";
}

/** Send a request and return its JSON, or throw an Error with a friendly message. */
async function request(config) {
  try {
    const response = await client.request({ timeout: TIMEOUT_MS, ...config });
    return response.data;
  } catch (error) {
    throw new Error(friendlyError(error));
  }
}

/** Retrieve select-menu options from the same data source as the API. */
export const getCities = () => request({ url: "/cities" });

/**
 * PUT: check a city + month on the server before predicting (used by the Planner).
 * Returns the official city spelling and how many years of data support it.
 */
export const validateSelection = (selection) => request({ url: "/selection", method: "PUT", data: selection });

/** POST: run the three models for a city + month. */
export const getPrediction = (selection) => request({ url: "/predictions", method: "POST", data: selection });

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
