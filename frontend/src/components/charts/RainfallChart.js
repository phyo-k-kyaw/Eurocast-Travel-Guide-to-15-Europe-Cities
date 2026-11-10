/**
 * Chart 2 — Monthly rainfall (bar chart).
 *
 * One bar per month. With "All years" each bar is the average rainfall and a thin
 * line shows the range between the driest and wettest year; with a single year
 * selected the bars show that year's rainfall.
 */
import * as d3 from "d3";
import { palette, duration, MONTH_NAMES, signed, attachTooltip, monthlyStats, averageLabel, addMonthAxes } from "./chartHelpers";

/**
 * Monthly rainfall bars. "All years": bars are the average with a min–max whisker.
 * One year: bars are that year (the average is still given in the tooltip).
 */
export default function makeRainChart(selectedYear, selectedMonth) {
  return (svg, width, height, data) => {
    // 1. Layout, scales and the numbers we need (monthly average, driest and wettest year).
    const margin = { top: 14, right: 16, bottom: 44, left: 52 };
    const x = d3.scaleBand().domain(d3.range(1, 13)).range([margin.left, width - margin.right]).padding(0.28);
    const stats = monthlyStats(data, "precip_total_mm");
    const statsByMonth = new Map(stats.map(s => [s.month, s]));
    const label = averageLabel(data);
    const bars = selectedYear === "all"
      ? stats.map(s => ({ month: s.month, value: s.avg }))
      : data.filter(d => d.year === selectedYear).map(d => ({ month: d.month, value: d.precip_total_mm, row: d }));
    const y = d3.scaleLinear().domain([0, d3.max(stats, s => s.max)]).nice().range([height - margin.bottom, margin.top]);

    // 2. Axes (y starts at 0 mm).
    addMonthAxes(svg, x, y, margin, width, height, "Rainfall (mm)", v => v);

    // 3. Bars grow up from zero; the planner's selected month is drawn in the darker accent.
    const rects = svg.append("g").selectAll("rect").data(bars).join("rect")
      .attr("class", "rain-bar")
      .attr("x", d => x(d.month)).attr("width", x.bandwidth()).attr("rx", 3)
      .attr("y", y(0)).attr("height", 0)
      .attr("fill", d => (d.month === selectedMonth ? palette.selected : palette.rainfall));
    rects.transition().duration(duration).delay((_, i) => i * 35)
      .attr("y", d => y(d.value)).attr("height", d => y(0) - y(d.value));

    // 4. "All years" only: a thin line from the driest to the wettest year.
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

    // 5. Tooltip: hover for details, click to pin.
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
