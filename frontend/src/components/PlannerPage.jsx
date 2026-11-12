/**
 * Planner page (#/planner).
 *
 * The traveller picks a city and a month. "Reveal conditions" runs the three
 * Assignment 2 models through the API, then the page scrolls down to the briefing:
 * prediction cards (Briefing) and live Open-Meteo conditions (LiveConditions).
 * All state lives in App.jsx so the Map & charts page stays in sync.
 */
import React from "react";
import Briefing from "./Briefing";
import CitySearchSelect from "./CitySearchSelect";
import LiveConditions from "./LiveConditions";

const months = ["January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"];

export default function PlannerPage({
  cities, selection, setSelection, loading, error, submit, result, cityHistory, live, resultsRef,
}) {
  return (
    <section id="plan" className="section plan-section">
      <header className="section-head">
        <p className="micro"><span>Planner</span>Your climate briefing</p>
        <div className="section-head-row">
          <h1 className="section-title">Pick a month.<br /><em>Read the season.</em></h1>
        </div>
      </header>

      <div className="planner-grid">
        <form className="planner-card" onSubmit={submit} noValidate>
          <div className="planner-head">
            <h3>Travel planner</h3>
            <p>{loading ? "Consulting the models…" : "Validated before every prediction"}</p>
          </div>
          <div className="field-row">
            {/* Destination: type to search, then pick from the results (no typos possible). */}
            <div className="field">
              <span id="destination-label">Destination</span>
              {cities.length ? (
                <CitySearchSelect
                  value={selection.city}
                  options={cities}
                  disabled={loading}
                  labelledBy="destination-label"
                  onChange={(city) => setSelection({ ...selection, city })}
                />
              ) : (
                <input className="combo-input" value="Loading cities…" disabled readOnly aria-labelledby="destination-label" />
              )}
            </div>
            <label className="field">
              <span>Travel month (any year)</span>
              <div className="select-wrap">
                <select
                  value={selection.month}
                  onChange={(event) => setSelection({ ...selection, month: event.target.value })}
                  disabled={loading}
                >
                  {months.map((month, index) => <option key={month} value={index + 1}>{month}</option>)}
                </select>
              </div>
            </label>
          </div>
          <p className="field-hint-row">
            Based on typical conditions from 2016–2025, not a forecast for a specific year.
          </p>
          <button className="btn btn-accent planner-submit" type="submit" disabled={loading}>
            {loading ? "Reading the skies…" : "Reveal conditions"}
          </button>
          {error && <p className="error" role="alert">{error}</p>}
        </form>

        <div className="plan-note-card">
          <p className="micro">How to read it</p>
          <p className="plan-note-lead">A <em>briefing</em>, not a forecast.</p>
          <p>
            Each result describes a <b>typical month</b> for that city, built from ten years of measured
            weather (2016–2025). It tells you what the month is <b>usually</b> like — not the weather on your
            exact travel dates.
          </p>
          <p>
            That is why there is no year to choose: July 2027 and July 2030 give the same briefing. Weather for
            specific days can only be forecast reliably about 10 days ahead.
          </p>
          <p>
            Below your briefing, <b>Live conditions</b> show the real weather in the city today. They are shown
            separately and are never used by the models.
          </p>
          <div className="plan-note-tags"><span>ERA5-Land</span><span>Eurostat</span><span>Open-Meteo</span></div>
        </div>
      </div>

      {loading && !result && (
        <div className="result-skeleton" aria-hidden="true"><span /><span /><span /><span /></div>
      )}

      {!loading && !result && !error && (
        <section className="empty">
          <span aria-hidden="true">✦</span>
          <h3>Your climate briefing will appear here.</h3>
          <p>Select a city and month to view a model prediction and interactive history.</p>
        </section>
      )}

      {result && (
        <div className="results" ref={resultsRef}>
          <div className="result-heading">
            <div>
              <p className="micro">Your climate briefing</p>
              <h3>{result.city} <em>in {result.month_name}</em></h3>
              <p>Predictions describe a typical {result.month_name}, based on {result.observations} observations from 2016–2025.</p>
            </div>
            {result.model_status !== "loaded" && (
              <p className="notice">
                Demo fallback: copy the three <code>.joblib</code> files into <code>backend/models</code> to
                run the trained models. {result.setup_message}
              </p>
            )}
          </div>

          <Briefing result={result} cityHistory={cityHistory} live={live.data} />
          <LiveConditions live={live} />
        </div>
      )}
    </section>
  );
}
