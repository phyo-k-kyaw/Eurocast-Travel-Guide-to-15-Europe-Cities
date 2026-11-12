/**
 * Colour-blind mode: one switch that changes the colours of the whole site.
 *
 * - CSS: sets <html data-cvd="on">, which styles.css uses to swap legend, live-panel
 *   and other colours.
 * - Charts: swaps the shared D3 palette (chartHelpers.js) and tells every chart to redraw.
 * - The choice is remembered in this browser (localStorage), so it stays on next visit.
 */
import { useEffect, useState } from "react";
import { setChartColourMode } from "../components/charts/chartHelpers";

const KEY = "eurocast-colour-blind";
export const PALETTE_EVENT = "eurocast:palette";

/** The saved choice; storage can be blocked (private mode), so fall back to "off". */
function saved() {
  try { return localStorage.getItem(KEY) === "on"; } catch { return false; }
}

/** Apply the mode to the page and the charts, then ask charts to redraw. */
function applyColourMode(on) {
  document.documentElement.dataset.cvd = on ? "on" : "off";
  setChartColourMode(on);
  window.dispatchEvent(new Event(PALETTE_EVENT));
}

applyColourMode(saved()); // apply before the first chart is drawn

/** [on, setOn] for the toggle button in the navigation bar. */
export function useColourBlindMode() {
  const [on, setOn] = useState(saved);
  useEffect(() => {
    applyColourMode(on);
    try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* not saved; still works now */ }
  }, [on]);
  return [on, setOn];
}

/** A number that changes whenever the palette changes, so a component can redraw. */
export function usePaletteVersion() {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const bump = () => setVersion(v => v + 1);
    window.addEventListener(PALETTE_EVENT, bump);
    return () => window.removeEventListener(PALETTE_EVENT, bump);
  }, []);
  return version;
}
