import React, { useCallback, useEffect, useRef, useState } from "react";
import ClimateCharts from "./components/ClimateCharts";
import CountryPortrait from "./components/CountryPortrait";
import EuropeMap from "./components/EuropeMap";
import { CITY_META, CITY_NAMES, capitalLabel } from "./data/countries";
import { getCities, getCityHistory, getClimateHistory, getEuropeGeoJson, getLiveWeather, getPrediction } from "./lib/api";
import useCountryImage from "./lib/useCountryImage";
import "./styles.css";

const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** Convert backend labels into an accessible colour class. */
function labelClass(label) {
  return String(label ?? "").toLowerCase().replaceAll(" ", "-");
}

function monthName(value) {
  return months[Number(value) - 1] ?? "";
}

export default function App() {
  const [cities, setCities] = useState([]);
  const [selection, setSelection] = useState({ city: "", month: String(new Date().getMonth() + 1) });
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [cityHistory, setCityHistory] = useState([]);
  const [liveWeather, setLiveWeather] = useState(null);
  const [liveWeatherError, setLiveWeatherError] = useState("");
  const [geoJson, setGeoJson] = useState(null);
  const [mapError, setMapError] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [scrolled, setScrolled] = useState(false);
  const started = useRef(false);

  // Load valid city choices from the same CSV-backed endpoint used by prediction.
  useEffect(() => {
    let active = true;
    getCities()
      .then(({ cities: availableCities }) => {
        if (!active) return;
        setCities(availableCities);
        setSelection((current) => ({ ...current, city: availableCities[0] ?? "" }));
      })
      .catch((err) => {
        if (!active) return;
        // Keep the map and portrait browsable when the API is offline; the error
        // banner still explains that predictions are unavailable.
        setCities(CITY_NAMES);
        setSelection((current) => ({ ...current, city: current.city || CITY_NAMES[0] }));
        setError(`Could not load cities: ${err.message}`);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // The Eurostat boundaries are a static asset; Axios feeds them straight to D3.
  useEffect(() => {
    let active = true;
    getEuropeGeoJson()
      .then((data) => {
        if (active) setGeoJson(data);
      })
      .catch(() => {
        if (active) setMapError("The Europe map could not be loaded.");
      });
    return () => {
      active = false;
    };
  }, []);

  const runPrediction = useCallback(async (city, month) => {
    if (!city) return;
    setError("");
    setLoading(true);
    try {
      const request = { city, month: Number(month), include_history: true };
      const [prediction, climate, cityClimate] = await Promise.all([
        getPrediction(request),
        getClimateHistory(request.city, request.month),
        getCityHistory(request.city),
      ]);
      setResult(prediction);
      setHistory(climate.history);
      setCityHistory(cityClimate.history);
      // A live-service outage must not hide the Assignment 2 model result.
      try {
        setLiveWeather(await getLiveWeather(city));
        setLiveWeatherError("");
      } catch (liveError) {
        setLiveWeather(null);
        setLiveWeatherError(liveError.message);
      }
    } catch (err) {
      setError(err.message);
      setResult(null);
      setHistory([]);
      setCityHistory([]);
      setLiveWeather(null);
      setLiveWeatherError("");
    } finally {
      setLoading(false);
    }
  }, []);

  // Open with a complete briefing rather than an empty results area.
  useEffect(() => {
    if (started.current || !cities.length) return;
    started.current = true;
    runPrediction(cities[0], selection.month);
  }, [cities, runPrediction, selection.month]);

  // Reveal sections as they enter the viewport (and after results add new content).
  useEffect(() => {
    const elements = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      elements.forEach((element) => element.classList.add("is-visible"));
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -6% 0px" }
    );
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [result, geoJson]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const portrait = useCountryImage(selection.city || "Amsterdam");
  const selectedMeta = CITY_META[selection.city] ?? null;
  const average = result?.historical_average;

  function submit(event) {
    event.preventDefault();
    if (!selection.city) return setError("Please select a city.");
    const month = Number(selection.month);
    if (!Number.isInteger(month) || month < 1 || month > 12) return setError("Please choose a month.");
    runPrediction(selection.city, month);
  }

  /** Map selections update the planner and instantly refresh every panel. */
  function chooseCity(city) {
    setSelection((current) => ({ ...current, city }));
    runPrediction(city, Number(selection.month));
  }

  return (
    <div className="site">
      <a className="skip-link" href="#map">Skip to the map</a>

      <header className="nav" data-scrolled={scrolled}>
        <div className="nav-inner">
          <a className="brand" href="#top" aria-label="EuroCast Home">
            <span className="brand-mark" aria-hidden="true">EC</span>
            <span className="brand-text">EuroCast</span>
          </a>
          <nav className="nav-links" aria-label="Page sections">
            <a href="#map">Map</a>
            <a href="#plan">Planner</a>
            <a href="#charts">Charts</a>
            <a href="#method">Method</a>
          </nav>
          <a className="btn btn-dark btn-sm nav-cta" href="#plan">Plan a trip</a>
        </div>
      </header>

      <main id="top">
        <section className="hero">
          <div className="hero-glow" aria-hidden="true" />
          <div className="hero-grid">
            <div className="hero-copy">
              <p className="kicker"><span className="kicker-dot" />European travel weather · 2016—2025</p>
              <h1>Go where the <em>weather</em> loves you back.</h1>
              <p className="lede">
                Fifteen cities, ten years of ERA5-Land observations and three machine-learning models,
                composed into one calm, visual travel briefing.
              </p>
              <div className="hero-actions">
                <a className="btn btn-accent" href="#map">Explore the map <span aria-hidden="true">↘</span></a>
                <a className="btn btn-ghost" href="#plan">Build a briefing</a>
              </div>
              <dl className="hero-stats">
                <div><dt>15</dt><dd>European<br />cities</dd></div>
                <div><dt>10</dt><dd>years of<br />ERA5-Land</dd></div>
                <div><dt>03</dt><dd>trained<br />models</dd></div>
                <div><dt>04</dt><dd>interactive<br />D3 charts</dd></div>
              </dl>
            </div>
            <div className="hero-visual">
              <CountryPortrait
                meta={portrait.meta}
                image={portrait.image}
                caption={portrait.caption}
                loading={portrait.loading}
                failed={portrait.failed}
              />
            </div>
          </div>
        </section>

        <section id="map" className="section map-section reveal">
          <header className="section-head">
            <p className="micro"><span>01</span>The map</p>
            <div className="section-head-row">
              <h2 className="section-title">Choose a country.<br /><em>Watch the briefing change.</em></h2>
              <p className="section-sub">
                Click a highlighted country or its city marker. Every selection updates the country portrait,
                the planner and the D3 charts together.
              </p>
            </div>
          </header>

          <div className="map-layout">
            <div className="map-card">
              {geoJson ? (
                <EuropeMap geoJson={geoJson} selectedCity={selection.city} onSelect={chooseCity} />
              ) : (
                <div className="map-loading">{mapError || "Drawing the map…"}</div>
              )}
              <div className="map-legend">
                <span><i className="legend-dot legend-selected" />Selected</span>
                <span><i className="legend-dot" />Destination</span>
                <span className="map-count">15 countries · Eurostat 1:60M boundaries</span>
              </div>
            </div>

            <aside className="map-aside">
              {selectedMeta && (
                <>
                  <div className="country-card">
                    <div className="country-card-image">
                      {portrait.image && <img src={portrait.image} alt={`${selectedMeta.country} landscape`} loading="lazy" />}
                      <span className="country-card-flag">
                        <img src={`https://flagcdn.com/w40/${selectedMeta.flag}.png`} alt="" loading="lazy" />
                      </span>
                    </div>
                    <div className="country-card-body">
                      <p className="micro">Selected destination</p>
                      <h3>{selectedMeta.city}</h3>
                      <p className="country-name">{selectedMeta.country} · {capitalLabel(selectedMeta)}</p>
                      <p className="country-note">{selectedMeta.note}</p>
                      <dl className="country-facts">
                        <div><dt>Month</dt><dd>{monthName(selection.month)}</dd></div>
                        <div><dt>History</dt><dd>{result ? `${result.observations} observations` : "2016—2025"}</dd></div>
                      </dl>
                    </div>
                  </div>

                  <div className="city-picker">
                    <div className="city-picker-head">
                      <p className="micro">All destinations</p>
                      <span>{CITY_NAMES.length}</span>
                    </div>
                    <div className="city-chips">
                      {CITY_NAMES.map((city) => {
                        const meta = CITY_META[city];
                        const active = city === selection.city;
                        return (
                          <button
                            key={city}
                            type="button"
                            className={`city-chip${active ? " is-active" : ""}`}
                            onClick={() => chooseCity(city)}
                            aria-pressed={active}
                          >
                            <span>{city}</span>
                            <small>{meta.country}</small>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </aside>
          </div>
        </section>

        <section id="plan" className="section plan-section reveal">
          <header className="section-head">
            <p className="micro"><span>02</span>The briefing</p>
            <div className="section-head-row">
              <h2 className="section-title">Pick a month.<br /><em>Read the season.</em></h2>
              <p className="section-sub">
                Three Machine learning models run server-side in FastAPI. Predictions describe a typical month,
                while live Open-Meteo conditions sit beside them for context.
              </p>
            </div>
          </header>

          <div className="planner-grid">
            <form className="planner-card" onSubmit={submit} noValidate>
              <div className="planner-head">
                <h3>Travel planner</h3>
                <p>{loading ? "Consulting the models…" : "Validated before every prediction"}</p>
              </div>
              <div className="field-row">
                <label className="field">
                  <span>Destination</span>
                  <div className="select-wrap">
                    <select
                      value={selection.city}
                      onChange={(event) => setSelection({ ...selection, city: event.target.value })}
                      disabled={loading || !cities.length}
                    >
                      {cities.length
                        ? cities.map((city) => <option key={city} value={city}>{city}</option>)
                        : <option value="">Loading cities…</option>}
                    </select>
                  </div>
                </label>
                <label className="field">
                  <span>Travel month</span>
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
              <button className="btn btn-accent planner-submit" type="submit" disabled={loading}>
                {loading ? "Reading the skies…" : "Reveal conditions"}
              </button>
              {error && <p className="error" role="alert">{error}</p>}
              <p className="form-note">GET history · POST predictions · PUT selection validation</p>
            </form>

            <div className="plan-note-card">
              <p className="micro">How to read it</p>
              <p className="plan-note-lead">A <em>briefing</em>, not a forecast.</p>
              <p>
                Each result is a typical month built from 2016–2025 observations. Live conditions are
                displayed separately and never become model inputs.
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
            <div className="results">
              <div className="result-heading">
                <div>
                  <p className="micro">Your climate briefing</p>
                  <h3>{result.city} <em>in {result.month_name}</em></h3>
                  <p>Based on {result.observations} observations from 2016–2025.</p>
                </div>
                {result.model_status !== "loaded" && (
                  <p className="notice">
                    Demo fallback: copy the three <code>.joblib</code> files into <code>backend/models</code> to
                    run the trained models. {result.setup_message}
                  </p>
                )}
              </div>

              <div className="metric-grid">
                <article className="metric metric-warm">
                  <span className="metric-label">Expected daily high</span>
                  <strong>{result.predicted_max_temperature_c}<small>°C</small></strong>
                  <span className="metric-foot">Regression model</span>
                </article>
                <article className={`metric metric-${labelClass(result.suitability)}`}>
                  <span className="metric-label">Travel suitability</span>
                  <strong>{result.suitability}</strong>
                  <span className="metric-foot">Classification model</span>
                </article>
                <article className="metric metric-plain">
                  <span className="metric-label">Climate character</span>
                  <strong className="metric-text">{result.cluster.name}</strong>
                  <span className="metric-foot">Cluster model</span>
                </article>
                <article className="metric metric-rain">
                  <span className="metric-label">Typical rainfall</span>
                  <strong>{average.precip_total_mm}<small>mm</small></strong>
                  <span className="metric-foot">{average.rainy_days} rainy days</span>
                </article>
              </div>

              <div className="insight-grid">
                <article className="insight-card">
                  <p className="micro">At a glance</p>
                  <h3>What this means for your trip</h3>
                  <p>
                    The historical monthly average is <b>{average.temp_max_avg_c}°C</b> with <b>{average.humidity_mean_pct}% humidity</b>.
                    The Holiday Climate Index is <b>{average.hci_mean}/100</b>, where a higher score means more
                    comfortable sightseeing weather.
                  </p>
                  <div className="hci-meter"><span style={{ width: `${Math.min(average.hci_mean, 100)}%` }} /></div>
                  <div className="hci-labels"><span>0</span><span>Comfort · {average.hci_mean}</span><span>100</span></div>
                </article>

                <article className="live-card" aria-live="polite">
                  <div className="live-head">
                    <p className="micro">Live conditions</p>
                    <span className="live-dot" aria-hidden="true" />
                  </div>
                  {liveWeather ? (
                    <>
                      <h3>{liveWeather.city} right now</h3>
                      <div className="live-grid">
                        <div><strong>{liveWeather.conditions.temperature_2m}<small>°C</small></strong><span>Temperature</span></div>
                        <div><strong>{liveWeather.conditions.apparent_temperature}<small>°C</small></strong><span>Feels like</span></div>
                        <div><strong>{liveWeather.conditions.relative_humidity_2m}<small>%</small></strong><span>Humidity</span></div>
                        <div><strong>{liveWeather.conditions.wind_speed_10m}<small>km/h</small></strong><span>Wind</span></div>
                      </div>
                      <p className="live-source">Open-Meteo · updated {liveWeather.updated_at} · shown separately from the model</p>
                    </>
                  ) : (
                    <p className="live-fallback">{liveWeatherError || "Live weather is loading…"}</p>
                  )}
                </article>
              </div>
            </div>
          )}
        </section>

        <section id="charts" className="section charts-section reveal">
          <header className="section-head">
            <p className="micro"><span>03</span>The charts</p>
            <div className="section-head-row">
              <h2 className="section-title">Ten years,<br /><em>four ways of seeing.</em></h2>
              <p className="section-sub">
                Every chart is drawn with D3 from the same Axios response that powers the briefing.
                Filter the years, hover for exact values and zoom the temperature line.
              </p>
            </div>
          </header>
          {cityHistory.length ? (
            <ClimateCharts cityHistory={cityHistory} city={result?.city} month={result?.month} />
          ) : (
            <p className="charts-empty">Choose a destination to draw the historical charts.</p>
          )}
        </section>

        <section id="method" className="section method-section reveal">
          <header className="section-head">
            <p className="micro"><span>04</span>The method</p>
            <div className="section-head-row">
              <h2 className="section-title">Three models.<br /><em>One point of view.</em></h2>
              <p className="section-sub">
                Assignment 2 preprocessing is reconstructed inside the API, so the browser only ever receives
                predictions and chart-ready JSON.
              </p>
            </div>
          </header>

          <div className="method-grid">
            <article>
              <span className="method-index">A</span>
              <h3>Regression</h3>
              <p>Predicts the expected average daily maximum temperature for the chosen city-month.</p>
              <span className="method-tag">Supervised · regression</span>
            </article>
            <article>
              <span className="method-index">B</span>
              <h3>Classification</h3>
              <p>Labels the month as Ideal, Moderate or Unfavourable using the Assignment 2 travel classes.</p>
              <span className="method-tag">Supervised · classification</span>
            </article>
            <article>
              <span className="method-index">C</span>
              <h3>Clustering</h3>
              <p>Groups destinations by climate character, from mild and changeable to hot, dry and sunny.</p>
              <span className="method-tag">Unsupervised · clustering</span>
            </article>
            <article className="method-data">
              <span className="method-index">D</span>
              <h3>Data</h3>
              <p>Monthly ERA5-Land features for 15 cities, with Eurostat tourism context and live Open-Meteo conditions.</p>
              <span className="method-tag">2016—2025 · 15 cities</span>
            </article>
          </div>

          <p className="method-note">
            Country boundaries: Eurostat GISCO CNTR_RG_60M_2024, filtered to the 15 destination countries and
            rendered from <code>frontend/public/data/filtered_europe_cities_countries_4326.geojson</code>.
            Photography is loaded from the Wikipedia REST API and shown with attribution; no image data is
            bundled with the models.
          </p>
        </section>
      </main>

      <footer className="footer">
        <div className="footer-brand">
          <span className="brand-mark" aria-hidden="true">EC</span>
          <div>
            <p>EuroCast</p>
            <span>European travel weather, composed.</span>
          </div>
        </div>
        <div className="footer-links">
          <a href="#map">Map</a>
          <a href="#plan">Planner</a>
          <a href="#charts">Charts</a>
          <a href="#method">Method</a>
        </div>
        <p className="footer-meta">
          COS30049 Computing Innovation Project · Phyo Khant Kyaw, Bryan, Aydan &amp; Jonathan ·
          Data: Copernicus ERA5-Land, Eurostat, Open-Meteo
        </p>
      </footer>
    </div>
  );
}
