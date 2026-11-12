/**
 * Small React pieces shared by the charts: the "Year" picker and the legend
 * shown under a chart.
 */
import React from "react";

/** Year picker used by the three month-based charts. */
export function YearSelect({ value, onChange, years }) {
  return (
    <label className="chart-inline-filter">Year
      <select value={value} onChange={e => onChange(e.target.value === "all" ? "all" : Number(e.target.value))}>
        <option value="all">All years</option>
        {years.map(year => <option key={year} value={year}>{year}</option>)}
      </select>
    </label>
  );
}

/** HTML legend under a chart. Each item: { label, kind: "line" | "swatch", className?, colour? }. */
export function ChartLegend({ items, label }) {
  return (
    <ul className="chart-legend" aria-label={label}>
      {items.map(item => (
        <li key={item.label}>
          {item.kind === "swatch"
            ? <span className={`legend-swatch ${item.className ?? ""}`} style={item.colour ? { background: item.colour } : undefined} />
            : <span className={`legend-line ${item.className ?? ""}`} />}
          {item.label}
        </li>
      ))}
    </ul>
  );
}
