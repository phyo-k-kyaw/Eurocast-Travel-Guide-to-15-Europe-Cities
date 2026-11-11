/**
 * Export helpers: download the climate briefing as CSV, and any D3 chart as SVG or PNG.
 * Everything happens in the browser — no extra library and no server round trip.
 */

/** Save a Blob as a file. */
function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Make a safe file name, e.g. "Monthly rainfall · Rome" -> "monthly-rainfall-rome". */
export function fileSlug(text) {
  return String(text).toLowerCase().normalize("NFKD").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "");
}

/* ------------------------------------------------------------------ briefing (CSV) */

/** Quote a CSV cell when needed (commas, quotes, line breaks). */
const csvCell = value => {
  const text = value == null ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** Download rows of [section, item, value, unit] as a CSV file (with a BOM so Excel reads ° and –). */
export function downloadCsv(rows, filename) {
  const lines = [["Section", "Item", "Value", "Unit"], ...rows].map(row => row.map(csvCell).join(","));
  saveBlob(new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" }), filename);
}

/**
 * Turn a Planner briefing into CSV rows: model predictions, the 2016–2025 averages,
 * best months, and (if loaded) the live conditions at the time of download.
 */
export function briefingRows({ result, ranking, trend, live }) {
  const avg = result.historical_average;
  const rows = [
    ["Selection", "City", result.city, ""],
    ["Selection", "Month", result.month_name, ""],
    ["Selection", "Years of data", result.observations, "years (2016–2025)"],
    ["Prediction", "Expected daily high (regression model)", result.predicted_max_temperature_c, "°C"],
    ["Prediction", "Typical daily low (2016–2025 average)", avg.temp_min_avg_c, "°C"],
    ["Prediction", "Travel suitability (classification model)", result.suitability, ""],
    ["Prediction", "Climate character (clustering model)", result.cluster?.name, ""],
    ["Typical month", "Holiday Climate Index (HCI)", avg.hci_mean, "0–100"],
    ["Typical month", "Rainfall", avg.precip_total_mm, "mm"],
    ["Typical month", "Rainy days", avg.rainy_days, "days"],
    ["Typical month", "Humidity", avg.humidity_mean_pct, "%"],
    ["Typical month", "Average wind", avg.wind_mean_ms != null ? (avg.wind_mean_ms * 3.6).toFixed(1) : "", "km/h"],
  ];
  ranking?.best.forEach((m, i) => rows.push(["Best months", `#${i + 1}`, m.name, `HCI ${Math.round(m.hci)}`]));
  if (ranking) rows.push(["Best months", `${result.month_name} rank`, ranking.rank, "of 12"]);
  if (trend) rows.push(["Trend", "Warming 2016–2025", trend.perDecade.toFixed(2), "°C per decade"]);
  if (live) {
    const c = live.conditions;
    rows.push(
      ["Live (Open-Meteo)", "Reading time (local)", live.updated_at, live.timezone ?? ""],
      ["Live (Open-Meteo)", "Conditions", c.description, ""],
      ["Live (Open-Meteo)", "Temperature", c.temperature_2m, "°C"],
      ["Live (Open-Meteo)", "Feels like", c.apparent_temperature, "°C"],
      ["Live (Open-Meteo)", "Humidity", c.relative_humidity_2m, "%"],
      ["Live (Open-Meteo)", "Wind", c.wind_speed_10m, "km/h"],
    );
  }
  rows.push(["Note", "Predictions describe a typical month from 2016–2025 data, not a forecast for specific dates.", "", ""]);
  rows.push(["Note", "Downloaded", new Date().toLocaleString(), ""]);
  return rows;
}

/* ------------------------------------------------------------------ charts (SVG / PNG) */

// Style properties copied from the page into the exported file, so the chart looks the
// same outside the website (the page's CSS is not included in a downloaded SVG).
const STYLE_PROPS = [
  "fill", "fill-opacity", "stroke", "stroke-width", "stroke-dasharray", "stroke-opacity",
  "opacity", "font-family", "font-size", "font-weight", "letter-spacing", "text-transform",
];

/** Copy the computed style of every element in `source` onto the matching element in `copy`. */
function inlineStyles(source, copy) {
  const from = [source, ...source.querySelectorAll("*")];
  const to = [copy, ...copy.querySelectorAll("*")];
  from.forEach((element, i) => {
    const computed = getComputedStyle(element);
    to[i].setAttribute("style", STYLE_PROPS.map(p => `${p}:${computed.getPropertyValue(p)}`).join(";"));
  });
}

/** Read the HTML legend under a chart: [{ label, colour, dashed, swatch }]. */
function readLegend(card) {
  return [...card.querySelectorAll(".chart-legend li")].map(item => {
    const mark = item.querySelector("span");
    const style = mark ? getComputedStyle(mark) : null;
    const swatch = mark?.classList.contains("legend-swatch");
    return {
      label: item.textContent.trim(),
      swatch,
      colour: swatch ? style.backgroundColor : (style?.borderTopColor || style?.borderLeftColor),
      dashed: style?.borderTopStyle === "dashed",
    };
  });
}

/**
 * Build a standalone SVG of a chart card: a title, the chart itself, and its legend,
 * on a white background. Returns { text, width, height }.
 */
export function chartToSvg(card, title) {
  const svg = card.querySelector(".chart svg");
  const [, , width, chartHeight] = svg.getAttribute("viewBox").split(" ").map(Number);
  const legend = readLegend(card);
  const titleSpace = 44;
  const legendRows = Math.ceil(legend.length / 3);
  const height = titleSpace + chartHeight + (legendRows ? legendRows * 22 + 16 : 12);
  const ns = "http://www.w3.org/2000/svg";

  const out = document.createElementNS(ns, "svg");
  out.setAttribute("xmlns", ns);
  out.setAttribute("width", width);
  out.setAttribute("height", height);
  out.setAttribute("viewBox", `0 0 ${width} ${height}`);

  const background = document.createElementNS(ns, "rect");
  Object.entries({ width, height, fill: "#ffffff" }).forEach(([k, v]) => background.setAttribute(k, v));
  out.appendChild(background);

  const heading = document.createElementNS(ns, "text");
  Object.entries({ x: 12, y: 28, fill: "#0d1b3e", "font-family": "League Spartan, Arial, sans-serif", "font-size": 18, "font-weight": 600 })
    .forEach(([k, v]) => heading.setAttribute(k, v));
  heading.textContent = title;
  out.appendChild(heading);

  // The chart, with the page's styles copied in. Tooltips are HTML, so they are not exported.
  const copy = svg.cloneNode(true);
  inlineStyles(svg, copy);
  const group = document.createElementNS(ns, "g");
  group.setAttribute("transform", `translate(0, ${titleSpace})`);
  [...copy.childNodes].forEach(node => group.appendChild(node));
  out.appendChild(group);

  // The legend, redrawn in SVG (three items per row).
  legend.forEach((item, i) => {
    const x = 12 + (i % 3) * Math.max(width / 3, 160);
    const y = titleSpace + chartHeight + 16 + Math.floor(i / 3) * 22;
    const mark = document.createElementNS(ns, item.swatch ? "rect" : "line");
    const attrs = item.swatch
      ? { x, y: y - 9, width: 14, height: 10, rx: 2, fill: item.colour }
      : { x1: x, x2: x + 18, y1: y - 4, y2: y - 4, stroke: item.colour, "stroke-width": 2.5, "stroke-dasharray": item.dashed ? "4 3" : "none" };
    Object.entries(attrs).forEach(([k, v]) => mark.setAttribute(k, v));
    const label = document.createElementNS(ns, "text");
    Object.entries({ x: x + 24, y, fill: "#33415f", "font-family": "League Spartan, Arial, sans-serif", "font-size": 12 })
      .forEach(([k, v]) => label.setAttribute(k, v));
    label.textContent = item.label;
    out.append(mark, label);
  });

  return { text: new XMLSerializer().serializeToString(out), width, height };
}

/** Download a chart card as an SVG file. */
export function downloadChartSvg(card, title) {
  const { text } = chartToSvg(card, title);
  saveBlob(new Blob([text], { type: "image/svg+xml;charset=utf-8" }), `${fileSlug(title)}.svg`);
}

/** Download a chart card as a PNG image (drawn at 2× for sharpness). */
export function downloadChartPng(card, title) {
  return new Promise((resolve, reject) => {
    const { text, width, height } = chartToSvg(card, title);
    const image = new Image();
    image.onload = () => {
      const scale = 2;
      const canvas = document.createElement("canvas");
      canvas.width = width * scale;
      canvas.height = height * scale;
      const context = canvas.getContext("2d");
      context.scale(scale, scale);
      context.drawImage(image, 0, 0);
      canvas.toBlob(blob => {
        if (!blob) return reject(new Error("The image could not be created."));
        saveBlob(blob, `${fileSlug(title)}.png`);
        return resolve();
      }, "image/png");
    };
    image.onerror = () => reject(new Error("The image could not be created."));
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(text)}`;
  });
}
