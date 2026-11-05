/**
 * Editorial metadata for the 15 Assignment 2 destinations.
 *
 * `countryCode` matches the ISO3_CODE property in the filtered Eurostat
 * GeoJSON, so a country shape can always resolve to its destination.
 * `coordinates` are only used to place markers on the D3 map.
 */
export const CITY_META = {
  Amsterdam: {
    country: "Netherlands",
    countryCode: "NLD",
    capital: "Amsterdam",
    flag: "nl",
    coordinates: [4.9041, 52.3676],
    labelDx: 9,
    labelDy: -9,
    note: "Canal belts, gabled facades and a cool North Sea breeze.",
  },
  Athens: {
    country: "Greece",
    countryCode: "GRC",
    capital: "Athens",
    flag: "gr",
    coordinates: [23.7275, 37.9838],
    labelDx: 9,
    labelDy: 12,
    note: "Sun-baked ruins and long, bright Mediterranean evenings.",
  },
  Berlin: {
    country: "Germany",
    countryCode: "DEU",
    capital: "Berlin",
    flag: "de",
    coordinates: [13.405, 52.52],
    labelDx: 9,
    labelDy: -9,
    note: "Museum islands, wide boulevards and a brisk continental pulse.",
  },
  Istanbul: {
    country: "Türkiye",
    countryCode: "TUR",
    capital: "Ankara",
    flag: "tr",
    coordinates: [28.9784, 41.0082],
    labelDx: -9,
    labelDy: 12,
    note: "Two continents, ferries and a warm Bosphorus haze.",
  },
  Lisbon: {
    country: "Portugal",
    countryCode: "PRT",
    capital: "Lisbon",
    flag: "pt",
    coordinates: [-9.1393, 38.7223],
    labelDx: -9,
    labelDy: 12,
    note: "Tiled hills, Atlantic light and a soft, mild winter.",
  },
  London: {
    country: "United Kingdom",
    countryCode: "GBR",
    capital: "London",
    flag: "gb",
    coordinates: [-0.1276, 51.5072],
    labelDx: -9,
    labelDy: -9,
    note: "Royal parks, grey skies and the occasional perfect afternoon.",
  },
  Madrid: {
    country: "Spain",
    countryCode: "ESP",
    capital: "Madrid",
    flag: "es",
    coordinates: [-3.7038, 40.4168],
    labelDx: -9,
    labelDy: 12,
    note: "High-altitude sun, late dinners and dry, cloudless heat.",
  },
  Paris: {
    country: "France",
    countryCode: "FRA",
    capital: "Paris",
    flag: "fr",
    coordinates: [2.3522, 48.8566],
    labelDx: 9,
    labelDy: -9,
    note: "Boulevard cafés and a climate made for long walks.",
  },
  Prague: {
    country: "Czechia",
    countryCode: "CZE",
    capital: "Prague",
    flag: "cz",
    coordinates: [14.4378, 50.0755],
    labelDx: -9,
    labelDy: -9,
    note: "Copper rooftops and crisp, continental mornings.",
  },
  Rome: {
    country: "Italy",
    countryCode: "ITA",
    capital: "Rome",
    flag: "it",
    coordinates: [12.4964, 41.9028],
    labelDx: 9,
    labelDy: 12,
    note: "Layered history under a reliably golden sun.",
  },
  Stockholm: {
    country: "Sweden",
    countryCode: "SWE",
    capital: "Stockholm",
    flag: "se",
    coordinates: [18.0686, 59.3293],
    labelDx: 9,
    labelDy: -9,
    note: "Water, islands and a cool Baltic summer.",
  },
  Vienna: {
    country: "Austria",
    countryCode: "AUT",
    capital: "Vienna",
    flag: "at",
    coordinates: [16.3738, 48.2082],
    labelDx: 9,
    labelDy: 12,
    note: "Imperial squares and a temperate Danube lilt.",
  },
  Warsaw: {
    country: "Poland",
    countryCode: "POL",
    capital: "Warsaw",
    flag: "pl",
    coordinates: [21.0122, 52.2297],
    labelDx: 9,
    labelDy: -9,
    note: "Rebuilt elegance and a proper four-season rhythm.",
  },
  Zagreb: {
    country: "Croatia",
    countryCode: "HRV",
    capital: "Zagreb",
    flag: "hr",
    coordinates: [15.9819, 45.815],
    labelDx: 9,
    labelDy: 12,
    note: "Austro-Hungarian streets and warm Balkan summers.",
  },
  Zurich: {
    country: "Switzerland",
    countryCode: "CHE",
    capital: "Bern",
    flag: "ch",
    coordinates: [8.5417, 47.3769],
    labelDx: -9,
    labelDy: 12,
    note: "Lakeside calm beneath Alpine weather fronts.",
  },
};

export const CITY_NAMES = Object.keys(CITY_META).sort((a, b) => a.localeCompare(b));

const COUNTRY_TO_CITY = Object.fromEntries(
  Object.entries(CITY_META).map(([city, meta]) => [meta.countryCode, city])
);

/** Resolve a GeoJSON ISO3 code (e.g. "ITA") to the destination it represents. */
export function cityForCountryCode(code) {
  return COUNTRY_TO_CITY[code] ?? null;
}

/** Capital wording avoids "Rome is the capital of Rome". */
export function capitalLabel(meta) {
  return meta.capital === meta.city ? "Capital city" : `${meta.capital} is the capital`;
}
const IMAGE_BASE = `${import.meta.env.BASE_URL}images`;

export function cityImage(city) {
  const file = city.toLowerCase().replace(/\s+/g, "-");
  return `${IMAGE_BASE}/${file}.jpg`;
}
