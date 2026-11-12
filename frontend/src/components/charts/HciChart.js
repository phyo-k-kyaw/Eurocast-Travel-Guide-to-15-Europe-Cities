/**
 * Chart 4 — Holiday Climate Index (HCI) over the year (connected scatter / line chart).
 *
 * HCI is a 0–100 score of how comfortable the weather is for sightseeing
 * (Scott et al., 2016). Background bands use the Assignment 2 thresholds:
 * below 60 = poor, 60–79 = acceptable, 80+ = very good.
 */
import * as d3 from "d3";
import { palette, duration, MONTH_NAMES, HCI_BANDS, comfortLabel, signed, attachTooltip, averageLabel, animateLine, addMonthAxes } from "./chartHelpers";

/**
 * HCI over the calendar year. With one year selected, that year is drawn as a connected
 * scatter plot against the dashed 10-year average; with "All years", every year is a faint
 * line under the average. Background bands show the comfort categories.
 */
export default function makeHciChart(selectedYear, selectedMonth) {
  return (svg, width, height, data) => {
    // 1. Layout and scales: months across, HCI from 0 to 100 up.
    const margin = { top: 14, right: 18, bottom: 44, left: 48 };
    const x = d3.scalePoint().domain(d3.range(1, 13)).range([margin.left, width - margin.right]).padding(0.3);
    const yMin = 0;
    const y = d3.scaleLinear().domain([yMin, 100]).range([height - margin.bottom, margin.top]);

    // 2. Coloured comfort bands behind the data (poor / acceptable / very good).
    svg.append("g").selectAll("rect").data(HCI_BANDS).join("rect")
      .attr("x", margin.left).attr("width", width - margin.left - margin.right)
      .attr("y", b => y(Math.min(b.to, 100))).attr("height", b => Math.max(0, y(Math.max(b.from, yMin)) - y(Math.min(b.to, 100))))
      .attr("fill", b => b.fill);
    // Name each band inside the chart too, so the meaning never depends on colour alone.
    svg.append("g").attr("class", "hci-band-labels").selectAll("text").data(HCI_BANDS).join("text")
      .attr("x", width - margin.right - 8).attr("y", b => y(Math.min(b.to, 100)) + 14)
      .attr("text-anchor", "end").attr("font-size", 11).attr("fill", "#33415f")
      .text(b => b.label);

    // Dotted vertical guide for each month (same as the humidity chart), so every
    // point can be matched to its month; the selected month is drawn darker.
    svg.append("g").selectAll("line").data(d3.range(1, 13)).join("line")
      .attr("class", m => (m === selectedMonth ? "month-guide is-selected" : "month-guide"))
      .attr("x1", m => x(m)).attr("x2", m => x(m)).attr("y1", margin.top).attr("y2", height - margin.bottom);

    // 3. Axes.
    addMonthAxes(svg, x, y, margin, width, height, "HCI (0–100)", d => d);

    // 4. Lines: the average across years, plus either every year (faint) or the chosen year.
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
    // 5. Points for the tooltip.
    const dots = svg.append("g").selectAll("circle").data(points).join("circle")
      .attr("class", "hci-point")
      .attr("cx", d => x(d.month)).attr("cy", d => y(d.hci_mean)).attr("r", 0)
      .attr("fill", "#ffffff").attr("stroke", selectedYear === "all" ? palette.hciAverage : palette.hci).attr("stroke-width", 2.2);
    dots.transition().duration(duration).delay((_, i) => i * 30).attr("r", 5);

    // 6. Tooltip: hover for details, click to pin.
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
