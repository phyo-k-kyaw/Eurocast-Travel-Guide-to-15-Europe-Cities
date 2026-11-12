import React, { useEffect, useRef, useState } from "react";
import AboutPage from "./components/AboutPage";
import HomePage from "./components/HomePage";
import PlannerPage from "./components/PlannerPage";
import Tour from "./components/Tour";
import ExplorePage from "./components/ExplorePage";
import { CITY_NAMES } from "./data/countries";
import { getCities, getEuropeGeoJson } from "./lib/api";
import useCityBriefing from "./lib/useCityBriefing";
import useLiveWeather from "./lib/useLiveWeather";
import { useColourBlindMode } from "./lib/colourMode";
import useCountryImage from "./lib/useCountryImage";
import "./styles.css";



/**
 * Simple hash routing (no extra library): the part after "#/" picks the page.
 *   #/planner -> Planner   #/explore -> Map & charts   #/about -> About   anything else -> Home
 */
const PAGES = ["planner", "explore", "about"];
const routeFromHash = () => {
  const page = window.location.hash.replace(/^#\/?/, "").split("/")[0];
  return PAGES.includes(page) ? page : "home";
};

export default function App() {
  const [cities, setCities] = useState([]);
  const [citiesError, setCitiesError] = useState("");
  const [geoJson, setGeoJson] = useState(null);
  const [mapError, setMapError] = useState("");
  const [scrolled, setScrolled] = useState(false);
  const started = useRef(false);
  const resultsRef = useRef(null);
  const scrollToResults = useRef(false);

  // Two independent selections: the Planner and the Map & charts page never change each other.
  const planner = useCityBriefing();
  const explore = useCityBriefing();

  // Live Open-Meteo conditions for the city in the Planner briefing; polls by itself.
  const live = useLiveWeather(planner.result?.city);
  const [route, setRoute] = useState(routeFromHash);
  const [colourBlind, setColourBlind] = useColourBlindMode(); // accessibility: colour-blind palette
  const [tourOpen, setTourOpen] = useState(false); // optional guided tour, off until requested

  // Switch page when the hash changes, and start each page at the top.
  useEffect(() => {
    const onHash = () => {
      setRoute(routeFromHash());
      // "instant" skips the page-wide smooth scrolling, so a new page always opens at the top.
      requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "instant" }));
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  // Load valid city choices from the same CSV-backed endpoint used by prediction.
  useEffect(() => {
    let active = true;
    getCities()
      .then(({ cities: availableCities }) => {
        if (!active) return;
        setCities(availableCities);
      })
      .catch((err) => {
        if (!active) return;
        // Keep the map and portrait browsable when the API is offline; the error
        // banner still explains that predictions are unavailable.
        setCities(CITY_NAMES);
        setCitiesError(`Could not load cities: ${err.message}`);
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

  // Open both pages with a complete briefing for the first city and the current month.
  useEffect(() => {
    if (started.current || !cities.length) return;
    started.current = true;
    const month = new Date().getMonth() + 1;
    planner.run(cities[0], month);
    explore.run(cities[0], month);
  }, [cities]); // eslint-disable-line react-hooks/exhaustive-deps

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
  }, [planner.result, explore.result, geoJson, route]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Photo for the Map & charts sidebar card.
  const portrait = useCountryImage(explore.selection.city || "Amsterdam");

  /** Planner: validate the form, then run the models for the chosen city and month. */
  function submit(event) {
    event.preventDefault();
    const { city } = planner.selection;
    if (!city) return planner.setError("Please select a city.");
    const month = Number(planner.selection.month);
    if (!Number.isInteger(month) || month < 1 || month > 12) return planner.setError("Please choose a month.");
    scrollToResults.current = true;
    return planner.run(city, month, { validate: true }); // PUT check first, then POST prediction
  }

  // After "Reveal conditions", bring the briefing into view once it has loaded.
  useEffect(() => {
    if (!planner.loading && planner.result && scrollToResults.current) {
      scrollToResults.current = false;
      requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    }
  }, [planner.loading, planner.result]);

  return (
    <div className="site">
      <a className="skip-link" href="#top" onClick={(event) => { event.preventDefault(); document.getElementById("top")?.focus(); }}>Skip to content</a>

      <header className="nav" data-scrolled={scrolled}>
        <div className="nav-inner">
          <a className="brand" href="#/" aria-label="EuroCast Home">
            <span className="brand-mark" aria-hidden="true">EC</span>
            <span className="brand-text">EuroCast</span>
          </a>
          <nav className="nav-links" aria-label="Page sections">
            <a href="#/" className={route === "home" ? "is-active" : ""}>Home</a>
            <a href="#/planner" className={route === "planner" ? "is-active" : ""}>Planner</a>
            <a href="#/explore" className={route === "explore" ? "is-active" : ""}>Map &amp; charts</a>
            <a href="#/about" className={route === "about" ? "is-active" : ""}>About</a>
          </nav>
          <button
            type="button"
            className={`cvd-toggle${colourBlind ? " is-on" : ""}`}
            aria-pressed={colourBlind}
            onClick={() => setColourBlind(on => !on)}
            title="Colour-blind friendly colours"
          >
            <span aria-hidden="true">◐</span>
            <span className="cvd-text">Colour-blind mode{colourBlind ? ": on" : ""}</span>
          </button>
          <a className="btn btn-dark btn-sm nav-cta" href="#/planner">Plan a trip</a>
        </div>
      </header>

      <main id="top" tabIndex={-1}>
        {route === "explore" && (
          <ExplorePage
            geoJson={geoJson}
            mapError={mapError}
            selection={explore.selection}
            portraitImage={portrait.image}
            result={explore.result}
            cityHistory={explore.cityHistory}
            loading={explore.loading}
            error={explore.error}
            onSelectCity={(city) => explore.run(city, explore.selection.month)}
            onMonthChange={(month) => explore.run(explore.selection.city, month)}
          />
        )}
        {route === "planner" && (
          <PlannerPage
            cities={cities}
            selection={planner.selection}
            setSelection={planner.setSelection}
            loading={planner.loading}
            error={citiesError || planner.error}
            submit={submit}
            result={planner.result}
            cityHistory={planner.cityHistory}
            live={live}
            resultsRef={resultsRef}
          />
        )}
        {route === "about" && <AboutPage />}
        {route === "home" && <HomePage onStartTour={() => setTourOpen(true)} />}
      </main>

      <Tour open={tourOpen} onClose={() => setTourOpen(false)} />

      <footer className="footer">
        <div className="footer-brand">
          <span className="brand-mark" aria-hidden="true">EC</span>
          <div>
            <p>EuroCast</p>
            <span>European travel weather, composed.</span>
          </div>
        </div>
        <div className="footer-links">
          <a href="#/">Home</a>
          <a href="#/planner">Planner</a>
          <a href="#/explore">Map &amp; charts</a>
          <a href="#/about">About</a>
          <button type="button" className="text-link" onClick={() => setTourOpen(true)}>Take the tour</button>
        </div>
        <p className="footer-meta">
          COS30049 Computing Innovation Project · Phyo Khant Kyaw, Bryan Mok Heng Yao, Jonathan Too Kim Ghee &amp; Aydan Pan Jien-Yeo ·
          Data: Copernicus ERA5-Land, Eurostat, Open-Meteo
        </p>
      </footer>
    </div>
  );
}
