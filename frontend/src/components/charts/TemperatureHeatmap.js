/**
 * Chart 1 — Monthly temperature heatmap.
 *
 * A grid with one row per year and one column per month. Each cell is coloured by
 * that month's average temperature (blue = cold, red = hot), so warm and cold
 * seasons, and unusually warm years, stand out at a glance.
 */
import * as d3 from "d3";
import { duration, MONTHS, MONTH_NAMES, TEMP_DOMAIN, tempColour, signed, attachTooltip } from "./chartHelpers";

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
export default function makeHeatmap(selectedMonth) {
  return (svg, width, height, data) => {
    // 1. Layout and scales: months go across (x), years go down (y).
    const margin = { top: 10, right: 12, bottom: 96, left: 58 };
    const years = [...new Set(data.map(d => d.year))].sort((a, b) => a - b);
    const x = d3.scaleBand().domain(d3.range(1, 13)).range([margin.left, width - margin.right]).padding(0.06);
    const y = d3.scaleBand().domain(years).range([margin.top, height - margin.bottom]).padding(0.08);

    // 2. Axes and axis titles.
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

    // 3. One cell per month; the colour fades in from grey to its temperature colour.
    const cells = svg.append("g").selectAll("rect").data(data).join("rect")
      .attr("class", "heat-cell")
      .attr("x", d => x(d.month)).attr("y", d => y(d.year))
      .attr("width", x.bandwidth()).attr("height", y.bandwidth()).attr("rx", 3)
      .attr("fill", "#e8eef9");
    cells.transition().duration(duration).delay(d => (d.month - 1) * 25).attr("fill", d => tempColour(d.temp_mean_c));

    // Print the value inside each cell when there is room; text colour follows cell brightness.
    if (x.bandwidth() >= 30 && y.bandwidth() >= 16) {
      svg.append("g").attr("pointer-events", "none").selectAll("text").data(data).join("text")
        .attr("class", "heat-label")
        .attr("x", d => x(d.month) + x.bandwidth() / 2).attr("y", d => y(d.year) + y.bandwidth() / 2)
        .attr("dy", "0.35em").attr("text-anchor", "middle")
        .attr("fill", d => (d3.hsl(tempColour(d.temp_mean_c)).l > 0.62 ? "#0d1b3e" : "#ffffff"))
        .text(d => Math.round(d.temp_mean_c));
    }

    // Outline the month currently selected in the planner.
    if (selectedMonth) {
      svg.append("rect").attr("class", "heat-selected")
        .attr("x", x(selectedMonth) - 2).attr("y", margin.top - 2)
        .attr("width", x.bandwidth() + 4).attr("height", height - margin.top - margin.bottom + 4)
        .attr("rx", 5).attr("pointer-events", "none");
    }

    // 4. Tooltip: hover for details, click to pin.
    attachTooltip(svg, cells, d => {
      const diff = d.temp_mean_c - monthAverage.get(d.month);
      return `<b>${MONTH_NAMES[d.month - 1]} ${d.year}</b><br>`
        + `Average: <b>${d.temp_mean_c.toFixed(1)}°C</b> (${signed(diff)}° vs ${MONTHS[d.month - 1]} average)<br>`
        + `Daily high / low: ${d.temp_max_avg_c.toFixed(1)}° / ${d.temp_min_avg_c.toFixed(1)}°C<br>`
        + `Rainy days: ${d.rainy_days} · HCI: ${d.hci_mean.toFixed(0)}`;
    });

    // 5. Colour legend under the chart.
    const legendWidth = Math.min(320, width - margin.left - margin.right);
    drawTemperatureLegend(svg, margin.left, height - 34, legendWidth);
  };
}
