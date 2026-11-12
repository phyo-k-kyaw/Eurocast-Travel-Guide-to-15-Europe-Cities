/**
 * Shared settings and helpers for every D3 chart.
 *
 * Keeping these in one place means each chart file only contains what is unique
 * to that chart (its scales and marks), and every chart looks and behaves the same:
 * same colours, same axes, same hover/click tooltips.
 */
import * as d3 from "d3";

/* ---------- Settings: colours, month names and comfort thresholds ---------- */

export const palette = {
  rainfall: "#9db8f0",
  hci: "#003399",
  hciAverage: "#6b7a99",
  humidity: "#2a8c9e",
  average: "#6b7a99",
  selected: "#003399",
};
export const duration = 750;
export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const MONTH_NAMES = ["January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"];

/* Heatmap colours: blue (cold) -> yellow -> red (hot), the familiar weather-map scheme.
   A fixed -5 to 30 °C range (covers all 15 cities) keeps colours comparable between cities. */
export const TEMP_DOMAIN = [-5, 30];
export const tempColour = d3.scaleSequential(t => d3.interpolateRdYlBu(1 - t)).domain(TEMP_DOMAIN).clamp(true);

/* HCI bands use the Assignment 2 thresholds (HCI_POOR = 60, HCI_GOOD = 80). */
export const HCI_BANDS = [
  { from: 80, to: 100, label: "Very good (80+)", fill: "#e3f1e4" },
  { from: 60, to: 80, label: "Acceptable (60–79)", fill: "#f8efd9" },
  { from: 0, to: 60, label: "Poor (below 60)", fill: "#f7dede" },
];
/* ---------- Colour-blind mode ----------
   The objects above are changed IN PLACE, so every chart picks up the new colours on its
   next redraw without any other code changing. Colour-blind colours come from the
   Okabe–Ito palette (Okabe and Ito, 2008), which stays distinguishable with the common
   types of colour blindness; the heatmap switches to "cividis", a colour scale designed
   for the same purpose. */
const STANDARD = { palette: { ...palette }, bands: HCI_BANDS.map(band => band.fill) };
const COLOUR_BLIND = {
  palette: { rainfall: "#56B4E9", hci: "#0072B2", hciAverage: "#555555", humidity: "#009E73", average: "#555555", selected: "#D55E00" },
  bands: ["#cfe6f6", "#fbf1b5", "#f8d3b8"],   // very good = light blue, acceptable = light yellow, poor = light orange
};
const standardTemp = t => d3.interpolateRdYlBu(1 - t);

/** True while colour-blind mode is on (read by charts that add extra non-colour cues). */
export let colourBlindMode = false;

/** Switch every chart's colours between the standard and the colour-blind palette. */
export function setChartColourMode(on) {
  const set = on ? COLOUR_BLIND : STANDARD;
  Object.assign(palette, set.palette);
  HCI_BANDS.forEach((band, i) => { band.fill = set.bands.at(i); });
  tempColour.interpolator(on ? d3.interpolateCividis : standardTemp);
  colourBlindMode = on;
}

export const comfortLabel = hci => (hci >= 80 ? "Very good" : hci >= 60 ? "Acceptable" : "Poor");
export const signed = value => `${value > 0 ? "+" : ""}${value.toFixed(1)}`;

/* ---------- Tooltips: hover to show, click to pin ---------- */

/** Create a reusable tooltip within the chart container. */
export function addTooltip(svg) {
  return d3.select(svg.node().parentNode).append("div").attr("class", "tooltip").style("opacity", 0);
}

/** Position the tooltip beside the pointer, flipping left near the right edge. */
export function moveTooltip(tooltip, event, svg) {
  const parent = svg.node().parentNode;
  const [x, y] = d3.pointer(event, parent);
  const tipWidth = tooltip.node().offsetWidth || 160;
  const left = x + 14 + tipWidth > parent.clientWidth ? x - tipWidth - 14 : x + 14;
  tooltip.style("left", `${Math.max(left, 0)}px`).style("top", `${Math.max(y - 40, 4)}px`);
}

/**
 * Hover shows a tooltip; click pins it (and outlines the mark) so values can be read
 * without holding the mouse still. Clicking the same mark or empty chart space unpins.
 */
export function attachTooltip(svg, marks, html) {
  const tooltip = addTooltip(svg);
  let pinned = null;
  const show = (event, d) => {
    tooltip.html(html(d)).style("opacity", 1);
    moveTooltip(tooltip, event, svg);
  };
  const unpin = () => {
    pinned = null;
    marks.classed("is-pinned", false);
    tooltip.classed("is-pinned", false).style("opacity", 0);
  };
  marks.style("cursor", "pointer")
    .on("mouseenter", (event, d) => { if (!pinned) show(event, d); })
    .on("mousemove", event => { if (!pinned) moveTooltip(tooltip, event, svg); })
    .on("mouseleave", () => { if (!pinned) tooltip.style("opacity", 0); })
    .on("click", (event, d) => {
      event.stopPropagation();
      if (pinned === d) return unpin();
      marks.classed("is-pinned", false);
      pinned = d;
      d3.select(event.currentTarget).classed("is-pinned", true).raise();
      tooltip.classed("is-pinned", true);
      show(event, d);
      return undefined;
    });
  svg.on("click", unpin);
}

/* ---------- Axes and small data helpers ---------- */

/** Standard x and y axes. */
export function addAxes(svg, x, y, margin, height, xFormat, yFormat) {
  svg.append("g").attr("class", "x-axis").attr("transform", `translate(0,${height - margin.bottom})`)
    .call(d3.axisBottom(x).tickFormat(xFormat).tickSizeOuter(0));
  svg.append("g").attr("class", "y-axis").attr("transform", `translate(${margin.left},0)`)
    .call(d3.axisLeft(y).ticks(5).tickFormat(yFormat));
}

/** Per-month average, min and max of one field across the years in `data`. */
export function monthlyStats(data, field) {
  return d3.range(1, 13).map(month => {
    const rows = data.filter(d => d.month === month);
    return {
      month,
      avg: d3.mean(rows, d => d[field]),
      min: d3.min(rows, d => d[field]),
      max: d3.max(rows, d => d[field]),
    };
  });
}

/** Label such as "2016–2025 average" built from the years currently shown. */
export function averageLabel(data) {
  const [first, last] = d3.extent(data, d => d.year);
  return first === last ? `${first} average` : `${first}–${last} average`;
}

/** Draw a line that animates in from left to right. */
export function animateLine(path) {
  const length = path.node().getTotalLength();
  path.attr("stroke-dasharray", length).attr("stroke-dashoffset", length)
    .transition().duration(duration).attr("stroke-dashoffset", 0)
    .on("end", () => path.attr("stroke-dasharray", null));
}

/** Month x-axis, value y-axis and both axis titles, shared by the three month charts. */
export function addMonthAxes(svg, x, y, margin, width, height, yTitle, yFormat) {
  addAxes(svg, x, y, margin, height, m => MONTHS[m - 1], yFormat);
  svg.append("text").attr("class", "axis-title").attr("x", (margin.left + width - margin.right) / 2)
    .attr("y", height - 6).attr("text-anchor", "middle").text("Month");
  svg.append("text").attr("class", "axis-title").attr("transform", "rotate(-90)")
    .attr("x", -(margin.top + height - margin.bottom) / 2).attr("y", 13).attr("text-anchor", "middle").text(yTitle);
}
