/**
 * Optional guided tour.
 *
 * It only starts when the user asks for it (the "Take the tour" buttons). Each step
 * opens the right page, highlights one part of the screen and explains it in a small card.
 * The page underneath stays usable, and the tour can be closed at any time with
 * "Skip tour", the × button or the Esc key. Arrow keys also move between steps.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";

/** Each step: which page to show, which element to highlight, and what to say. */
const STEPS = [
  { page: "", selector: ".nav-links", title: "Four pages", text: "Use this menu to move between Home, Planner, Map & charts and About." },
  { page: "planner", selector: ".planner-card", title: "Plan a trip", text: "Choose a destination and the month you want to travel." },
  { page: "planner", selector: ".planner-submit", title: "Reveal conditions", text: "Runs our three machine-learning models and takes you to your briefing." },
  { page: "planner", selector: ".metric-grid", title: "Your briefing", text: "Expected temperatures, suitability to travel, climate character and rainfall for a typical month." },
  { page: "planner", selector: ".live-panel", title: "Live conditions", text: "Today's weather from Open-Meteo. It updates by itself — no need to refresh the page." },
  { page: "explore", selector: ".dest-search", title: "Find a destination", text: "Type a city or country, or pick one from the list. The map zooms in on your choice." },
  { page: "explore", selector: ".explore-map", title: "The map", text: "Drag to move, scroll or use + / − to zoom, and click a country to select it." },
  { page: "explore", selector: ".insight-dock", title: "Insights", text: "Open any of the four charts here. Hover or click points for exact values." },
  { page: "about", selector: ".about-models", title: "How it works", text: "Learn about the data, the models and the team. That's the tour — enjoy planning!" },
];

const PADDING = 8;      // space between the element and the highlight ring
const CARD_WIDTH = 320; // tour card width on larger screens

/** Wait (up to ~3 s) for an element to appear after a page change. */
function waitFor(selector, timeout = 3000) {
  return new Promise(resolve => {
    const start = performance.now();
    const look = () => {
      const element = document.querySelector(selector);
      if (element) return resolve(element);
      if (performance.now() - start > timeout) return resolve(null);
      return requestAnimationFrame(look);
    };
    look();
  });
}

export default function Tour({ open, onClose }) {
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState(null);   // highlighted area, in viewport pixels
  const targetRef = useRef(null);
  const nextButton = useRef(null);
  const step = STEPS[index];

  /** Measure the highlighted element (clipped to the visible screen). */
  const measure = useCallback(() => {
    const element = targetRef.current;
    if (!element) return setRect(null);
    const box = element.getBoundingClientRect();
    const top = Math.max(box.top - PADDING, 8);
    const bottom = Math.min(box.bottom + PADDING, window.innerHeight - 8);
    return setRect({ top, left: box.left - PADDING, width: box.width + PADDING * 2, height: Math.max(bottom - top, 40) });
  }, []);

  // Start from the first step every time the tour opens.
  useEffect(() => { if (open) setIndex(0); }, [open]);

  // For each step: go to its page, find the element, scroll it into view, then highlight it.
  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    setRect(null);
    const wanted = `#/${step.page}`;
    if (window.location.hash !== wanted && !(step.page === "" && ["", "#", "#/"].includes(window.location.hash))) {
      window.location.hash = wanted;
    }
    waitFor(step.selector).then(element => {
      if (cancelled) return;
      targetRef.current = element;
      if (!element) return;
      // Short delay so the page switch (which jumps to the top) has finished first.
      setTimeout(() => {
        if (cancelled) return;
        element.scrollIntoView({ block: "center", behavior: "smooth" });
        setTimeout(() => { if (!cancelled) measure(); }, 500);
      }, 150);
    });
    return () => { cancelled = true; };
  }, [open, index, step, measure]);

  // Keep the highlight in place while the user scrolls or resizes the window.
  useEffect(() => {
    if (!open) return undefined;
    let frame = 0;
    const update = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure); };
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [open, measure]);

  const next = useCallback(() => (index < STEPS.length - 1 ? setIndex(i => i + 1) : onClose()), [index, onClose]);
  const back = useCallback(() => setIndex(i => Math.max(0, i - 1)), []);

  // Keyboard: Esc skips the tour, arrow keys move between steps.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = event => {
      if (event.key === "Escape") onClose();
      else if (event.key === "ArrowRight") next();
      else if (event.key === "ArrowLeft") back();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, next, back, onClose]);

  // Move keyboard focus to "Next" on each step (without trapping focus).
  useEffect(() => { if (open) nextButton.current?.focus({ preventScroll: true }); }, [open, index]);

  if (!open) return null;

  // Place the card below the highlight if there is room, otherwise above it.
  const narrow = window.innerWidth <= 640;
  let cardStyle;
  if (!narrow && rect) {
    const below = rect.top + rect.height + 14;
    const fitsBelow = below + 220 < window.innerHeight;
    const left = Math.min(Math.max(rect.left, 12), window.innerWidth - CARD_WIDTH - 12);
    cardStyle = fitsBelow ? { top: below, left } : { top: Math.max(rect.top - 14 - 220, 12), left };
  }

  return (
    <div className="tour" role="dialog" aria-modal="false" aria-labelledby="tour-title">
      {/* Highlight ring; its huge shadow gently dims the rest of the page. Clicks pass through. */}
      {rect && <div className="tour-spotlight" style={rect} aria-hidden="true" />}

      <div className={`tour-card${narrow ? " is-sheet" : ""}${!rect && !narrow ? " is-centred" : ""}`} style={cardStyle}>
        <div className="tour-card-top">
          <p className="tour-progress">Step {index + 1} of {STEPS.length}</p>
          <button type="button" className="tour-close" onClick={onClose} aria-label="Close the tour">×</button>
        </div>
        <h3 id="tour-title">{step.title}</h3>
        <p className="tour-text" aria-live="polite">{step.text}</p>
        <div className="tour-dots" aria-hidden="true">
          {STEPS.map((s, i) => <span key={s.title} className={i === index ? "is-active" : ""} />)}
        </div>
        <div className="tour-actions">
          <button type="button" className="tour-skip" onClick={onClose}>Skip tour</button>
          <span className="tour-spacer" />
          <button type="button" className="tour-back" onClick={back} disabled={index === 0}>Back</button>
          <button type="button" className="tour-next" onClick={next} ref={nextButton}>
            {index === STEPS.length - 1 ? "Finish" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}
