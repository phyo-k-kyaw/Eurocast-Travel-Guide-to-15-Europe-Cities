/**
 * Chart 3 — Humidity profile (line + area chart).
 *
 * Average relative humidity for each month of the year. Dotted vertical lines mark
 * every month so values are easy to read off; a year can be compared with the average.
 */
import * as d3 from "d3";
import { palette, duration, MONTH_NAMES, signed, attachTooltip, monthlyStats, averageLabel, animateLine, addMonthAxes } from "./chartHelpers";

/**
 * Monthly humidity line with area. Dotted vertical lines mark every month.
 * "All years": faint line per year under the average. One year: that year vs dashed average.
 */
export default function makeHumidityChart(selectedYear, selectedMonth) {
  return (svg, width, height, data) => {
    // 1. Layout and scales (humidity is always shown on a 0–100% scale).
    const margin = { top: 14, right: 18, bottom: 44, left: 52 };
    const x = d3.scalePoint().domain(d3.range(1, 13)).range([margin.left, width - margin.right]).padding(0.3);
    const y = d3.scaleLinear().domain([0, 100]).range([height - margin.bottom, margin.top]);
    const stats = monthlyStats(data, "humidity_mean_pct");
    const statsByMonth = new Map(stats.map(s => [s.month, s]));
    const label = averageLabel(data);

    // 2. Dotted vertical guide for each month; the selected month is drawn darker.
    svg.append("g").selectAll("line").data(d3.range(1, 13)).join("line")
      .attr("class", m => (m === selectedMonth ? "month-guide is-selected" : "month-guide"))
      .attr("x1", m => x(m)).attr("x2", m => x(m)).attr("y1", margin.top).attr("y2", height - margin.bottom);

    // 3. Axes.
    addMonthAxes(svg, x, y, margin, width, height, "Relative humidity (%)", v => `${v}%`);

    // 4. Line and shaded area: every year faintly plus the average, or one year vs the average.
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

    // 5. A point on each month for the tooltip.
    const dots = svg.append("g").selectAll("circle").data(points).join("circle")
      .attr("class", "hci-point")
      .attr("cx", d => x(d.month)).attr("cy", d => y(d.value)).attr("r", 0)
      .attr("fill", "#ffffff").attr("stroke", palette.humidity).attr("stroke-width", 2.2);
    dots.transition().duration(duration).delay((_, i) => i * 30).attr("r", 5);

    // 6. Tooltip: hover for details, click to pin.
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
