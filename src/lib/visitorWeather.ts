import type { WeatherKind } from "../data/projects";

export type SumiLandmarkKind =
  | "tokyo"
  | "paris"
  | "shanghai"
  | "singapore"
  | "hong-kong"
  | "beijing"
  | "frankfurt"
  | "us-west"
  | "shanshui";

export interface VisitorWeatherData {
  city: string;
  countryCode: string;
  lat: number;
  lng: number;
  tempC: number;
  highC: number;
  lowC: number;
  humidity: number;
  windKmh: number;
  weatherKind: WeatherKind;
  weatherLabel: string;
  weatherLabelZh: string;
  landmark: SumiLandmarkKind;
  isLive: boolean;
}

const CACHE_KEY = "mango_atlas_visitor_weather_v1";
const CACHE_TTL_MS = 15 * 60 * 1000;

export const DEFAULT_VISITOR_WEATHER: VisitorWeatherData = {
  city: "TOKYO",
  countryCode: "JP",
  lat: 35.6762,
  lng: 139.6503,
  tempC: 14,
  highC: 18,
  lowC: 10,
  humidity: 62,
  windKmh: 11,
  weatherKind: "cloudy",
  weatherLabel: "Cloudy",
  weatherLabelZh: "疏云",
  landmark: "tokyo",
  isLive: false,
};

export function mapWmoWeatherCode(code: number): {
  weatherKind: WeatherKind;
  labelEn: string;
  labelZh: string;
} {
  if (code === 0) {
    return { weatherKind: "breeze", labelEn: "Clear", labelZh: "晴朗" };
  }
  if (code >= 1 && code <= 3) {
    return { weatherKind: "cloudy", labelEn: "Cloudy", labelZh: "疏云" };
  }
  if (code === 45 || code === 48) {
    return { weatherKind: "mist", labelEn: "Ink Mist", labelZh: "烟岚" };
  }
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return { weatherKind: "rain", labelEn: "Ink Rain", labelZh: "细雨" };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return { weatherKind: "mist", labelEn: "Light Snow", labelZh: "飞雪" };
  }
  if (code >= 95 && code <= 99) {
    return { weatherKind: "rain", labelEn: "Storm", labelZh: "骤雨" };
  }
  return { weatherKind: "cloudy", labelEn: "Cloudy", labelZh: "疏云" };
}

export function resolveCityLandmark(
  city: string,
  countryCode: string
): SumiLandmarkKind {
  const c = city.trim().toLowerCase();
  const cc = countryCode.trim().toUpperCase();

  if (c.includes("tokyo") || c.includes("osaka") || c.includes("kyoto") || cc === "JP") {
    return "tokyo";
  }
  if (
    c.includes("shanghai") ||
    c.includes("hangzhou") ||
    c.includes("suzhou") ||
    c.includes("nanjing")
  ) {
    return "shanghai";
  }
  if (c.includes("singapore") || cc === "SG") {
    return "singapore";
  }
  if (
    c.includes("hong kong") ||
    c.includes("hongkong") ||
    c.includes("macau") ||
    c.includes("shenzhen") ||
    c.includes("guangzhou") ||
    cc === "HK"
  ) {
    return "hong-kong";
  }
  if (c.includes("beijing") || c.includes("peking") || c.includes("tianjin")) {
    return "beijing";
  }
  if (
    c.includes("paris") ||
    c.includes("lyon") ||
    c.includes("marseille") ||
    cc === "FR"
  ) {
    return "paris";
  }
  if (
    c.includes("frankfurt") ||
    c.includes("berlin") ||
    c.includes("munich") ||
    c.includes("amsterdam") ||
    c.includes("london") ||
    cc === "DE" ||
    cc === "NL" ||
    cc === "GB"
  ) {
    return "frankfurt";
  }
  if (
    c.includes("san francisco") ||
    c.includes("seattle") ||
    c.includes("portland") ||
    c.includes("los angeles") ||
    c.includes("chicago") ||
    c.includes("new york") ||
    c.includes("oregon") ||
    cc === "US"
  ) {
    return "us-west";
  }
  return "shanshui";
}

async function fetchJsonWithTimeout(
  url: string,
  timeoutMs: number,
  outerSignal?: AbortSignal
): Promise<unknown> {
  const ctrl = new AbortController();
  const onOuterAbort = () => ctrl.abort();
  if (outerSignal) {
    if (outerSignal.aborted) {
      ctrl.abort();
    } else {
      outerSignal.addEventListener("abort", onOuterAbort, { once: true });
    }
  }
  const timer = globalThis.setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    globalThis.clearTimeout(timer);
    outerSignal?.removeEventListener("abort", onOuterAbort);
  }
}

interface GeoCoords {
  city: string;
  countryCode: string;
  lat: number;
  lng: number;
}

async function detectVisitorCoords(signal?: AbortSignal): Promise<GeoCoords | null> {
  // Primary: GeoJS (CORS-friendly, zero key)
  try {
    const data = (await fetchJsonWithTimeout(
      "https://get.geojs.io/v1/ip/geo.json",
      4200,
      signal
    )) as Record<string, unknown>;
    const lat = Number(data?.latitude);
    const lng = Number(data?.longitude);
    const city = typeof data?.city === "string" && data.city.trim() ? data.city.trim() : "";
    const countryCode =
      typeof data?.country_code === "string" ? data.country_code.trim() : "";
    if (Number.isFinite(lat) && Number.isFinite(lng) && (city || countryCode)) {
      return { city: city || countryCode, countryCode, lat, lng };
    }
  } catch {
    if (signal?.aborted) return null;
  }

  // Fallback: ipwho.is (CORS-friendly, zero key)
  try {
    const data = (await fetchJsonWithTimeout(
      "https://ipwho.is/",
      4200,
      signal
    )) as Record<string, unknown>;
    if (data?.success !== false) {
      const lat = Number(data?.latitude);
      const lng = Number(data?.longitude);
      const city = typeof data?.city === "string" && data.city.trim() ? data.city.trim() : "";
      const countryCode =
        typeof data?.country_code === "string" ? data.country_code.trim() : "";
      if (Number.isFinite(lat) && Number.isFinite(lng) && (city || countryCode)) {
        return { city: city || countryCode, countryCode, lat, lng };
      }
    }
  } catch {
    return null;
  }

  return null;
}

function readCachedWeather(): VisitorWeatherData | null {
  try {
    if (typeof sessionStorage === "undefined") return null;
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { ts?: number; data?: VisitorWeatherData };
    if (
      typeof parsed?.ts === "number" &&
      Date.now() - parsed.ts < CACHE_TTL_MS &&
      parsed.data?.city
    ) {
      return parsed.data;
    }
  } catch {
    // Ignore storage access restrictions
  }
  return null;
}

function writeCachedWeather(data: VisitorWeatherData): void {
  try {
    if (typeof sessionStorage === "undefined") return;
    sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data }));
  } catch {
    // Ignore storage quota or disabled sessionStorage
  }
}

/**
 * Fetches privacy-safe visitor geolocation (city & coords only, zero raw IP retained)
 * combined with live Open-Meteo current & daily temperature forecast.
 * Fails silently and returns `null` if offline or blocked.
 */
export async function fetchVisitorWeather(
  signal?: AbortSignal
): Promise<VisitorWeatherData | null> {
  const cached = readCachedWeather();
  if (cached) return cached;

  const geo = await detectVisitorCoords(signal);
  if (!geo || signal?.aborted) return null;

  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(
        geo.lat.toFixed(4)
      )}&longitude=${encodeURIComponent(geo.lng.toFixed(4))}` +
      "&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m" +
      "&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1";

    const meteo = (await fetchJsonWithTimeout(url, 4500, signal)) as {
      current?: {
        temperature_2m?: number;
        relative_humidity_2m?: number;
        weather_code?: number;
        wind_speed_10m?: number;
      };
      daily?: {
        temperature_2m_max?: number[];
        temperature_2m_min?: number[];
      };
    };

    const tempRaw = meteo?.current?.temperature_2m;
    if (typeof tempRaw !== "number" || !Number.isFinite(tempRaw)) return null;

    const code = Number(meteo.current?.weather_code ?? 1);
    const mapped = mapWmoWeatherCode(code);
    const tempC = Math.round(tempRaw);
    const highRaw = meteo?.daily?.temperature_2m_max?.[0];
    const lowRaw = meteo?.daily?.temperature_2m_min?.[0];
    const highC =
      typeof highRaw === "number" && Number.isFinite(highRaw)
        ? Math.round(highRaw)
        : tempC + 3;
    const lowC =
      typeof lowRaw === "number" && Number.isFinite(lowRaw)
        ? Math.round(lowRaw)
        : tempC - 3;

    const result: VisitorWeatherData = {
      city: geo.city.toUpperCase(),
      countryCode: geo.countryCode,
      lat: geo.lat,
      lng: geo.lng,
      tempC,
      highC,
      lowC,
      humidity: Math.round(Number(meteo.current?.relative_humidity_2m ?? 60)),
      windKmh: Math.round(Number(meteo.current?.wind_speed_10m ?? 10)),
      weatherKind: mapped.weatherKind,
      weatherLabel: mapped.labelEn,
      weatherLabelZh: mapped.labelZh,
      landmark: resolveCityLandmark(geo.city, geo.countryCode),
      isLive: true,
    };

    writeCachedWeather(result);
    return result;
  } catch {
    return null;
  }
}
