/**
 * CitySearchSelect — a "type to search, then pick" city field for the Planner.
 *
 * - Typing filters the 15 cities by city or country name (e.g. "spa" finds Madrid).
 * - The user must pick a result (click, or arrow keys + Enter), so a typo can never
 *   become the selected city. If nothing matches, the list says "No results".
 * - Leaving the field without picking puts back the last valid city.
 * Built as an accessible combobox (works with keyboard and screen readers).
 */
import React, { useId, useMemo, useRef, useState } from "react";
import { CITY_META } from "../data/countries";

export default function CitySearchSelect({ value, onChange, options, disabled = false, labelledBy }) {
  const [query, setQuery] = useState("");      // what the user has typed
  const [open, setOpen] = useState(false);     // is the results list showing?
  const [typing, setTyping] = useState(false); // has the user typed since opening?
  const [active, setActive] = useState(0);     // highlighted result (keyboard)
  const listId = useId();
  const listRef = useRef(null);

  // Results: everything until the user types, then cities whose city or country name matches.
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!typing || !q) return options;
    return options.filter(city =>
      city.toLowerCase().includes(q) || (CITY_META[city]?.country ?? "").toLowerCase().includes(q));
  }, [options, query, typing]);

  /** Open the list with the current city shown and highlighted. */
  function openList() {
    setQuery(value);
    setTyping(false);
    setActive(Math.max(0, options.indexOf(value)));
    setOpen(true);
  }

  /** Close without changing the selection (puts the last valid city back). */
  function closeList() {
    setOpen(false);
    setTyping(false);
  }

  /** Choose a city from the results. */
  function pick(city) {
    onChange(city);
    setQuery(city);
    closeList();
  }

  /** Keep the highlighted result visible while moving with the arrow keys. */
  function highlight(index) {
    setActive(index);
    listRef.current?.children[index]?.scrollIntoView({ block: "nearest" });
  }

  function onKeyDown(event) {
    if (!open && (event.key === "ArrowDown" || event.key === "Enter")) {
      event.preventDefault();
      return openList();
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      highlight(Math.min(active + 1, results.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      highlight(Math.max(active - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault(); // don't submit the form while choosing
      if (results[active]) pick(results[active]);
    } else if (event.key === "Escape") {
      closeList();
    }
    return undefined;
  }

  const activeId = open && results[active] ? `${listId}-${active}` : undefined;

  return (
    <div className="combo">
      <input
        className="combo-input"
        type="text"
        role="combobox"
        aria-labelledby={labelledBy}
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={activeId}
        placeholder="Type a city or country…"
        autoComplete="off"
        spellCheck={false}
        maxLength={40}
        disabled={disabled}
        value={open ? query : value}
        onFocus={event => { openList(); event.target.select(); }}
        onClick={() => { if (!open) openList(); }}
        onBlur={closeList}
        onChange={event => {
          setQuery(event.target.value);
          setTyping(true);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
      />
      <span className="combo-chevron" aria-hidden="true" />

      {open && (
        <ul className="combo-list" id={listId} role="listbox" ref={listRef}>
          {results.length ? results.map((city, index) => (
            <li
              key={city}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={city === value}
              className={`combo-option${index === active ? " is-active" : ""}`}
              // mousedown (not click) so the choice happens before the input loses focus
              onMouseDown={event => { event.preventDefault(); pick(city); }}
              onMouseEnter={() => setActive(index)}
            >
              <span>{city}</span>
              <small>{CITY_META[city]?.country}</small>
            </li>
          )) : (
            <li className="combo-empty" role="option" aria-disabled="true" aria-selected="false">
              No results for “{query.trim()}”
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
