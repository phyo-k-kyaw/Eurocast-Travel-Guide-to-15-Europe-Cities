import { useCallback, useEffect, useRef, useState } from "react";
import { getLiveWeather } from "./api";

/** How often the browser asks the API for new Open-Meteo data. */
export const LIVE_POLL_MS = 60 * 1000;

/**
 * Live conditions for one city, kept up to date without a page refresh.
 *
 * Open-Meteo publishes new "current" values every 15 minutes. We check every minute
 * (and again when the tab becomes visible), and mark the data as `fresh` for a few
 * seconds whenever Open-Meteo's timestamp changes, so the UI can highlight the update.
 */
export default function useLiveWeather(city) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  const [lastChecked, setLastChecked] = useState(null);
  const [fresh, setFresh] = useState(false);
  const lastStamp = useRef(null);
  const freshTimer = useRef(null);

  const check = useCallback(async () => {
    if (!city) return;
    setChecking(true);
    try {
      const next = await getLiveWeather(city);
      // Only treat it as an update when Open-Meteo's own timestamp (or the city) has changed.
      const stamp = `${next.city}|${next.updated_at}`;
      if (stamp !== lastStamp.current) {
        if (lastStamp.current?.startsWith(`${next.city}|`)) {
          setFresh(true);
          clearTimeout(freshTimer.current);
          freshTimer.current = setTimeout(() => setFresh(false), 4000);
        }
        lastStamp.current = stamp;
        setData(next);
      }
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setChecking(false);
      setLastChecked(new Date());
    }
  }, [city]);

  useEffect(() => {
    if (!city) return undefined;
    setData(null);
    lastStamp.current = null;
    check();
    const timer = setInterval(check, LIVE_POLL_MS);
    const onVisible = () => { if (document.visibilityState === "visible") check(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      clearTimeout(freshTimer.current);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [city, check]);

  return { data, error, checking, lastChecked, fresh, refresh: check };
}
