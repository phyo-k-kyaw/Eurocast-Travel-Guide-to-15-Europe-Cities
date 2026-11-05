import React, { useEffect, useMemo, useRef, useState } from "react";
import * as d3 from "d3";

const palette = {
  temperature: "#262626",
  rainfall: "#e4a4bd",
  hci: "#b96b8a",
  humidity: "#8f7d74",
};
const duration = 750;

/** Draw one responsive D3 SVG and recreate it after data or container-size changes. */
function D3Chart({ title, description, draw, data }) {
  const host = useRef(null);
  useEffect(() => {
    if (!host.current || !data?.length) return undefined;
    const render = () => {
      const width = host.current.clientWidth;
      d3.select(host.current).selectAll("*").remove();
      const svg = d3.select(host.current).append("svg").attr("viewBox", `0 0 ${width} 270`)
        .attr("role", "img").attr("aria-label", `${title}: interactive chart`);
      draw(svg, width, 270, data);
    };
    render();
    const observer = new ResizeObserver(render);
    observer.observe(host.current);
    return () => observer.disconnect();
  }, [data, draw, title]);
  return <section className="chart-card"><div className="chart-card-head"><h3>{title}</h3><p>{description}</p></div><div className="chart" ref={host} /></section>;
}

/** Create a reusable hover tooltip within the chart container. */
function addTooltip(svg) {
  return d3.select(svg.node().parentNode).append("div").attr("class", "tooltip").style("opacity", 0);
}

/** Position a tooltip inside the chart card rather than relative to the hovered mark. */
function moveTooltip(tooltip, event, svg) {
  const [x, y] = d3.pointer(event, svg.node().parentNode);
  tooltip.style("left", `${x + 12}px`).style("top", `${Math.max(y - 40, 4)}px`);
}

function addAxes(svg, x, y, margin, height, xFormat, yFormat) {
  svg.append("g").attr("class", "x-axis").attr("transform", `translate(0,${height - margin.bottom})`)
    .call(d3.axisBottom(x).tickFormat(xFormat).tickSizeOuter(0));
  svg.append("g").attr("class", "y-axis").attr("transform", `translate(${margin.left},0)`)
    .call(d3.axisLeft(y).ticks(5).tickFormat(yFormat));
}

/** Zoomable/pannable line chart with animated path and point tooltips. */
function temperatureChart(svg, width, height, data) {
  const margin = { top: 18, right: 22, bottom: 35, left: 44 };
  const x = d3.scaleLinear().domain(d3.extent(data, d => d.year)).range([margin.left, width - margin.right]);
  const y = d3.scaleLinear().domain(d3.extent(data, d => d.temp_max_avg_c)).nice().range([height - margin.bottom, margin.top]);
  const line = d3.line().x(d => x(d.year)).y(d => y(d.temp_max_avg_c)).curve(d3.curveMonotoneX);
  addAxes(svg, x, y, margin, height, d3.format("d"), value => `${value}°`);
  const plot = svg.append("g");
  const path = plot.append("path").datum(data).attr("fill", "none").attr("stroke", palette.temperature).attr("stroke-width", 2.5).attr("d", line);
  const totalLength = path.node().getTotalLength();
  path.attr("stroke-dasharray", totalLength).attr("stroke-dashoffset", totalLength).transition().duration(duration).attr("stroke-dashoffset", 0);
  const tooltip = addTooltip(svg);
  const points = plot.selectAll("circle").data(data).join("circle").attr("cx", d => x(d.year)).attr("cy", d => y(d.temp_max_avg_c)).attr("r", 0).attr("fill", "#fdf8f3").attr("stroke", palette.temperature).attr("stroke-width", 2)
    .on("mouseenter", (event, d) => tooltip.style("opacity", 1).html(`<b>${d.year}</b><br>${d.temp_max_avg_c.toFixed(1)}°C`))
    .on("mousemove", event => moveTooltip(tooltip, event, svg))
    .on("mouseleave", () => tooltip.style("opacity", 0));
  points.transition().duration(duration).attr("r", 4.5);
  const zoomed = event => {
    const zoomX = event.transform.rescaleX(x);
    svg.select(".x-axis").call(d3.axisBottom(zoomX).tickFormat(d3.format("d")));
    path.attr("d", d3.line().x(d => zoomX(d.year)).y(d => y(d.temp_max_avg_c)).curve(d3.curveMonotoneX));
    points.attr("cx", d => zoomX(d.year));
  };
  svg.append("rect").attr("x", margin.left).attr("y", margin.top).attr("width", width - margin.left - margin.right).attr("height", height - margin.top - margin.bottom)
    .attr("fill", "transparent").style("cursor", "grab").call(d3.zoom().scaleExtent([1, 4]).translateExtent([[margin.left, 0], [width - margin.right, height]]).on("zoom", zoomed));
}

/** Animated bar chart with exact rainfall values shown on hover. */
function rainChart(svg, width, height, data) {
  const margin = { top: 16, right: 16, bottom: 35, left: 44 };
  const x = d3.scaleBand().domain(data.map(d => d.year)).range([margin.left, width - margin.right]).padding(0.28);
  const y = d3.scaleLinear().domain([0, d3.max(data, d => d.precip_total_mm)]).nice().range([height - margin.bottom, margin.top]);
  addAxes(svg, x, y, margin, height, undefined, value => `${value}mm`);
  const tooltip = addTooltip(svg);
  svg.append("g").selectAll("rect").data(data).join("rect").attr("x", d => x(d.year)).attr("y", y(0)).attr("width", x.bandwidth()).attr("height", 0).attr("fill", palette.rainfall).attr("rx", 2)
    .on("mouseenter", (event, d) => tooltip.style("opacity", 1).html(`<b>${d.year}</b><br>${d.precip_total_mm.toFixed(1)} mm`))
    .on("mousemove", event => moveTooltip(tooltip, event, svg))
    .on("mouseleave", () => tooltip.style("opacity", 0))
    .transition().duration(duration).delay((_, index) => index * 45).attr("y", d => y(d.precip_total_mm)).attr("height", d => y(0) - y(d.precip_total_mm));
}

/** Scatter plot lets users inspect the HCI/rainfall relationship for individual years. */
function comfortChart(svg, width, height, data) {
  const margin = { top: 18, right: 22, bottom: 38, left: 44 };
  const x = d3.scaleLinear().domain(d3.extent(data, d => d.rainy_days)).nice().range([margin.left, width - margin.right]);
  const y = d3.scaleLinear().domain([d3.min(data, d => d.hci_mean) - 3, 100]).range([height - margin.bottom, margin.top]);
  addAxes(svg, x, y, margin, height, undefined, undefined);
  svg.append("text").attr("class", "axis-title").attr("x", width / 2).attr("y", height - 5).attr("text-anchor", "middle").text("Rainy days");
  const tooltip = addTooltip(svg);
  svg.append("g").selectAll("circle").data(data).join("circle").attr("cx", d => x(d.rainy_days)).attr("cy", d => y(d.hci_mean)).attr("r", 0).attr("fill", palette.hci).attr("opacity", .8)
    .on("mouseenter", (event, d) => tooltip.style("opacity", 1).html(`<b>${d.year}</b><br>HCI: ${d.hci_mean.toFixed(1)}<br>${d.rainy_days} rainy days`))
    .on("mousemove", event => moveTooltip(tooltip, event, svg))
    .on("mouseleave", () => tooltip.style("opacity", 0)).transition().duration(duration).delay((_, index) => index * 45).attr("r", 5.5);
}

/** Animated humidity area highlights variation across the selected period. */
function humidityChart(svg, width, height, data) {
  const margin = { top: 18, right: 22, bottom: 35, left: 44 };
  const x = d3.scaleLinear().domain(d3.extent(data, d => d.year)).range([margin.left, width - margin.right]);
  const y = d3.scaleLinear().domain([Math.floor(d3.min(data, d => d.humidity_mean_pct) / 5) * 5, 100]).range([height - margin.bottom, margin.top]);
  addAxes(svg, x, y, margin, height, d3.format("d"), value => `${value}%`);
  const area = d3.area().x(d => x(d.year)).y0(y(y.domain()[0])).y1(d => y(d.humidity_mean_pct)).curve(d3.curveMonotoneX);
  svg.append("path").datum(data).attr("fill", "#e4a4bd44").attr("d", area).attr("opacity", 0).transition().duration(duration).attr("opacity", 1);
  svg.append("path").datum(data).attr("fill", "none").attr("stroke", palette.humidity).attr("stroke-width", 2.5).attr("d", d3.line().x(d => x(d.year)).y(d => y(d.humidity_mean_pct)).curve(d3.curveMonotoneX));
}

/** Four D3 chart types with a shared filter that redraws data on demand. */
export default function ClimateCharts({ history }) {
  const years = useMemo(() => history.map(d => d.year), [history]);
  const [range, setRange] = useState(null);
  useEffect(() => setRange([Math.min(...years), Math.max(...years)]), [years]);
  if (!history?.length || !range) return null;
  const filtered = history.filter(d => d.year >= range[0] && d.year <= range[1]);
  return <div className="charts-wrap">
    <div className="chart-controls">
      <span className="micro">Filter chart years</span>
      <label>From <select value={range[0]} onChange={e => setRange([Number(e.target.value), Math.max(Number(e.target.value), range[1])])}>{years.map(year => <option key={year}>{year}</option>)}</select></label>
      <label>To <select value={range[1]} onChange={e => setRange([Math.min(range[0], Number(e.target.value)), Number(e.target.value)])}>{years.map(year => <option key={year}>{year}</option>)}</select></label>
      <button type="button" className="chart-reset" onClick={() => setRange([Math.min(...years), Math.max(...years)])}>Reset</button>
    </div>
    <div className="chart-grid">
      <D3Chart title="Temperature over time" description="Zoom or pan the plot; hover markers for exact values." data={filtered} draw={temperatureChart} />
      <D3Chart title="Monthly rainfall" description="Animated annual totals; hover bars for detail." data={filtered} draw={rainChart} />
      <D3Chart title="Comfort vs rainy days" description="Inspect each year's Holiday Climate Index relationship." data={filtered} draw={comfortChart} />
      <D3Chart title="Humidity profile" description="Animated historical monthly humidity across the chosen years." data={filtered} draw={humidityChart} />
    </div>
  </div>;
}
