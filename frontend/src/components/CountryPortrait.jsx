import React, { useEffect, useState } from "react";
import { capitalLabel } from "../data/countries";

export default function CountryPortrait({ meta, image, caption, loading, failed }) {
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    setBroken(false);
  }, [image]);

  if (!meta) return null;

  const hasImage = Boolean(image) && !broken;

  return (
    <figure className={`portrait${loading ? " is-loading" : ""}`}>
      <div className="portrait-frame">
        {hasImage ? (
          <img
            className="portrait-image"
            src={image}
            alt={`${meta.city}, ${meta.country}`}
            loading="eager"
            onError={() => setBroken(true)}
          />
        ) : (
          <div className="portrait-empty" aria-hidden="true">
            <span>{meta.country.slice(0, 2).toUpperCase()}</span>
          </div>
        )}

        <span className="portrait-country-tag">{meta.country}</span>

        <figcaption className="portrait-caption">
          <div>
            <p className="micro">Selected country</p>
            <h2>{meta.country}</h2>
            <p className="portrait-sub">
              {meta.city} · {capitalLabel(meta)}
            </p>
          </div>
          <img
            className="portrait-flag"
            src={`https://flagcdn.com/w160/${meta.flag}.png`}
            alt={`${meta.country} flag`}
            width="56"
            height="38"
            loading="lazy"
          />
        </figcaption>
      </div>

      <figcaption className="portrait-credit">
        <span>{broken || failed ? meta.note : caption || meta.note}</span>
        <a href="https://www.istockphoto.com/" target="_blank" rel="noreferrer">
          Imagery · iStock
        </a>
      </figcaption>
    </figure>
  );
}