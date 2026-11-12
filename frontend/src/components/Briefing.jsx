import React, { useMemo } from "react";
import { briefingRows, downloadCsv, fileSlug } from "../lib/exportFiles";

const MONTHS = ["January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"];

/** Plain-English meaning of each classification label (labels came from HCI + travel demand in Assignment 2). */
const SUITABILITY_TEXT = {
  Ideal: "Comfortable sightseeing weather (HCI 80 or above) in a month when travellers usually visit.",
  Moderate: "Acceptable weather, or comfortable weather outside the usual travel season.",
  Unfavourable: "Weather is uncomfortable for sightseeing (HCI below 60) — expect cold, wet or dull days.",
};

/** What each climate cluster feels like on the ground. */
const CLUSTER_TEXT = {
  "Hot, dry & sunny": "Long, bright days with little rain. Plan walks for mornings and evenings.",
  "Mild & changeable": "Comfortable temperatures with a mix of sun and showers. Bring layers.",
  "Cold, damp & dark": "Short, grey days and frequent drizzle. Great for museums and cafés.",
};

const comfortWord = hci => (hci >= 80 ? "very good" : hci >= 60 ? "acceptable" : "poor");
const labelClass = label => String(label ?? "").toLowerCase().replaceAll(" ", "-");

/** Simple packing suggestions from the month's typical weather. */
function packingList(avg, high) {
  const items = [];
  const low = avg.temp_min_avg_c;
  if (low < 3) items.push("Warm coat, hat and gloves");
  else if (low < 10) items.push("Warm layers for the evenings");
  if (high >= 27) items.push("Light, breathable clothes");
  else if (high >= 18) items.push("T-shirts plus a light jacket");
  if (avg.rainy_days >= 12) items.push("Rain jacket or umbrella — rain is common");
  else if (avg.rainy_days >= 6) items.push("A compact umbrella");
  else items.push("Rain is rare — leave the umbrella");
  if (high >= 24 || avg.radiation_mean_wm2 >= 220) items.push("Sunscreen and sunglasses");
  if (avg.humidity_mean_pct >= 80) items.push("Quick-dry fabrics — it feels damp");
  if (avg.wind_mean_ms >= 4.5) items.push("A windproof layer");
  if (avg.snow_days >= 2) items.push("Waterproof boots for snow");
  return items.slice(0, 5);
}

/** The climate briefing shown after "Reveal conditions". */
export default function Briefing({ result, cityHistory = [], live = null }) {
  const avg = result.historical_average;
  const high = result.predicted_max_temperature_c;
  const low = avg.temp_min_avg_c;

  // Rank the 12 months of this city by average HCI (2016–2025).
  const ranking = useMemo(() => {
    if (!cityHistory.length) return null;
    const months = Array.from({ length: 12 }, (_, i) => {
      const rows = cityHistory.filter(d => d.month === i + 1);
      return { month: i + 1, hci: rows.reduce((sum, d) => sum + d.hci_mean, 0) / rows.length };
    }).sort((a, b) => b.hci - a.hci);
    return { best: months.slice(0, 3), rank: months.findIndex(m => m.month === result.month) + 1 };
  }, [cityHistory, result.month]);

  const pack = packingList(avg, high);

  // Warming trend: straight-line fit of each year's average temperature (°C per decade).
  const trend = useMemo(() => {
    const years = [...new Set(cityHistory.map(d => d.year))].sort();
    if (years.length < 5) return null;
    const points = years.map(year => {
      const rows = cityHistory.filter(d => d.year === year);
      return [year, rows.reduce((sum, d) => sum + d.temp_mean_c, 0) / rows.length];
    });
    const meanX = points.reduce((s, [x]) => s + x, 0) / points.length;
    const meanY = points.reduce((s, [, y]) => s + y, 0) / points.length;
    const slope = points.reduce((s, [x, y]) => s + (x - meanX) * (y - meanY), 0)
      / points.reduce((s, [x]) => s + (x - meanX) ** 2, 0);
    return { perDecade: slope * 10, from: years[0], to: years[years.length - 1] };
  }, [cityHistory]);

  /** Export: the briefing as a CSV file (opens in Excel / Google Sheets). */
  function downloadBriefing() {
    const best = ranking && { ...ranking, best: ranking.best.map(m => ({ ...m, name: MONTHS[m.month - 1] })) };
    downloadCsv(
      briefingRows({ result, ranking: best, trend, live }),
      `eurocast-briefing-${fileSlug(result.city)}-${fileSlug(result.month_name)}.csv`,
    );
  }

  return (
    <>
      <div className="briefing-actions" role="group" aria-label="Download briefing">
        <button type="button" className="btn btn-dark btn-sm" onClick={downloadBriefing}>↓ Download briefing (CSV)</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => window.print()}>Print / save as PDF</button>
      </div>

      <div className="metric-grid">
        <article className="metric metric-warm">
          <span className="metric-label">Expected daily temperature</span>
          <strong>{Math.round(low)}–{Math.round(high)}<small>°C</small></strong>
          <span className="metric-foot">Predicted high {high}°C (regression model) · typical low {low}°C</span>
        </article>

        <article className={`metric metric-${labelClass(result.suitability)}`}>
          <span className="metric-label">Suitability to travel</span>
          <strong className="metric-text">{result.suitability}</strong>
          <p className="metric-explain">{SUITABILITY_TEXT[result.suitability]}</p>
          <span className="metric-foot">
            Classification model · inferred from the Holiday Climate Index (HCI {Math.round(avg.hci_mean)}/100),
            based on research by{" "}
            <a href="https://doi.org/10.3390/atmos7060080" target="_blank" rel="noreferrer">Daniel Scott et al. (2016)</a>
          </span>
        </article>

        <article className="metric metric-plain">
          <span className="metric-label">Climate character</span>
          <strong className="metric-text">{result.cluster.name}</strong>
          <p className="metric-explain">{CLUSTER_TEXT[result.cluster.name] ?? ""}</p>
          <span className="metric-foot">Clustering model</span>
        </article>

        <article className="metric metric-rain">
          <span className="metric-label">Typical rainfall</span>
          <strong>{Math.round(avg.precip_total_mm)}<small>mm</small></strong>
          <p className="metric-explain">
            Rain on about <b>{Math.round(avg.rainy_days)} of {Math.round(avg.days ?? 30)} days</b>
            {avg.heavy_rain_days >= 1 ? `, with ${Math.round(avg.heavy_rain_days)} heavy-rain day${Math.round(avg.heavy_rain_days) > 1 ? "s" : ""}` : ""}.
          </p>
          <span className="metric-foot">2016–2025 average for {result.month_name}</span>
        </article>
      </div>

      {trend && trend.perDecade > 0.1 && (
        <p className="trend-note">
          <span className="trend-icon" aria-hidden="true">↗</span>
          <span>
            <b>Recent years have been warming.</b> {result.city} warmed by about{" "}
            <b>+{trend.perDecade.toFixed(1)} °C per decade</b> over {trend.from}–{trend.to}, so expect it to be
            slightly warmer than shown.
          </span>
        </p>
      )}

      <div className="briefing-grid">
        <article className="insight-card">
          <p className="micro">Comfort</p>
          <h3>How it will feel</h3>
          <p>
            Holiday Climate Index <b>{Math.round(avg.hci_mean)}/100</b> — {comfortWord(avg.hci_mean)} for sightseeing.
            Expect around <b>{Math.round(avg.humidity_mean_pct)}% humidity</b>
            {avg.wind_mean_ms != null && <> and <b>{(avg.wind_mean_ms * 3.6).toFixed(0)} km/h</b> average wind</>}.
          </p>
          <div className="hci-meter"><span style={{ width: `${Math.min(avg.hci_mean, 100)}%` }} /></div>
          <div className="hci-labels"><span>Poor &lt;60</span><span>Acceptable</span><span>Very good 80+</span></div>
        </article>

        <article className="insight-card">
          <p className="micro">Best time to go</p>
          <h3>{ranking ? `Top months in ${result.city}` : "Comparing months…"}</h3>
          {ranking && (
            <>
              <ol className="best-months">
                {ranking.best.map(m => (
                  <li key={m.month} className={m.month === result.month ? "is-current" : ""}>
                    <span>{MONTHS[m.month - 1]}</span><b>HCI {Math.round(m.hci)}</b>
                  </li>
                ))}
              </ol>
              <p>
                {result.month_name} ranks <b>#{ranking.rank} of 12</b> for comfort
                {ranking.rank <= 3 ? " — great timing." : "."}
              </p>
            </>
          )}
        </article>

        <article className="insight-card">
          <p className="micro">What to pack</p>
          <h3>For {result.month_name}</h3>
          <ul className="pack-list">
            {pack.map(item => <li key={item}>{item}</li>)}
          </ul>
        </article>
      </div>
    </>
  );
}
