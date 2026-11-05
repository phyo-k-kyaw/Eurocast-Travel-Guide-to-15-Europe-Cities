import { CITY_META, cityImage } from "../data/countries";

export default function useCountryImage(city) {
  const meta = CITY_META[city];

  return {
    meta,
    image: meta ? cityImage(city) : "",
    caption: meta?.note ?? "",
    loading: false,
    failed: false,
  };
}