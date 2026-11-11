/**
 * Home page (#/).
 *
 * 1. Hero: headline plus a destination photo that rotates through all 15 cities.
 * 2. User guide: what EuroCast does and how to use it in four steps,
 *    with an optional guided tour.
 */
import React, { useEffect, useState } from "react";
import CountryPortrait from "./CountryPortrait";
import { CITY_NAMES, cityImage } from "../data/countries";
import useCountryImage from "../lib/useCountryImage";

/** How long each city photo stays on screen. */
const ROTATE_MS = 5000;

/** The four steps of the user guide, each linking to the page it describes. */
const GUIDE = [
  {
    step: "01",
    title: "Plan a trip",
    text: "Open the Planner, choose a city and the month you want to travel, then press Reveal conditions.",
    detail: "You get the expected temperature range, how suitable the month is for travel, its climate character, typical rainfall, the best months to visit and what to pack.",
    href: "#/planner",
    link: "Open the planner",
  },
  {
    step: "02",
    title: "Check today’s weather",
    text: "Under your briefing, the Live conditions panel shows the weather in that city right now.",
    detail: "It updates by itself every few minutes, and compares today with a typical day for the month.",
    href: "#/planner",
    link: "See live conditions",
  },
  {
    step: "03",
    title: "Explore the map",
    text: "On Map & charts, type a city or country, or click one on the map. The map zooms in on your choice.",
    detail: "Drag to move, scroll or use + / − to zoom, and Reset to see all of Europe again.",
    href: "#/explore",
    link: "Open the map",
  },
  {
    step: "04",
    title: "Open the insights",
    text: "In the corner of the map, pick one of four charts: temperature, rainfall, humidity or comfort.",
    detail: "Hover or click any point for exact values, and use the year filters to compare years.",
    href: "#/explore",
    link: "Try the charts",
  },
];

/** Cycle through the cities; pauses while the user hovers, focuses or presses Pause. */
function useRotatingCity() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const reduceMotion = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    if (paused || hovered || reduceMotion) return undefined;
    const timer = setInterval(() => setIndex(i => (i + 1) % CITY_NAMES.length), ROTATE_MS);
    return () => clearInterval(timer);
  }, [paused, hovered, reduceMotion]);

  // Preload the next photo so the change is instant.
  useEffect(() => {
    const next = new Image();
    next.src = cityImage(CITY_NAMES[(index + 1) % CITY_NAMES.length]);
  }, [index]);

  return { index, setIndex, paused: paused || reduceMotion, setPaused, setHovered };
}

export default function HomePage({ onStartTour }) {
  const rotation = useRotatingCity();
  const city = CITY_NAMES[rotation.index];
  const portrait = useCountryImage(city);

  return (
    <>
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
              <a className="btn btn-accent" href="#/explore">Explore the map <span aria-hidden="true">↘</span></a>
              <a className="btn btn-ghost" href="#/planner">Build a briefing</a>
            </div>
            <p className="hero-tour">
              New here? <button type="button" className="text-link" onClick={onStartTour}>Take a 1-minute tour</button>
            </p>
            <dl className="hero-stats">
              <div><dt>15</dt><dd>European<br />cities</dd></div>
              <div><dt>10</dt><dd>years of<br />ERA5-Land</dd></div>
              <div><dt>03</dt><dd>trained<br />models</dd></div>
              <div><dt>04</dt><dd>interactive<br />D3 charts</dd></div>
            </dl>
          </div>

          <div
            className="hero-visual"
            onMouseEnter={() => rotation.setHovered(true)}
            onMouseLeave={() => rotation.setHovered(false)}
            onFocus={() => rotation.setHovered(true)}
            onBlur={() => rotation.setHovered(false)}
          >
            {/* `key` restarts the fade-in animation every time the city changes. */}
            <div className="portrait-fade" key={city}>
              <CountryPortrait
                meta={portrait.meta}
                image={portrait.image}
                caption={portrait.caption}
                loading={portrait.loading}
                failed={portrait.failed}
              />
            </div>
            <div className="rotator" aria-label="Destination photos">
              <button
                type="button"
                className="rotator-toggle"
                onClick={() => rotation.setPaused(p => !p)}
                aria-label={rotation.paused ? "Play the photo slideshow" : "Pause the photo slideshow"}
              >
                {rotation.paused ? "▶" : "❚❚"}
              </button>
              <div className="rotator-dots">
                {CITY_NAMES.map((name, i) => (
                  <button
                    key={name}
                    type="button"
                    className={i === rotation.index ? "is-active" : ""}
                    aria-label={`Show ${name}`}
                    aria-current={i === rotation.index}
                    onClick={() => rotation.setIndex(i)}
                  />
                ))}
              </div>
              <span className="rotator-count">{rotation.index + 1} / {CITY_NAMES.length}</span>
            </div>
          </div>
        </div>
      </section>

      <section className="section guide-section" aria-labelledby="guide-title">
        <header className="section-head">
          <p className="micro"><span>Guide</span>How to use EuroCast</p>
          <div className="section-head-row">
            <h2 id="guide-title" className="section-title">Find your month<br /><em>in four steps.</em></h2>
            <div className="section-sub">
              <p>
                EuroCast helps you choose <b>when</b> to visit 15 European cities. It turns ten years of measured
                weather into a simple briefing, and adds today’s live conditions.
              </p>
              <button type="button" className="btn btn-dark btn-sm" onClick={onStartTour}>Take the guided tour</button>
            </div>
          </div>
        </header>

        <ol className="guide-grid">
          {GUIDE.map(item => (
            <li key={item.step} className="guide-card">
              <span className="guide-step">{item.step}</span>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
              <p className="guide-detail">{item.detail}</p>
              <a className="guide-link" href={item.href}>{item.link} <span aria-hidden="true">→</span></a>
            </li>
          ))}
        </ol>

        <p className="guide-note">
          <b>Good to know:</b> predictions describe a <i>typical</i> month based on 2016–2025 data — they are not a
          forecast for specific dates. Live conditions are shown separately for today.
        </p>
      </section>
    </>
  );
}
