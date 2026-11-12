import React, { useEffect, useRef } from "react";
import * as d3 from "d3";
import { CITY_META, cityForCountryCode } from "../data/countries";

const VIEW = { width: 960, height: 620 };

/**
 * Collect only mainland-European coordinates for the projection fit.
 * Without this, France's overseas territories and Spain's Canary Islands
 * would stretch the fitted map across the Atlantic.
 */
function mainlandPoints(geoJson) {
  const points = [];
  const inEurope = ([lon, lat]) => lon >= -11 && lon <= 31 && lat >= 34 && lat <= 62;
  const visit = (coordinates) => {
    if (typeof coordinates[0] === "number") {
      if (inEurope(coordinates)) points.push(coordinates);
      return;
    }
    coordinates.forEach(visit);
  };
  geoJson.features.forEach((feature) => visit(feature.geometry.coordinates));
  return points;
}

/**
 * D3 geographic map of the 15 Assignment 2 destinations.
 * Country shapes and city markers both select a destination; the map supports
 * zoom, pan, hover tooltips, keyboard selection and a reset control.
 */
/** Zoom level used when the map flies to a selected city. */
const FOCUS_SCALE = 3;

export default function EuropeMap({ geoJson, selectedCity, onSelect, focusAnchor = { x: 0.5, y: 0.5 } }) {
  const host = useRef(null);
  const controls = useRef(null);
  const selectRef = useRef(onSelect);
  const selectedRef = useRef(selectedCity);
  const paintRef = useRef(() => {});
  const previousCity = useRef(selectedCity);
  const focused = useRef(false); // true while the view is zoomed onto a chosen city

  selectRef.current = onSelect;
  selectedRef.current = selectedCity;

  useEffect(() => {
    if (!host.current || !geoJson?.features?.length) return undefined;
    const element = host.current;
    const { width, height } = VIEW;

    d3.select(element).selectAll("*").remove();

    const projection = d3
      .geoMercator()
      .fitExtent(
        [
          [16, 16],
          [width - 16, height - 16],
        ],
        { type: "MultiPoint", coordinates: mainlandPoints(geoJson) }
      );
    projection.clipExtent([
      [0, 0],
      [width, height],
    ]);
    const path = d3.geoPath(projection);

    const svg = d3
      .select(element)
      .append("svg")
      .attr("viewBox", `0 0 ${width} ${height}`)
      .attr("preserveAspectRatio", "xMidYMid meet")
      .attr("role", "img")
      .attr("aria-label", "Interactive map of 15 European destinations. Select a country shape or city marker to change destination.");

    svg
      .append("path")
      .datum(d3.geoGraticule().step([10, 10])())
      .attr("class", "map-graticule")
      .attr("d", path);

    const view = svg.append("g").attr("class", "map-view");

    const tooltip = d3.select(element).append("div").attr("class", "map-tooltip").attr("aria-hidden", "true");

    function placeTooltip(event) {
      const [x, y] = d3.pointer(event, element);
      const maxX = element.clientWidth - 190;
      tooltip
        .style("left", `${Math.min(Math.max(x + 14, 8), Math.max(maxX, 8))}px`)
        .style("top", `${Math.max(y - 18, 8)}px`);
    }

    function showTooltip(event, country, city) {
      tooltip
        .classed("is-visible", true)
        .html(`<span>${country}</span><strong>${city ?? "No destination"}</strong>`);
      placeTooltip(event);
    }

    function hideTooltip() {
      tooltip.classed("is-visible", false);
    }

    const countries = view
      .append("g")
      .attr("class", "map-countries")
      .selectAll("path")
      .data(geoJson.features)
      .join("path")
      .attr("class", (feature) => {
        const city = cityForCountryCode(feature.properties.ISO3_CODE);
        return `map-country${city ? " has-city" : ""}`;
      })
      .attr("d", path)
      .attr("tabindex", (feature) => (cityForCountryCode(feature.properties.ISO3_CODE) ? 0 : null))
      .attr("role", (feature) => (cityForCountryCode(feature.properties.ISO3_CODE) ? "button" : null))
      .attr("aria-label", (feature) => {
        const city = cityForCountryCode(feature.properties.ISO3_CODE);
        return city ? `${feature.properties.NAME_ENGL}: view ${city}` : feature.properties.NAME_ENGL;
      })
      .on("mouseenter", (event, feature) => {
        const city = cityForCountryCode(feature.properties.ISO3_CODE);
        showTooltip(event, feature.properties.NAME_ENGL, city);
        if (city) d3.select(event.currentTarget).classed("is-hovered", true);
      })
      .on("mousemove", (event) => placeTooltip(event))
      .on("mouseleave", (event) => {
        hideTooltip();
        d3.select(event.currentTarget).classed("is-hovered", false);
      })
      .on("click", (event, feature) => {
        const city = cityForCountryCode(feature.properties.ISO3_CODE);
        if (city) selectRef.current?.(city);
      })
      .on("keydown", (event, feature) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        const city = cityForCountryCode(feature.properties.ISO3_CODE);
        if (city) selectRef.current?.(city);
      });

    const cityEntries = Object.entries(CITY_META)
      .map(([city, meta]) => ({ city, meta, point: projection(meta.coordinates) }))
      .filter((entry) => entry.point);

    const markers = view
      .append("g")
      .attr("class", "map-markers")
      .selectAll("g")
      .data(cityEntries)
      .join("g")
      .attr("class", "map-marker")
      .attr("transform", (entry) => `translate(${entry.point[0]},${entry.point[1]})`)
      .attr("tabindex", 0)
      .attr("role", "button")
      .attr("aria-label", (entry) => `Select ${entry.city}, ${entry.meta.country}`)
      .on("mouseenter", (event, entry) => showTooltip(event, entry.meta.country, entry.city))
      .on("mousemove", (event) => placeTooltip(event))
      .on("mouseleave", hideTooltip)
      .on("focus", (event, entry) => {
        const bounds = element.getBoundingClientRect();
        showTooltip(event, entry.meta.country, entry.city);
        tooltip.style("left", "16px").style("top", `${bounds.height - 76}px`);
      })
      .on("blur", hideTooltip)
      .on("click", (event, entry) => {
        event.stopPropagation();
        selectRef.current?.(entry.city);
      })
      .on("keydown", (event, entry) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        selectRef.current?.(entry.city);
      });

    markers.append("circle").attr("class", "map-halo").attr("r", 13);
    markers.append("circle").attr("class", "map-dot").attr("r", 4.5);

    markers
      .append("text")
      .attr("class", "map-label")
      .attr("text-anchor", (entry) => (entry.meta.labelDx < 0 ? "end" : "start"))
      .text((entry) => entry.city);

    /**
     * City labels: about 13px on screen at normal zoom, growing as the user zooms in
     * (by the square root of the zoom, so 3x zoom gives about 22px), on any screen size.
     * The map is drawn in a 960-unit-wide picture that the browser shrinks to fit, so the
     * size is converted from screen pixels to map units first. The label's distance from
     * its dot grows with the text, so bigger names never cover the dot.
     */
    const labels = markers.selectAll(".map-label");
    let zoomLevel = 1;
    function sizeLabels() {
      const unitsPerPixel = width / Math.max(element.clientWidth, 1);
      const screenPx = 13 * Math.sqrt(zoomLevel);
      const size = (screenPx * unitsPerPixel) / zoomLevel; // map units inside the zoomed group
      const gap = size / 10;                               // offsets were designed for 10-unit text
      labels
        .style("font-size", `${size}px`)
        .style("stroke-width", size / 4)
        .attr("x", (entry) => entry.meta.labelDx * gap)
        .attr("y", (entry) => entry.meta.labelDy * gap);
    }
    sizeLabels();
    const resizeLabels = new ResizeObserver(sizeLabels);
    resizeLabels.observe(element);

    function paint(selected) {
      countries.classed("is-selected", (feature) => cityForCountryCode(feature.properties.ISO3_CODE) === selected);
      markers.classed("is-selected", (entry) => entry.city === selected);
    }
    paintRef.current = paint;
    paint(selectedRef.current);

    const zoom = d3
      .zoom()
      .scaleExtent([1, 6])
      .extent([
        [0, 0],
        [width, height],
      ])
      // A little slack around the map so a city near the edge can still be moved
      // clear of the chart card when the view is zoomed onto it.
      .translateExtent([
        [-width * 0.25, -height * 0.25],
        [width * 1.25, height * 1.25],
      ])
      .on("zoom", (event) => {
        const k = event.transform.k;
        view.attr("transform", event.transform);
        view.selectAll(".map-country").style("stroke-width", 0.9 / k);
        view.selectAll(".map-dot").attr("r", 4.5 / k);
        view.selectAll(".map-halo").attr("r", 13 / k);
        zoomLevel = k;
        sizeLabels();
        // Zoomed in, there is room to show every city name, not only the selected one.
        svg.classed("is-zoomed", k >= 1.8);
        hideTooltip();
      });

    svg.call(zoom).on("dblclick.zoom", null);

    controls.current = {
      zoomIn: () => svg.transition().duration(450).call(zoom.scaleBy, 1.5),
      zoomOut: () => svg.transition().duration(450).call(zoom.scaleBy, 1 / 1.5),
      reset: () => {
        focused.current = false;
        svg.transition().duration(550).call(zoom.transform, d3.zoomIdentity);
      },
      /** Fly to a city, placing it at `anchor` (fractions of the map width/height). */
      focus: (city, anchor) => {
        const entry = cityEntries.find((item) => item.city === city);
        if (!entry) return;
        const [px, py] = entry.point;
        const target = d3.zoomIdentity
          .translate(anchor.x * width - FOCUS_SCALE * px, anchor.y * height - FOCUS_SCALE * py)
          .scale(FOCUS_SCALE);
        focused.current = true;
        svg.transition().duration(900).ease(d3.easeCubicInOut).call(zoom.transform, target);
      },
    };

    return () => {
      resizeLabels.disconnect();
      d3.select(element).selectAll("*").remove();
      paintRef.current = () => {};
      controls.current = null;
    };
  }, [geoJson]);

  useEffect(() => {
    paintRef.current(selectedCity);
    // Zoom onto a city the user chooses (not the automatic first selection on page load).
    if (previousCity.current && selectedCity && selectedCity !== previousCity.current) {
      controls.current?.focus(selectedCity, focusAnchor);
    }
    previousCity.current = selectedCity;
  }, [selectedCity]); // eslint-disable-line react-hooks/exhaustive-deps

  // When the chart card opens or closes, move a zoomed-in city out from under it.
  useEffect(() => {
    if (focused.current && selectedCity) controls.current?.focus(selectedCity, focusAnchor);
  }, [focusAnchor.x, focusAnchor.y]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="map-shell">
      <div className="map-stage" ref={host} />
      <div className="map-controls" aria-label="Map zoom controls">
        <button type="button" onClick={() => controls.current?.zoomIn()} aria-label="Zoom in">+</button>
        <button type="button" onClick={() => controls.current?.zoomOut()} aria-label="Zoom out">−</button>
        <button type="button" className="map-reset" onClick={() => controls.current?.reset()}>Reset</button>
      </div>
      <p className="map-hint">Click a country or dot to change destination · scroll to zoom</p>
    </div>
  );
}
