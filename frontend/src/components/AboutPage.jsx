/**
 * About page (#/about).
 *
 * A short, readable write-up of the project: the problem, how the system works,
 * the three Assignment 2 models (with their test results), the Holiday Climate Index,
 * data sources and the team. All content is static text.
 */
import React from "react";

/** Steps from raw data to the website, shown as a simple numbered flow. */
const PIPELINE = [
  { title: "Data", text: "Hourly ERA5-Land weather (2016–2025) for 15 cities, plus Eurostat tourism statistics." },
  { title: "Processing", text: "KNIME and Python turn 1.3 million hourly rows into 1,800 monthly travel-weather features, including a daily comfort score (HCI)." },
  { title: "Models", text: "Three scikit-learn models trained in Assignment 2: regression, classification and clustering." },
  { title: "Web app", text: "FastAPI runs the models on the server; React and D3 show the results; Open-Meteo adds live conditions." },
];

/** The three Assignment 2 models. Results are on the 2024–2025 test years (time-based 80/20 split). */
const MODELS = [
  {
    letter: "A",
    name: "Regression",
    algorithm: "Random Forest",
    question: "What weather should I expect?",
    text: "Predicts the average daily high temperature for a city and month, from the month (as sin/cos) and the city.",
    results: [["R²", "0.96"], ["MAE", "1.19 °C"]],
  },
  {
    letter: "B",
    name: "Classification",
    algorithm: "Logistic Regression (tuned, C = 10)",
    question: "Is this a good month to go?",
    text: "Labels a month Ideal, Moderate or Unfavourable from its weather. Labels were built from the HCI comfort score and Eurostat travel demand.",
    results: [["Accuracy", "0.96"], ["Macro F1", "0.91"]],
  },
  {
    letter: "C",
    name: "Clustering",
    algorithm: "K-Means (k = 3)",
    question: "What does it feel like?",
    text: "Groups every city-month by daily high, rainy days, humidity and sunshine into three climate characters: hot, dry & sunny; mild & changeable; cold, damp & dark.",
    results: [["Silhouette", "0.42"], ["Groups", "3"]],
  },
];

/** Data sources, each linked to where the data can be downloaded or read about. */
const SOURCES = [
  { name: "ERA5-Land", url: "https://cds.climate.copernicus.eu/datasets/reanalysis-era5-land?tab=download", text: "hourly reanalysis, 2016–2025 (Copernicus Climate Change Service)" },
  { name: "Eurostat tour_occ_nim", url: "https://doi.org/10.2908/TOUR_OCC_NIM", text: "— nights spent at tourist accommodation" },
  { name: "Eurostat GISCO", url: "https://ec.europa.eu/eurostat/web/gisco/geodata/administrative-units/countries", text: "country boundaries (1:60M) for the map" },
  { name: "Open-Meteo", url: "https://open-meteo.com/", text: "forecast API for live conditions" },
];

/** The four developers and their roles. */
const TEAM = [
  { name: "Phyo Khant Kyaw", role: "Project lead · Data & machine learning", tasks: "Project coordination, the three Assignment 2 models, feature engineering and tuning" },
  { name: "Bryan Mok Heng Yao", role: "Front-end developer", tasks: "React interface, planner, Map & charts page and D3 visualisations" },
  { name: "Jonathan Too Kim Ghee", role: "Back-end & API developer", tasks: "FastAPI routes, model integration, validation and error handling" },
  { name: "Aydan Pan Jien-Yeo", role: "Data processing, testing & documentation", tasks: "Data processing, testing, README and report" },
];

/** First letters of a name, for the avatar circle. */
const initials = name => name.split(" ").map(part => part[0]).slice(0, 2).join("");

export default function AboutPage() {
  return (
    <div className="about">
      {/* ---- Introduction */}
      <section className="section about-intro">
        <header className="section-head">
          <p className="micro"><span>About</span>The project</p>
          <div className="section-head-row">
            <h1 className="section-title">Weather data,<br /><em>read for travellers.</em></h1>
            <p className="section-sub">
              Choosing when to visit a city usually means guessing from a few average temperatures.
              EuroCast uses ten years of measured weather and three machine-learning models to show what a
              month really feels like — and whether it is a good time to go.
            </p>
          </div>
        </header>

        <ol className="pipeline">
          {PIPELINE.map((step, index) => (
            <li key={step.title}>
              <span className="pipeline-index">{String(index + 1).padStart(2, "0")}</span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ---- Models */}
      <section className="section">
        <header className="section-head">
          <p className="micro"><span>01</span>The models</p>
          <div className="section-head-row">
            <h2 className="section-title">Three models.<br /><em>Three questions.</em></h2>
            <p className="section-sub">
              Trained in Assignment 2 on 2016–2023 and tested on 2024–2025. The API rebuilds the same inputs,
              so the browser only ever receives predictions.
            </p>
          </div>
        </header>
        <div className="method-grid about-models">
          {MODELS.map(model => (
            <article key={model.name}>
              <span className="method-index">{model.letter}</span>
              <h3>{model.name}</h3>
              <p className="about-question">{model.question}</p>
              <p>{model.text}</p>
              <dl className="about-results">
                {model.results.map(([label, value]) => (
                  <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
                ))}
              </dl>
              <span className="method-tag">{model.algorithm}</span>
            </article>
          ))}
        </div>
      </section>

      {/* ---- Holiday Climate Index */}
      <section className="section">
        <div className="about-hci">
          <div>
            <p className="micro"><span>02</span>Comfort score</p>
            <h2 className="section-title">The Holiday <em>Climate Index</em></h2>
          </div>
          <div className="about-hci-text">
            <p>
              Travel suitability is based on the <b>Holiday Climate Index (HCI)</b>, developed by Daniel Scott and
              colleagues to measure how pleasant the weather is for city sightseeing. It combines thermal comfort
              (temperature and humidity), rain and wind into a score from 0 to 100.
            </p>
            <p>
              We use the HCI:Urban version. Our data has no cloud cover, so that part is left out and the score is
              rescaled to 0–100. Below 60 is poor, 60–79 is acceptable and 80 or above is very good.
            </p>
            <p className="about-cite">
              Scott, D., Rutty, M., Amelung, B. and Tang, M. (2016) ‘An inter-comparison of the Holiday Climate
              Index (HCI) and the Tourism Climate Index (TCI) in Europe’, <i>Atmosphere</i>, 7(6), 80.{" "}
              <a href="https://doi.org/10.3390/atmos7060080" target="_blank" rel="noreferrer">doi:10.3390/atmos7060080</a>
            </p>
          </div>
        </div>
      </section>

      {/* ---- Data and tools */}
      <section className="section">
        <header className="section-head">
          <p className="micro"><span>03</span>Data &amp; tools</p>
        </header>
        <div className="about-columns">
          <div>
            <h3>Data sources</h3>
            <ul>
              {SOURCES.map(source => (
                <li key={source.name}>
                  <a href={source.url} target="_blank" rel="noreferrer"><b>{source.name}</b></a> {source.text}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3>Built with</h3>
            <ul>
              <li><b>React</b> + Vite for the website, <b>D3.js</b> for every chart and the map</li>
              <li><b>FastAPI</b> for the API, with Pydantic validation</li>
              <li><b>scikit-learn</b>, pandas and NumPy for the models</li>
              <li><b>KNIME</b> and Python for data processing</li>
            </ul>
          </div>
        </div>
      </section>

      {/* ---- Team */}
      <section className="section">
        <header className="section-head">
          <p className="micro"><span>04</span>The team</p>
          <div className="section-head-row">
            <h2 className="section-title">Four developers,<br /><em>one forecast.</em></h2>
            <p className="section-sub">COS30049 Computing Technology Innovation Project.</p>
          </div>
        </header>
        <div className="team-grid">
          {TEAM.map(member => (
            <article key={member.name} className="team-card">
              <span className="team-avatar" aria-hidden="true">{initials(member.name)}</span>
              <h3>{member.name}</h3>
              <p className="team-role">{member.role}</p>
              <p>{member.tasks}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
