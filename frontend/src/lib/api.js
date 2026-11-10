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

/** Retrieve every recorded year for the selected city and month. */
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

/** Request a larger rendition than Wikipedia's 320px default thumbnail. */
function resizeWikimediaImage(url, width = 1600) {
  if (!url) return "";
  return url.replace(/\/(\d+)px-/, `/${width}px-`);
}

/**
 * Load the lead photograph for a destination from the Wikipedia REST API.
 * No API key is required and the endpoint allows browser CORS requests.
 */
export async function getCountryImage(title) {
  const response = await wikiClient.get(`/page/summary/${encodeURIComponent(title)}`);
  const data = response.data;
  const source = data.originalimage?.source ?? data.thumbnail?.source ?? "";
  return {
    image: resizeWikimediaImage(source),
    description: data.description ?? "",
    page: data.content_urls?.desktop?.page ?? "https://commons.wikimedia.org",
  };
}
