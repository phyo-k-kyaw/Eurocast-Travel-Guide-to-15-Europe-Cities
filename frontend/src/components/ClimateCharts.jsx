import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as d3 from "d3";

const palette = {
  rainfall: "#e4a4bd",
  hci: "#b96b8a",
  hciAverage: "#8f7d74",
  humidity: "#4f86a0",
  average: "#8f7d74",
  selected: "#b96b8a",
};
const duration = 750;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"];

/* Heatmap colours: blue (cold) -> yellow -> red (hot), the familiar weather-map scheme.
   A fixed -5 to 30 °C range (covers all 15 cities) keeps colours comparable between cities. */
const TEMP_DOMAIN = [-5, 30];
const tempColour = d3.scaleSequential(t => d3.interpolateRdYlBu(1 - t)).domain(TEMP_DOMAIN).clamp(true);

/* HCI bands use the Assignment 2 thresholds (HCI_POOR = 60, HCI_GOOD = 80). */
const HCI_BANDS = [
  { from: 80, to: 100, label: "Very good (80+)", fill: "#e3f1e4" },
  { from: 60, to: 80, label: "Acceptable (60–79)", fill: "#f8efd9" },
  { from: 0, to: 60, label: "Poor (below 60)", fill: "#f7dede" },
];
const comfortLabel = hci => (hci >= 80 ? "Very good" : hci >= 60 ? "Acceptable" : "Poor");
const signed = value => `${value > 0 ? "+" : ""}${value.toFixed(1)}`;

/** Draw one responsive D3 SVG and recreate it after data, size or option changes. */
function D3Chart({ title, description, draw, data, height = 270, wide = false, controls = null, legend = null }) {
  const host = useRef(null);
  useEffect(() => {
    if (!host.current || !data?.length) return undefined;
    const render = () => {
      const width = host.current.clientWidth;
      d3.select(host.current).selectAll("*").remove();
      const svg = d3.select(host.current).append("svg").attr("viewBox", `0 0 ${width} ${height}`)
        .attr("role", "img").attr("aria-label", `${title}: interactive chart`);
      draw(svg, width, height, data);
    };
    render();
    const observer = new ResizeObserver(render);
    observer.observe(host.current);
    return () => observer.disconnect();
  }, [data, draw, title, height]);
  return (
    <section className={`chart-card${wide ? " chart-card--wide" : ""}`}>
      <div className="chart-card-head">
        <div><h3>{title}</h3><p>{description}</p></div>
        {controls}
      </div>
      <div className="chart" ref={host} style={{ minHeight: height }} />
      {legend}
    </section>
  );
}

/** Create a reusable tooltip within the chart container. */
function addTooltip(svg) {
  return d3.select(svg.node().parentNode).append("div").attr("class", "tooltip").style("opacity", 0);
}

/** Position the tooltip beside the pointer, flipping left near the right edge. */
function moveTooltip(tooltip, event, svg) {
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
function attachTooltip(svg, marks, html) {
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

function addAxes(svg, x, y, margin, height, xFormat, yFormat) {
  svg.append("g").attr("class", "x-axis").attr("transform", `translate(0,${height - margin.bottom})`)
    .call(d3.axisBottom(x).tickFormat(xFormat).tickSizeOuter(0));
  svg.append("g").attr("class", "y-axis").attr("transform", `translate(${margin.left},0)`)
    .call(d3.axisLeft(y).ticks(5).tickFormat(yFormat));
}

/** Per-month average, min and max of one field across the years in `data`. */
function monthlyStats(data, field) {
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
function averageLabel(data) {
  const [first, last] = d3.extent(data, d => d.year);
  return first === last ? `${first} average` : `${first}–${last} average`;
}

/** Draw a line that animates in from left to right. */
function animateLine(path) {
  const length = path.node().getTotalLength();
  path.attr("stroke-dasharray", length).attr("stroke-dashoffset", length)
    .transition().duration(duration).attr("stroke-dashoffset", 0)
    .on("end", () => path.attr("stroke-dasharray", null));
}

/** Month x-axis, value y-axis and both axis titles, shared by the three month charts. */
function addMonthAxes(svg, x, y, margin, width, height, yTitle, yFormat) {
  addAxes(svg, x, y, margin, height, m => MONTHS[m - 1], yFormat);
  svg.append("text").attr("class", "axis-title").attr("x", (margin.left + width - margin.right) / 2)
    .attr("y", height - 6).attr("text-anchor", "middle").text("Month");
  svg.append("text").attr("class", "axis-title").attr("transform", "rotate(-90)")
    .attr("x", -(margin.top + height - margin.bottom) / 2).attr("y", 13).attr("text-anchor", "middle").text(yTitle);
}

/** Horizontal gradient legend explaining the heatmap colours in °C. */
function drawTemperatureLegend(svg, x0, y0, legendWidth) {
  const id = `temp-gradient-${Math.random().toString(36).slice(2, 8)}`;
  const gradient = svg.append("defs").append("linearGradient").attr("id", id);
  d3.range(0, 1.0001, 0.1).forEach(t => gradient.append("stop")
    .attr("offset", `${t * 100}%`)
    .attr("stop-color", tempColour(TEMP_DOMAIN[0] + t * (TEMP_DOMAIN[1] - TEMP_DOMAIN[0]))));
  const legend = svg.append("g").attr("class", "heatmap-legend").attr("transform", `translate(${x0},${y0})`);
  legend.append("text").attr("class", "axis-title").attr("x", 0).attr("y", -6)
    .text("Average monthly temperature (°C)");
  legend.append("rect").attr("width", legendWidth).attr("height", 10).attr("rx", 5).attr("fill", `url(#${id})`);
  const scale = d3.scaleLinear().domain(TEMP_DOMAIN).range([0, legendWidth]);
  legend.append("g").attr("transform", "translate(0,10)")
    .call(d3.axisBottom(scale).tickValues([-5, 0, 5, 10, 15, 20, 25, 30]).tickFormat(d => `${d}°`).tickSize(4))
    .call(g => g.select(".domain").remove());
}

/**
 * Monthly temperature heatmap: one row per year, one column per month, coloured by
 * the month's average temperature. The planner's selected month is outlined.
 */
function makeHeatmap(selectedMonth) {
  return (svg, width, height, data) => {
    const margin = { top: 10, right: 12, bottom: 96, left: 58 };
    const years = [...new Set(data.map(d => d.year))].sort((a, b) => a - b);
    const x = d3.scaleBand().domain(d3.range(1, 13)).range([margin.left, width - margin.right]).padding(0.06);
    const y = d3.scaleBand().domain(years).range([margin.top, height - margin.bottom]).padding(0.08);

    svg.append("g").attr("class", "x-axis").attr("transform", `translate(0,${height - margin.bottom})`)
      .call(d3.axisBottom(x).tickFormat(m => MONTHS[m - 1]).tickSize(0)).call(g => g.select(".domain").remove());
    svg.append("g").attr("class", "y-axis").attr("transform", `translate(${margin.left},0)`)
      .call(d3.axisLeft(y).tickFormat(d3.format("d")).tickSize(0)).call(g => g.select(".domain").remove());
    svg.append("text").attr("class", "axis-title").attr("x", (margin.left + width - margin.right) / 2)
      .attr("y", height - margin.bottom + 30).attr("text-anchor", "middle").text("Month");
    svg.append("text").attr("class", "axis-title").attr("transform", "rotate(-90)")
      .attr("x", -(margin.top + height - margin.bottom) / 2).attr("y", 14).attr("text-anchor", "middle").text("Year");

    // Average of each calendar month across the shown years, for the tooltip comparison.
    const monthAverage = d3.rollup(data, rows => d3.mean(rows, d => d.temp_mean_c), d => d.month);

    const cells = svg.append("g").selectAll("rect").data(data).join("rect")
      .attr("class", "heat-cell")
      .attr("x", d => x(d.month)).attr("y", d => y(d.year))
      .attr("width", x.bandwidth()).attr("height", y.bandwidth()).attr("rx", 3)
      .attr("fill", "#f1ece6");
    cells.transition().duration(duration).delay(d => (d.month - 1) * 25).attr("fill", d => tempColour(d.temp_mean_c));

    // Print the value inside each cell when there is room; text colour follows cell brightness.
    if (x.bandwidth() >= 30 && y.bandwidth() >= 16) {
      svg.append("g").attr("pointer-events", "none").selectAll("text").data(data).join("text")
        .attr("class", "heat-label")
        .attr("x", d => x(d.month) + x.bandwidth() / 2).attr("y", d => y(d.year) + y.bandwidth() / 2)
        .attr("dy", "0.35em").attr("text-anchor", "middle")
        .attr("fill", d => (d3.hsl(tempColour(d.temp_mean_c)).l > 0.62 ? "#262626" : "#ffffff"))
        .text(d => Math.round(d.temp_mean_c));
    }

    // Outline the month currently selected in the planner.
    if (selectedMonth) {
      svg.append("rect").attr("class", "heat-selected")
        .attr("x", x(selectedMonth) - 2).attr("y", margin.top - 2)
        .attr("width", x.bandwidth() + 4).attr("height", height - margin.top - margin.bottom + 4)
        .attr("rx", 5).attr("pointer-events", "none");
    }

    attachTooltip(svg, cells, d => {
      const diff = d.temp_mean_c - monthAverage.get(d.month);
      return `<b>${MONTH_NAMES[d.month - 1]} ${d.year}</b><br>`
        + `Average: <b>${d.temp_mean_c.toFixed(1)}°C</b> (${signed(diff)}° vs ${MONTHS[d.month - 1]} average)<br>`
        + `Daily high / low: ${d.temp_max_avg_c.toFixed(1)}° / ${d.temp_min_avg_c.toFixed(1)}°C<br>`
        + `Rainy days: ${d.rainy_days} · HCI: ${d.hci_mean.toFixed(0)}`;
    });

    const legendWidth = Math.min(320, width - margin.left - margin.right);
    drawTemperatureLegend(svg, margin.left, height - 34, legendWidth);
  };
}

/**
 * HCI over the calendar year. With one year selected, that year is drawn as a connected
 * scatter plot against the dashed 10-year average; with "All years", every year is a faint
 * line under the average. Background bands show the comfort categories.
 */
function makeHciChart(selectedYear, selectedMonth) {
  return (svg, width, height, data) => {
    const margin = { top: 14, right: 18, bottom: 44, left: 48 };
    const x = d3.scalePoint().domain(d3.range(1, 13)).range([margin.left, width - margin.right]).padding(0.3);
    const yMin = 0;
    const y = d3.scaleLinear().domain([yMin, 100]).range([height - margin.bottom, margin.top]);

    // Comfort bands behind the data.
    svg.append("g").selectAll("rect").data(HCI_BANDS).join("rect")
      .attr("x", margin.left).attr("width", width - margin.left - margin.right)
      .attr("y", b => y(Math.min(b.to, 100))).attr("height", b => Math.max(0, y(Math.max(b.from, yMin)) - y(Math.min(b.to, 100))))
      .attr("fill", b => b.fill);

    // Marker for the planner's selected month.
    if (selectedMonth) {
      svg.append("line").attr("class", "hci-month-marker")
        .attr("x1", x(selectedMonth)).attr("x2", x(selectedMonth)).attr("y1", margin.top).attr("y2", height - margin.bottom);
    }

    addMonthAxes(svg, x, y, margin, width, height, "HCI (0–100)", d => d);

    const line = d3.line().x(d => x(d.month)).y(d => y(d.hci_mean)).curve(d3.curveMonotoneX);
    const byYear = d3.group(data, d => d.year);
    const average = d3.range(1, 13).map(month => ({
      month,
      hci_mean: d3.mean(data.filter(d => d.month === month), d => d.hci_mean),
    }));


    if (selectedYear === "all") {
      svg.append("g").selectAll("path").data([...byYear.values()]).join("path")
        .attr("fill", "none").attr("stroke", palette.hci).attr("stroke-opacity", 0.22).attr("stroke-width", 1.2)
        .attr("d", rows => line([...rows].sort((a, b) => a.month - b.month)));
    }

    const averagePath = svg.append("path").datum(average).attr("fill", "none")
      .attr("stroke", palette.hciAverage).attr("stroke-width", 2).attr("stroke-dasharray", selectedYear === "all" ? null : "5 4")
      .attr("d", line);
    if (selectedYear === "all") animateLine(averagePath);

    // Points: the chosen year, or the 10-year average when "All years" is selected.
    const points = selectedYear === "all"
      ? average.map(d => ({ ...d, year: `· ${averageLabel(data)}` }))
      : [...(byYear.get(selectedYear) ?? [])].sort((a, b) => a.month - b.month);

    if (selectedYear !== "all") {
      const yearPath = svg.append("path").datum(points).attr("fill", "none")
        .attr("stroke", palette.hci).attr("stroke-width", 2.6).attr("d", line);
      animateLine(yearPath);
    }

    const averageByMonth = new Map(average.map(d => [d.month, d.hci_mean]));
    const dots = svg.append("g").selectAll("circle").data(points).join("circle")
      .attr("class", "hci-point")
      .attr("cx", d => x(d.month)).attr("cy", d => y(d.hci_mean)).attr("r", 0)
      .attr("fill", "#fdf8f3").attr("stroke", selectedYear === "all" ? palette.hciAverage : palette.hci).attr("stroke-width", 2.2);
    dots.transition().duration(duration).delay((_, i) => i * 30).attr("r", 5);

    attachTooltip(svg, dots, d => {
      const lines = [`<b>${MONTH_NAMES[d.month - 1]} ${d.year}</b>`,
        `HCI: <b>${d.hci_mean.toFixed(1)}</b> · ${comfortLabel(d.hci_mean)}`];
      if (selectedYear !== "all") {
        lines.push(`${signed(d.hci_mean - averageByMonth.get(d.month))} vs 10-year average`);
        lines.push(`Daily high ${d.temp_max_avg_c.toFixed(1)}°C · ${d.rainy_days} rainy days`);
      }
      return lines.join("<br>");
    });
  };
}

/**
 * Monthly rainfall bars. "All years": bars are the average with a min–max whisker.
 * One year: bars are that year (the average is still given in the tooltip).
 */
function makeRainChart(selectedYear, selectedMonth) {
  return (svg, width, height, data) => {
    const margin = { top: 14, right: 16, bottom: 44, left: 52 };
    const x = d3.scaleBand().domain(d3.range(1, 13)).range([margin.left, width - margin.right]).padding(0.28);
    const stats = monthlyStats(data, "precip_total_mm");
    const statsByMonth = new Map(stats.map(s => [s.month, s]));
    const label = averageLabel(data);
    const bars = selectedYear === "all"
      ? stats.map(s => ({ month: s.month, value: s.avg }))
      : data.filter(d => d.year === selectedYear).map(d => ({ month: d.month, value: d.precip_total_mm, row: d }));
    const y = d3.scaleLinear().domain([0, d3.max(stats, s => s.max)]).nice().range([height - margin.bottom, margin.top]);

    addMonthAxes(svg, x, y, margin, width, height, "Rainfall (mm)", v => v);

    // Bars grow from zero; the planner's selected month is drawn in the darker accent.
    const rects = svg.append("g").selectAll("rect").data(bars).join("rect")
      .attr("class", "rain-bar")
      .attr("x", d => x(d.month)).attr("width", x.bandwidth()).attr("rx", 3)
      .attr("y", y(0)).attr("height", 0)
      .attr("fill", d => (d.month === selectedMonth ? palette.selected : palette.rainfall));
    rects.transition().duration(duration).delay((_, i) => i * 35)
      .attr("y", d => y(d.value)).attr("height", d => y(0) - y(d.value));

    const centre = month => x(month) + x.bandwidth() / 2;
    if (selectedYear === "all") {
      // Whisker: the lowest and highest year for that month.
      const whiskers = svg.append("g").attr("class", "rain-whisker").attr("pointer-events", "none");
      whiskers.selectAll("line.range").data(stats).join("line").attr("class", "range")
        .attr("x1", d => centre(d.month)).attr("x2", d => centre(d.month)).attr("y1", d => y(d.min)).attr("y2", d => y(d.max));
      ["min", "max"].forEach(key => whiskers.selectAll(`line.${key}`).data(stats).join("line").attr("class", key)
        .attr("x1", d => centre(d.month) - 5).attr("x2", d => centre(d.month) + 5)
        .attr("y1", d => y(d[key])).attr("y2", d => y(d[key])));
    }

    attachTooltip(svg, rects, d => {
      const s = statsByMonth.get(d.month);
      if (selectedYear === "all") {
        return `<b>${MONTH_NAMES[d.month - 1]} · ${label}</b><br>`
          + `Rainfall: <b>${d.value.toFixed(1)} mm</b><br>`
          + `Driest / wettest year: ${s.min.toFixed(0)} – ${s.max.toFixed(0)} mm`;
      }
      return `<b>${MONTH_NAMES[d.month - 1]} ${selectedYear}</b><br>`
        + `Rainfall: <b>${d.value.toFixed(1)} mm</b> (${signed(d.value - s.avg)} mm vs average)<br>`
        + `Rainy days: ${d.row.rainy_days} · Heavy-rain days: ${d.row.heavy_rain_days}`;
    });
  };
}

/**
 * Monthly humidity line with area. Dotted vertical lines mark every month.
 * "All years": faint line per year under the average. One year: that year vs dashed average.
 */
function makeHumidityChart(selectedYear, selectedMonth) {
  return (svg, width, height, data) => {
    const margin = { top: 14, right: 18, bottom: 44, left: 52 };
    const x = d3.scalePoint().domain(d3.range(1, 13)).range([margin.left, width - margin.right]).padding(0.3);
    const y = d3.scaleLinear().domain([0, 100]).range([height - margin.bottom, margin.top]);
    const stats = monthlyStats(data, "humidity_mean_pct");
    const statsByMonth = new Map(stats.map(s => [s.month, s]));
    const label = averageLabel(data);

    // Dotted vertical guide for each month; the selected month is drawn darker.
    svg.append("g").selectAll("line").data(d3.range(1, 13)).join("line")
      .attr("class", m => (m === selectedMonth ? "month-guide is-selected" : "month-guide"))
      .attr("x1", m => x(m)).attr("x2", m => x(m)).attr("y1", margin.top).attr("y2", height - margin.bottom);

    addMonthAxes(svg, x, y, margin, width, height, "Relative humidity (%)", v => `${v}%`);

    const line = d3.line().x(d => x(d.month)).y(d => y(d.value)).curve(d3.curveMonotoneX);
    const area = d3.area().x(d => x(d.month)).y0(y(0)).y1(d => y(d.value)).curve(d3.curveMonotoneX);
    const average = stats.map(s => ({ month: s.month, value: s.avg }));

    let points;
    if (selectedYear === "all") {
      const byYear = d3.group(data, d => d.year);
      svg.append("g").selectAll("path").data([...byYear.values()]).join("path")
        .attr("fill", "none").attr("stroke", palette.humidity).attr("stroke-opacity", 0.2).attr("stroke-width", 1.2)
        .attr("d", rows => line([...rows].sort((a, b) => a.month - b.month).map(d => ({ month: d.month, value: d.humidity_mean_pct }))));
      svg.append("path").datum(average).attr("class", "humidity-area").attr("d", area);
      animateLine(svg.append("path").datum(average).attr("fill", "none").attr("stroke", palette.humidity).attr("stroke-width", 2.4).attr("d", line));
      points = average;
    } else {
      const rows = data.filter(d => d.year === selectedYear).sort((a, b) => a.month - b.month)
        .map(d => ({ month: d.month, value: d.humidity_mean_pct, row: d }));
      svg.append("path").datum(rows).attr("class", "humidity-area").attr("d", area);
      svg.append("path").datum(average).attr("fill", "none").attr("stroke", palette.average)
        .attr("stroke-width", 2).attr("stroke-dasharray", "5 4").attr("d", line);
      animateLine(svg.append("path").datum(rows).attr("fill", "none").attr("stroke", palette.humidity).attr("stroke-width", 2.6).attr("d", line));
      points = rows;
    }

    const dots = svg.append("g").selectAll("circle").data(points).join("circle")
      .attr("class", "hci-point")
      .attr("cx", d => x(d.month)).attr("cy", d => y(d.value)).attr("r", 0)
      .attr("fill", "#fdf8f3").attr("stroke", palette.humidity).attr("stroke-width", 2.2);
    dots.transition().duration(duration).delay((_, i) => i * 30).attr("r", 5);

    attachTooltip(svg, dots, d => {
      const s = statsByMonth.get(d.month);
      if (selectedYear === "all") {
        return `<b>${MONTH_NAMES[d.month - 1]} · ${label}</b><br>`
          + `Humidity: <b>${d.value.toFixed(1)}%</b><br>`
          + `Lowest / highest year: ${s.min.toFixed(0)}% – ${s.max.toFixed(0)}%`;
      }
      return `<b>${MONTH_NAMES[d.month - 1]} ${selectedYear}</b><br>`
        + `Humidity: <b>${d.value.toFixed(1)}%</b> (${signed(d.value - s.avg)} vs average)<br>`
        + `Dew point: ${d.row.dewpoint_mean_c.toFixed(1)}°C · Rainy days: ${d.row.rainy_days}`;
    });
  };
}

/** Year picker used by the three month-based charts. */
function YearSelect({ value, onChange, years }) {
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
function ChartLegend({ items, label }) {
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

/** Charts: a shared year-range filter, plus a year picker on each month-based chart. */
export default function ClimateCharts({ cityHistory = [], city, month }) {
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
  const heatmapHeight = rangeYears.length * 30 + 120;
  const selectedMonthItem = month ? [{ label: "Selected month", kind: "line", className: "legend-line--marker" }] : [];

  return <div className="charts-wrap">
    <div className="chart-controls">
      <span className="micro">Filter chart years</span>
      <label>From <select value={range[0]} onChange={e => setRange([Number(e.target.value), Math.max(Number(e.target.value), range[1])])}>{years.map(year => <option key={year}>{year}</option>)}</select></label>
      <label>To <select value={range[1]} onChange={e => setRange([Math.min(range[0], Number(e.target.value)), Number(e.target.value)])}>{years.map(year => <option key={year}>{year}</option>)}</select></label>
      <button type="button" className="chart-reset" onClick={() => setRange([years[0], years[years.length - 1]])}>Reset</button>
    </div>
    <div className="chart-grid">
      <D3Chart
        wide
        title={`Monthly temperature heatmap${city ? ` · ${city}` : ""}`}
        description="Each cell is one month's average temperature. Hover for details; click a cell to pin it. The outlined column is your selected month."
        data={filteredCity}
        draw={heatmap}
        height={heatmapHeight}
      />
      <D3Chart
        title={`Monthly rainfall${city ? ` · ${city}` : ""}`}
        description="Total rainfall per month. Pick a year to compare it with the average; hover or click bars for details."
        data={filteredCity}
        draw={rainChart}
        height={290}
        controls={<YearSelect value={rainYear} onChange={setRainYear} years={rangeYears} />}
        legend={<ChartLegend label="Rainfall chart legend" items={rainYear === "all" ? [
          { label: avgLabel, kind: "swatch", className: "legend-swatch--rain" },
          { label: "Driest – wettest year", kind: "line", className: "legend-line--whisker" },
          ...(month ? [{ label: "Selected month", kind: "swatch", className: "legend-swatch--selected" }] : []),
        ] : [
          { label: String(rainYear), kind: "swatch", className: "legend-swatch--rain" },
          ...(month ? [{ label: "Selected month", kind: "swatch", className: "legend-swatch--selected" }] : []),
        ]} />}
      />
      <D3Chart
        title={`Humidity profile${city ? ` · ${city}` : ""}`}
        description="Average relative humidity per month. Pick a year to compare it with the average; hover or click points for details."
        data={filteredCity}
        draw={humidityChart}
        height={290}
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
      />
      <D3Chart
        wide
        title={`HCI index over time${city ? ` · ${city}` : ""}`}
        description="Holiday Climate Index (higher = more comfortable sightseeing weather) for each month. Pick a year to compare it with the average; hover or click points for details."
        data={filteredCity}
        draw={hciChart}
        height={300}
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
      />
    </div>
  </div>;
}
