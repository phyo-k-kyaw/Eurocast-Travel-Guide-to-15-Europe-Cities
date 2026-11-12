/**
 * D3Chart — the bridge between React and D3.
 *
 * React decides WHAT to show (data, title, legend, controls); this component gives D3
 * an empty <svg> and calls the chart's `draw` function to fill it. It redraws when the
 * data changes or the card is resized, so every chart is responsive.
 */
import React, { useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import { downloadChartPng, downloadChartSvg } from "../../lib/exportFiles";
import { usePaletteVersion } from "../../lib/colourMode";

/** Draw one responsive D3 SVG and recreate it after data, size or option changes. */
/**
 * `fill`: take the height from the container instead of `height`, so every chart in
 * the fixed-size insight card is exactly the same size.
 */
export default function D3Chart({ title, description, draw, data, height = 270, wide = false, controls = null, legend = null, fill = false }) {
  const host = useRef(null);
  const card = useRef(null);
  const [exportError, setExportError] = useState("");
  const paletteVersion = usePaletteVersion(); // redraw when colour-blind mode changes

  /** Download this chart (title + chart + legend) as a PNG or SVG file. */
  async function exportChart(format) {
    setExportError("");
    try {
      if (format === "png") await downloadChartPng(card.current, title);
      else downloadChartSvg(card.current, title);
    } catch (err) {
      setExportError(err.message || "The chart could not be downloaded.");
    }
  }

  useEffect(() => {
    if (!host.current || !data?.length) return undefined;
    const render = () => {
      const width = host.current.clientWidth;
      const chartHeight = fill ? Math.max(host.current.clientHeight, 200) : height;
      d3.select(host.current).selectAll("*").remove();
      const svg = d3.select(host.current).append("svg").attr("viewBox", `0 0 ${width} ${chartHeight}`)
        .attr("role", "img").attr("aria-label", `${title}: interactive chart`);
      draw(svg, width, chartHeight, data);
    };
    render();
    const observer = new ResizeObserver(render);
    observer.observe(host.current);
    return () => observer.disconnect();
  }, [data, draw, title, height, fill, paletteVersion]);
  return (
    <section className={`chart-card${wide ? " chart-card--wide" : ""}`} ref={card}>
      <div className="chart-card-head">
        <div><h3>{title}</h3><p>{description}</p></div>
        <div className="chart-actions">
          {controls}
          <div className="chart-export" role="group" aria-label="Download chart">
            <button type="button" onClick={() => exportChart("png")} title="Download as PNG image">↓ PNG</button>
            <button type="button" onClick={() => exportChart("svg")} title="Download as SVG (scalable)">↓ SVG</button>
          </div>
        </div>
      </div>
      {exportError && <p className="error" role="alert">{exportError}</p>}
      <div className="chart" ref={host} style={fill ? undefined : { minHeight: height }} />
      {legend}
    </section>
  );
}
