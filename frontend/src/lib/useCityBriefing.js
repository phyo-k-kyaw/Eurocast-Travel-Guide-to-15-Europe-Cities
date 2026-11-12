import { useCallback, useRef, useState } from "react";
import { getCityHistory, getPrediction, validateSelection } from "./api";

/**
 * One independent "city + month" selection with its model results.
 *
 * The Planner and the Map & charts page each create their own copy of this hook,
 * so choosing a city on one page never changes the other page.
 *
 * Returns:
 *   selection     { city, month }  — what the user has picked
 *   setSelection  change the pick without fetching (e.g. while filling in a form)
 *   result        prediction from POST /api/predictions (null until loaded)
 *   cityHistory   all 120 months for the city (charts, best months, warming trend)
 *   loading, error
 *   run(city, month, { validate })  fetch predictions and history for a city and month.
 *       With validate: true (the Planner), the selection is first checked with
 *       PUT /api/selection, and the models only run if the server accepts it.
 */
export default function useCityBriefing() {
  const [selection, setSelection] = useState({ city: "", month: String(new Date().getMonth() + 1) });
  const [result, setResult] = useState(null);
  const [cityHistory, setCityHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const latest = useRef(0); // ignore slow, out-of-date responses if the user clicks quickly

  const run = useCallback(async (city, month, { validate = false } = {}) => {
    if (!city) return;
    const requestId = ++latest.current;
    setSelection({ city, month: String(month) });
    setError("");
    setLoading(true);
    try {
      // 1. Optional server-side check (PUT). A 422 here stops before any model runs.
      let checkedCity = city;
      if (validate) {
        const checked = await validateSelection({ city, month: Number(month) });
        checkedCity = checked.city;
      }
      // 2. Run the models (POST) and load the city's chart data (GET) at the same time.
      const request = { city: checkedCity, month: Number(month), include_history: true };
      const [prediction, cityClimate] = await Promise.all([
        getPrediction(request),
        getCityHistory(checkedCity),
      ]);
      if (requestId !== latest.current) return;
      setResult(prediction);
      setCityHistory(cityClimate.history);
    } catch (err) {
      if (requestId !== latest.current) return;
      setError(err.message);
      setResult(null);
      setCityHistory([]);
    } finally {
      if (requestId === latest.current) setLoading(false);
    }
  }, []);

  return { selection, setSelection, result, cityHistory, loading, error, setError, run };
}
