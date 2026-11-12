/**
 * ClimateCharts — puts the four D3 charts on the page.
 *
 * This file only handles React state and layout:
 *   - the shared "Filter chart years" range (From / To),
 *   - each chart's own "Year" picker,
 *   - which chart to show (`only`, used by the Explore page's insight card).
 * The drawing code for each chart lives in its own file in this folder.
 */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import D3Chart from "./D3Chart";
import { ChartLegend, YearSelect } from "./ChartControls";
import { HCI_BANDS } from "./chartHelpers";
import { usePaletteVersion } from "../../lib/colourMode";
import makeHeatmap from "./TemperatureHeatmap";
import makeRainChart from "./RainfallChart";
import makeHumidityChart from "./HumidityChart";
import makeHciChart from "./HciChart";

/** Chart keys and titles, also used by the Explore page sidebar. */
export const CHARTS = [
  { key: "heatmap", short: "Temperature", title: "Monthly temperature heatmap", hint: "Ten years of monthly temperatures" },
  { key: "rainfall", short: "Rainfall", title: "Monthly rainfall", hint: "Rain per month, by year" },
  { key: "humidity", short: "Humidity", title: "Humidity profile", hint: "Relative humidity through the year" },
  { key: "hci", short: "Comfort", title: "HCI index over time", hint: "How comfortable each month feels" },
];

/** Charts: a shared year-range filter, plus a year picker on each month-based chart. */
export default function ClimateCharts({ cityHistory = [], city, month, only = null, compact = false }) {
  usePaletteVersion(); // re-render legends when colour-blind mode changes
  // `only` shows a single chart, larger (used by the Explore page's focus panel).
  const show = key => !only || only === key;
  // `compact` (chart card over the map) keeps charts readable without covering the map.
  const focusHeight = compact ? 290 : only ? 380 : 290;
  const years = useMemo(() => [...new Set(cityHistory.map(d => d.year))].sort((a, b) => a - b), [cityHistory]);
  const [range, setRange] = useState(null);
  const [rainYear, setRainYear] = useState("all");
  const [humidityYear, setHumidityYear] = useState("all");
  const [hciYear, setHciYear] = useState("all");
  useEffect(() => {
    if (years.length) setRange([years[0], years[years.length - 1]]);
  }, [years]);

  const filteredCity = useMemo(
    () => (range ? cityHistory.filter(d => d.year >= range[0] && d.year <= range[1]) : []),
    [cityHistory, range],
  );

  const heatmap = useCallback(makeHeatmap(month), [month]); // eslint-disable-line react-hooks/exhaustive-deps
  const rainChart = useCallback(makeRainChart(rainYear, month), [rainYear, month]); // eslint-disable-line react-hooks/exhaustive-deps
  const humidityChart = useCallback(makeHumidityChart(humidityYear, month), [humidityYear, month]); // eslint-disable-line react-hooks/exhaustive-deps
  const hciChart = useCallback(makeHciChart(hciYear, month), [hciYear, month]); // eslint-disable-line react-hooks/exhaustive-deps

  // If the shared range no longer contains a chart's chosen year, fall back to "All years".
  useEffect(() => {
    if (!range) return;
    const outside = year => year !== "all" && (year < range[0] || year > range[1]);
    if (outside(rainYear)) setRainYear("all");
    if (outside(humidityYear)) setHumidityYear("all");
    if (outside(hciYear)) setHciYear("all");
  }, [range, rainYear, humidityYear, hciYear]);

  if (!filteredCity.length || !range) return null;
  const rangeYears = years.filter(year => year >= range[0] && year <= range[1]);
  const avgLabel = range[0] === range[1] ? `${range[0]} average` : `${range[0]}–${range[1]} average`;
  const heatmapHeight = rangeYears.length * (compact ? 24 : only ? 36 : 30) + 116;
  const selectedMonthItem = month ? [{ label: "Selected month", kind: "line", className: "legend-line--marker" }] : [];

  return <div className="charts-wrap">
    <div className="chart-controls">
      <span className="micro">Filter chart years</span>
      <label>From <select value={range[0]} onChange={e => setRange([Number(e.target.value), Math.max(Number(e.target.value), range[1])])}>{years.map(year => <option key={year}>{year}</option>)}</select></label>
      <label>To <select value={range[1]} onChange={e => setRange([Math.min(range[0], Number(e.target.value)), Number(e.target.value)])}>{years.map(year => <option key={year}>{year}</option>)}</select></label>
      <button type="button" className="chart-reset" onClick={() => setRange([years[0], years[years.length - 1]])}>Reset</button>
    </div>
    <div className="chart-grid">
      {show("heatmap") && <D3Chart
        fill={compact}
        wide
        title={`Monthly temperature heatmap${city ? ` · ${city}` : ""}`}
        description="Each cell is one month's average temperature. Hover for details; click a cell to pin it. The outlined column is your selected month."
        data={filteredCity}
        draw={heatmap}
        height={heatmapHeight}
      />}
      {show("rainfall") && <D3Chart
        fill={compact}
        wide={Boolean(only)}
        title={`Monthly rainfall${city ? ` · ${city}` : ""}`}
        description="Total rainfall per month. Pick a year to compare it with the average; hover or click bars for details."
        data={filteredCity}
        draw={rainChart}
        height={focusHeight}
        controls={<YearSelect value={rainYear} onChange={setRainYear} years={rangeYears} />}
        legend={<ChartLegend label="Rainfall chart legend" items={rainYear === "all" ? [
          { label: avgLabel, kind: "swatch", className: "legend-swatch--rain" },
          { label: "Driest – wettest year", kind: "line", className: "legend-line--whisker" },
          ...(month ? [{ label: "Selected month", kind: "swatch", className: "legend-swatch--selected" }] : []),
        ] : [
          { label: String(rainYear), kind: "swatch", className: "legend-swatch--rain" },
          ...(month ? [{ label: "Selected month", kind: "swatch", className: "legend-swatch--selected" }] : []),
        ]} />}
      />}
      {show("humidity") && <D3Chart
        fill={compact}
        wide={Boolean(only)}
        title={`Humidity profile${city ? ` · ${city}` : ""}`}
        description="Average relative humidity per month. Pick a year to compare it with the average; hover or click points for details."
        data={filteredCity}
        draw={humidityChart}
        height={focusHeight}
        controls={<YearSelect value={humidityYear} onChange={setHumidityYear} years={rangeYears} />}
        legend={<ChartLegend label="Humidity chart legend" items={humidityYear === "all" ? [
          { label: avgLabel, kind: "line", className: "legend-line--humidity" },
          { label: "Individual years", kind: "line", className: "legend-line--humidity-faint" },
          ...selectedMonthItem,
        ] : [
          { label: String(humidityYear), kind: "line", className: "legend-line--humidity" },
          { label: avgLabel, kind: "line", className: "legend-line--avg" },
          ...selectedMonthItem,
        ]} />}
      />}
      {show("hci") && <D3Chart
        fill={compact}
        wide
        title={`HCI index over time${city ? ` · ${city}` : ""}`}
        description="Holiday Climate Index (higher = more comfortable sightseeing weather) for each month. Pick a year to compare it with the average; hover or click points for details."
        data={filteredCity}
        draw={hciChart}
        height={compact ? 290 : only ? 380 : 300}
        controls={<YearSelect value={hciYear} onChange={setHciYear} years={rangeYears} />}
        legend={<ChartLegend label="HCI chart legend" items={[
          ...(hciYear === "all" ? [
            { label: avgLabel, kind: "line", className: "legend-line--avg-solid" },
            { label: "Individual years", kind: "line", className: "legend-line--faint" },
          ] : [
            { label: String(hciYear), kind: "line", className: "legend-line--year" },
            { label: avgLabel, kind: "line", className: "legend-line--avg" },
          ]),
          ...HCI_BANDS.map(band => ({ label: band.label, kind: "swatch", colour: band.fill })),
          ...selectedMonthItem,
        ]} />}
      />}
    </div>
  </div>;
}
