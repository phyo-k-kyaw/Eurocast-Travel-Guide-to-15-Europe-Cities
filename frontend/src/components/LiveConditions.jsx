import React, { useEffect, useState } from "react";
import { LIVE_POLL_MS } from "../lib/useLiveWeather";

const COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
const compass = deg => COMPASS[Math.round(((deg % 360) / 45)) % 8];
const clock = iso => (iso ? iso.slice(11, 16) : "–");

/** Simple weather symbol from the WMO code and day/night flag. */
function symbol(code, isDay) {
  if (code === 0 || code === 1) return isDay ? "☀" : "☾";
  if (code === 2) return isDay ? "⛅" : "☁";
  if (code === 3 || code === 45 || code === 48) return "☁";
  if (code >= 71 && code <= 77) return "❄";
  if (code === 85 || code === 86) return "❄";
  if (code >= 95) return "⛈";
  return "☂";
}

/** "Checked 20 s ago" style label that ticks every few seconds. */
function useSince(date) {
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick(n => n + 1), 5000);
    return () => clearInterval(timer);
  }, []);
  if (!date) return "–";
  const seconds = Math.max(0, Math.round((Date.now() - date.getTime()) / 1000));
  if (seconds < 10) return "just now";
  if (seconds < 60) return `${seconds} s ago`;
  return `${Math.round(seconds / 60)} min ago`;
}

/**
 * Prominent live panel (Open-Meteo, proxied by FastAPI). It updates by itself:
 * the hook polls every minute and the panel flashes when a new reading arrives.
 */
export default function LiveConditions({ live }) {
  const { data, error, checking, lastChecked, fresh, refresh } = live;
  const since = useSince(lastChecked);

  if (!data) {
    return (
      <section className="live-panel is-empty" aria-live="polite">
        <div className="live-badge"><span className="live-pulse" />Live</div>
        <p className="live-fallback">{error || "Connecting to Open-Meteo…"}</p>
      </section>
    );
  }

  const c = data.conditions;
  const typical = data.typical;
  const diff = typical && data.today.max_c != null ? data.today.max_c - typical.high_c : null;

  return (
    <section className={`live-panel${fresh ? " is-fresh" : ""}`} aria-live="polite" aria-label={`Live conditions in ${data.city}`}>
      <div className="live-top">
        <div className="live-badge"><span className="live-pulse" />Live now</div>
        <p className="live-status">
          {checking ? "Checking Open-Meteo…" : `Checked ${since}`} · auto-updates every {LIVE_POLL_MS / 60000} min
          {fresh && <b className="live-new"> · New reading</b>}
          {error && <b className="live-warn" title={error}> · Couldn’t update — showing the last reading</b>}
        </p>
        <button type="button" className="live-refresh" onClick={refresh} disabled={checking} aria-label="Check live conditions now">
          ↻ Refresh
        </button>
      </div>

      <div className="live-body">
        <div className="live-hero">
          <span className="live-symbol" aria-hidden="true">{symbol(c.weather_code, c.is_day)}</span>
          <div>
            <h3>{data.city} right now</h3>
            <p className="live-desc">{c.description}</p>
            <strong className="live-temp">{Math.round(c.temperature_2m)}<small>°C</small></strong>
            <p className="live-feels">Feels like {Math.round(c.apparent_temperature)}°C</p>
          </div>
        </div>

        <dl className="live-stats">
          <div><dt>Today</dt><dd>{Math.round(data.today.min_c)}° / {Math.round(data.today.max_c)}°C</dd></div>
          <div><dt>Chance of rain</dt><dd>{data.today.rain_chance_pct ?? "–"}%</dd></div>
          <div><dt>Humidity</dt><dd>{c.relative_humidity_2m}%</dd></div>
          <div><dt>Wind</dt><dd>{Math.round(c.wind_speed_10m)} km/h {compass(c.wind_direction_10m)}</dd></div>
          <div><dt>Gusts</dt><dd>{Math.round(c.wind_gusts_10m)} km/h</dd></div>
          <div><dt>Cloud cover</dt><dd>{c.cloud_cover}%</dd></div>
          <div><dt>UV index</dt><dd>{c.uv_index != null ? c.uv_index.toFixed(1) : "–"}</dd></div>
          <div><dt>Sunrise · sunset</dt><dd>{clock(data.today.sunrise)} · {clock(data.today.sunset)}</dd></div>
        </dl>
      </div>

      <p className="live-foot">
        {diff != null && (
          <span className="live-compare">
            Today’s high is <b>{Math.abs(diff).toFixed(1)}°{diff >= 0 ? " warmer" : " cooler"}</b> than a typical
            day this month ({typical.high_c}°C, 2016–2025).{" "}
          </span>
        )}
        Open-Meteo reading from {clock(data.updated_at)} local time ({data.timezone}); new readings every {Math.round(data.interval_seconds / 60)} min.
        Shown for context only — never used as model input.
      </p>
    </section>
  );
}
