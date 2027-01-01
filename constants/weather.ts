// Weather for the FRESH app — Open-Meteo current conditions
// (the original app's source: free, no key), fetched at most
// once per 15 minutes by the nav store, never on the driving
// loop. Plus a small sunrise/sunset calc so "night" follows
// the sun where the truck actually is, not a clock guess.

import type { Coord } from './geo';

export interface CurrentWeather {
  tempF: number;
  label: string;
  code: number;
  fetchedAt: number;
}

const CODE_LABELS: Record<number, string> = {
  0: 'Clear',
  1: 'Mostly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Fog',
  48: 'Fog',
  51: 'Drizzle',
  53: 'Drizzle',
  55: 'Drizzle',
  56: 'Freezing drizzle',
  57: 'Freezing drizzle',
  61: 'Rain',
  63: 'Rain',
  65: 'Heavy rain',
  66: 'Freezing rain',
  67: 'Freezing rain',
  71: 'Snow',
  73: 'Snow',
  75: 'Heavy snow',
  77: 'Snow',
  80: 'Showers',
  81: 'Showers',
  82: 'Heavy showers',
  85: 'Snow showers',
  86: 'Snow showers',
  95: 'Thunderstorm',
  96: 'Thunderstorm',
  99: 'Thunderstorm',
};

export type PrecipKind = 'rain' | 'snow';

/**
 * Phase 3: which animated overlay (if any) a weather code
 * earns. Rain family = drizzle, rain, freezing rain,
 * showers, thunderstorms; snow family = snowfall + snow
 * showers. Everything else (clear, cloudy, fog) = no
 * overlay — the screen shows the weather that IS, nothing
 * it isn't.
 */
export function precipKind(code: number): PrecipKind | null {
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'snow';
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99].includes(code)) {
    return 'rain';
  }
  return null;
}

export async function fetchWeather(pos: Coord): Promise<CurrentWeather | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    let resp: Response;
    try {
      resp = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${pos.latitude.toFixed(4)}&longitude=${pos.longitude.toFixed(4)}&current=temperature_2m,weather_code&temperature_unit=fahrenheit&timezone=auto`,
        { signal: controller.signal },
      );
    } finally {
      clearTimeout(timer);
    }
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      current?: { temperature_2m?: number; weather_code?: number };
    };
    const temp = data.current?.temperature_2m;
    const code = data.current?.weather_code;
    if (temp == null || code == null) return null;
    return {
      tempF: Math.round(temp),
      label: CODE_LABELS[code] ?? '—',
      code,
      fetchedAt: Date.now(),
    };
  } catch {
    return null;
  }
}

/** NOAA-approximation sunrise/sunset (local Date objects) for a place/day. */
export function sunTimes(pos: Coord, day: Date): { sunrise: Date; sunset: Date } {
  const lat = pos.latitude;
  const lng = pos.longitude;
  const start = new Date(day.getFullYear(), 0, 0);
  const doy = Math.floor((day.getTime() - start.getTime()) / 86400000);
  const lngHour = lng / 15;
  const calc = (isRise: boolean): Date => {
    const t = doy + ((isRise ? 6 : 18) - lngHour) / 24;
    const M = 0.9856 * t - 3.289;
    let L = M + 1.916 * Math.sin((M * Math.PI) / 180) + 0.02 * Math.sin((2 * M * Math.PI) / 180) + 282.634;
    L = ((L % 360) + 360) % 360;
    let RA = (Math.atan(0.91764 * Math.tan((L * Math.PI) / 180)) * 180) / Math.PI;
    RA = ((RA % 360) + 360) % 360;
    RA += Math.floor(L / 90) * 90 - Math.floor(RA / 90) * 90;
    RA /= 15;
    const sinDec = 0.39782 * Math.sin((L * Math.PI) / 180);
    const cosDec = Math.cos(Math.asin(sinDec));
    const cosH =
      (Math.cos((90.833 * Math.PI) / 180) - sinDec * Math.sin((lat * Math.PI) / 180)) /
      (cosDec * Math.cos((lat * Math.PI) / 180));
    let H: number;
    if (cosH > 1) H = 0; // sun never rises — treat as midnight sun boundary
    else if (cosH < -1) H = 180;
    else {
      H = isRise ? 360 - (Math.acos(cosH) * 180) / Math.PI : (Math.acos(cosH) * 180) / Math.PI;
    }
    H /= 15;
    const T = H + RA - 0.06571 * t - 6.622;
    let UT = T - lngHour;
    UT = ((UT % 24) + 24) % 24;
    const out = new Date(day);
    out.setUTCHours(Math.floor(UT), Math.round((UT - Math.floor(UT)) * 60), 0, 0);
    return out;
  };
  return { sunrise: calc(true), sunset: calc(false) };
}

/** Night = before sunrise or after sunset at the truck's position. */
export function isNight(pos: Coord, now: Date): boolean {
  const { sunrise, sunset } = sunTimes(pos, now);
  return now < sunrise || now >= sunset;
}
