import React, { useEffect, useMemo, useRef, useState } from "react";
import * as d3 from "d3";
import ClimateCharts, { CHARTS } from "./charts/ClimateCharts";
import EuropeMap from "./EuropeMap";
import { CITY_META, CITY_NAMES, capitalLabel } from "../data/countries";

const MONTHS = ["January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"];
const SHORT = MONTHS.map(name => name.slice(0, 3));

/** One short insight per chart, worked out from the city's 2016–2025 monthly averages. */
function useInsights(cityHistory) {
  return useMemo(() => {
    if (!cityHistory.length) return {};
    const peak = field => d3.greatest(
      d3.range(1, 13).map(month => ({
        month,
        value: d3.mean(cityHistory.filter(d => d.month === month), d => d[field]),
      })),
      d => d.value,
    );
    const warm = peak("temp_mean_c");
    const wet = peak("precip_total_mm");
    const humid = peak("humidity_mean_pct");
    const comfy = peak("hci_mean");
    return {
      heatmap: `Warmest: ${SHORT[warm.month - 1]} · ${warm.value.toFixed(1)}°C average`,
      rainfall: `Wettest: ${SHORT[wet.month - 1]} · ${wet.value.toFixed(0)} mm`,
      humidity: `Most humid: ${SHORT[humid.month - 1]} · ${humid.value.toFixed(0)}%`,
      hci: `Most comfortable: ${SHORT[comfy.month - 1]} · HCI ${comfy.value.toFixed(0)}`,
    };
  }, [cityHistory]);
}

/**
 * Type-to-filter destination picker. Matches city or country names; Enter picks the
 * first match, and an informative message is shown when nothing matches.
 */
function DestinationSearch({ selectedCity, onSelect }) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const matches = CITY_NAMES.filter(city => !q
    || city.toLowerCase().includes(q)
    || CITY_META[city].country.toLowerCase().includes(q));

  function submit(event) {
    event.preventDefault();
    if (q && matches.length) {
      onSelect(matches[0]);
      setQuery("");
    }
  }

  let status = `${CITY_NAMES.length} destinations`;
  if (q && matches.length) status = `${matches.length} match${matches.length > 1 ? "es" : ""} · press Enter for ${matches[0]}`;
  if (q && !matches.length) status = `No destination matches “${query.trim()}”. Try a city like Rome or a country like Spain.`;

  return (
    <div className="explore-panel dest-search">
      <form onSubmit={submit} role="search">
        <label className="micro" htmlFor="dest-search-input">Find a destination</label>
        <input
          id="dest-search-input"
          type="search"
          value={query}
          maxLength={40}
          autoComplete="off"
          placeholder="Type a city or country…"
          aria-describedby="dest-search-status"
          onChange={event => setQuery(event.target.value)}
        />
      </form>
      <p id="dest-search-status" className={`dest-search-status${q && !matches.length ? " is-error" : ""}`} aria-live="polite">
        {status}
      </p>
      <div className="city-chips explore-chips">
        {matches.map(city => {
          const active = city === selectedCity;
          return (
            <button
              key={city}
              type="button"
              className={`city-chip${active ? " is-active" : ""}`}
              onClick={() => { onSelect(city); setQuery(""); }}
              aria-pressed={active}
            >
              <span>{city}</span>
              <small>{CITY_META[city].country}</small>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Explore page: full-size map plus a calm sidebar. Insights sit in a small dock on the map
 * and expand into a chart card on demand.
 */
export default function ExplorePage({
  geoJson, mapError, selection, portraitImage, result, cityHistory, loading, error = "", onSelectCity, onMonthChange,
}) {
  const [activeChart, setActiveChart] = useState(null);
  const chartRef = useRef(null);
  const insights = useInsights(cityHistory);
  const meta = CITY_META[selection.city] ?? null;
  const activeIndex = CHARTS.findIndex(chart => chart.key === activeChart);

  // Wide screens show the chart as a card over the map; narrow screens put it below the map.
  const [wide, setWide] = useState(() => window.matchMedia("(min-width: 1081px)").matches);
  useEffect(() => {
    const query = window.matchMedia("(min-width: 1081px)");
    const onChange = event => setWide(event.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  const overlay = Boolean(activeChart) && wide;
  // With the card open (bottom-right), a selected city is placed in the upper-left area.
  const focusAnchor = overlay ? { x: 0.3, y: 0.36 } : { x: 0.5, y: 0.5 };

  // Esc closes the open chart.
  useEffect(() => {
    const onKey = event => { if (event.key === "Escape") setActiveChart(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // On narrow screens the chart sits below the map, so bring it into view when opened.
  useEffect(() => {
    if (activeChart && !wide) {
      chartRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [activeChart]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="explore" aria-labelledby="explore-title">
      <header className="explore-head">
        <p className="micro"><span>Explore</span>Map &amp; insights</p>
        <h1 id="explore-title" className="section-title">
          Choose a destination.<br /><em>Open an insight when you’re curious.</em>
        </h1>
        <p className="explore-note">
          <b>Historical data, not a prediction.</b> The map and charts show weather measured in 2016–2025.
          For a prediction for your trip, use the <a href="#/planner">Planner</a>.
        </p>
      </header>

      <div className="explore-layout">
        <aside className="explore-sidebar" aria-label="Destination and insights">
          <DestinationSearch selectedCity={selection.city} onSelect={onSelectCity} />

          {meta && (
            <div className="explore-panel explore-country">
              <div className="explore-country-top">
                <div className="explore-country-thumb">
                  {portraitImage && <img src={portraitImage} alt={`${selection.city}, ${meta.country}`} loading="lazy" />}
                </div>
                <div className="explore-country-text">
                  <p className="micro">Selected destination</p>
                  <h3>
                    {selection.city}
                    <img src={`https://flagcdn.com/w40/${meta.flag}.png`} alt={`${meta.country} flag`} width="20" height="14" />
                  </h3>
                  <p className="country-name">{meta.country} · {capitalLabel(meta)}</p>
                </div>
              </div>
              <p className="country-note">{meta.note}</p>
              <label className="explore-month">
                <span className="micro">Travel month</span>
                <select value={selection.month} onChange={event => onMonthChange(event.target.value)}>
                  {MONTHS.map((name, index) => <option key={name} value={index + 1}>{name}</option>)}
                </select>
              </label>
              {/* Server problem: say so clearly instead of showing old or empty results. */}
              {error && <p className="error" role="alert">{error}</p>}
              {result && !error && (
                <dl className="explore-facts">
                  {/* Range = typical daily low (2016–2025 average) to the regression model's predicted daily high. */}
                  <div title="Typical daily low (2016–2025 average) to the model's predicted daily high">
                    <dt>Expected temp.</dt>
                    <dd>
                      {result.historical_average?.temp_min_avg_c != null
                        ? `${Math.round(result.historical_average.temp_min_avg_c)}–${Math.round(result.predicted_max_temperature_c)}°C`
                        : `Up to ${result.predicted_max_temperature_c}°C`}
                    </dd>
                  </div>
                  <div><dt>Travel suitability</dt><dd>{result.suitability}</dd></div>
                </dl>
              )}
            </div>
          )}

        </aside>

        <div className="explore-stage">
          <div className="map-card explore-map">
            {geoJson ? (
              <EuropeMap geoJson={geoJson} selectedCity={selection.city} onSelect={onSelectCity} focusAnchor={focusAnchor} />
            ) : (
              <div className="map-loading">{mapError || "Drawing the map…"}</div>
            )}
            <div className="map-legend">
              <span><i className="legend-dot legend-selected" />Selected</span>
              <span><i className="legend-dot" />Destination</span>
              <span className="map-count">15 countries · Eurostat 1:60M boundaries</span>
            </div>
          </div>

          {/* Insight dock: a small selector in the map's bottom-right corner that expands
              into the chart card, and collapses back when the chart is closed. */}
          <div
            className={`insight-dock${activeChart ? " is-open" : ""}${wide ? " is-floating" : ""}`}
            ref={chartRef}
          >
            {activeChart ? (
              <div className="insight-expanded" key="open" role="dialog" aria-label={`${CHARTS[activeIndex].title} chart`}>
                <div className="explore-chart-bar">
                  <div className="insight-tabs" role="tablist" aria-label="Switch insight">
                    {CHARTS.map(chart => (
                      <button
                        key={chart.key}
                        type="button"
                        role="tab"
                        aria-selected={chart.key === activeChart}
                        className={chart.key === activeChart ? "is-active" : ""}
                        onClick={() => setActiveChart(chart.key)}
                      >
                        {chart.short}
                      </button>
                    ))}
                  </div>
                  <button type="button" className="chart-close" onClick={() => setActiveChart(null)} aria-label="Close chart">
                    <span aria-hidden="true">×</span>
                  </button>
                </div>
                {error ? (
                  <p className="error" role="alert">{error}</p>
                ) : cityHistory.length ? (
                  <ClimateCharts only={activeChart} compact={overlay} cityHistory={cityHistory} city={result?.city ?? selection.city} month={result?.month} />
                ) : (
                  <p className="charts-empty">Loading the history for this destination…</p>
                )}
              </div>
            ) : (
              <div className="insight-collapsed" key="closed">
                <p className="micro">Insights · {selection.city || "Europe"}</p>
                {CHARTS.map((chart, index) => (
                  <button key={chart.key} type="button" className="insight-item" onClick={() => setActiveChart(chart.key)}>
                    <span className="insight-index">{String(index + 1).padStart(2, "0")}</span>
                    <span className="insight-text">
                      <strong>{chart.title}</strong>
                      <small>{error ? "Unavailable right now" : insights[chart.key] ?? (loading ? "Loading…" : chart.hint)}</small>
                    </span>
                    <span className="insight-arrow" aria-hidden="true">↗</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
