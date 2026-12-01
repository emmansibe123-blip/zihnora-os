export type WeatherConditionKind =
  | 'sun'
  | 'cloud-sun'
  | 'cloud'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'storm';

export interface LiveWeatherData {
  temperatureC: number;
  feelsLikeC: number;
  humidity: number;
  windKmh: number;
  isDay: boolean;
  weatherCode: number;
  kind: WeatherConditionKind;
  labelEn: string;
  labelBn: string;
  cityName: string;
  fetchedAt: number;
}

const WEATHER_CACHE_KEY = 'zihnora_weather_cache_v1';
const CACHE_TTL_MS = 15 * 60 * 1000;

export function mapWmoWeatherCode(code: number): {
  kind: WeatherConditionKind;
  labelEn: string;
  labelBn: string;
} {
  if (code === 0) {
    return { kind: 'sun', labelEn: 'Clear Sky', labelBn: 'পরিষ্কার আকাশ' };
  }
  if (code === 1 || code === 2) {
    return { kind: 'cloud-sun', labelEn: 'Partly Cloudy', labelBn: 'হালকা মেঘলা' };
  }
  if (code === 3) {
    return { kind: 'cloud', labelEn: 'Overcast', labelBn: 'মেঘাচ্ছন্ন' };
  }
  if (code === 45 || code === 48) {
    return { kind: 'fog', labelEn: 'Foggy', labelBn: 'কুয়াশাচ্ছন্ন' };
  }
  if (code >= 51 && code <= 57) {
    return { kind: 'drizzle', labelEn: 'Light Drizzle', labelBn: 'গুঁড়ি গুঁড়ি বৃষ্টি' };
  }
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
    return { kind: 'rain', labelEn: 'Rainy', labelBn: 'বৃষ্টি হচ্ছে' };
  }
  if (code >= 95) {
    return { kind: 'storm', labelEn: 'Thunderstorm', labelBn: 'বজ্রবৃষ্টি' };
  }
  return { kind: 'cloud-sun', labelEn: 'Pleasant', labelBn: 'স্বাভাবিক আবহাওয়া' };
}

export function getCachedWeather(cityName?: string): LiveWeatherData | null {
  try {
    const raw = localStorage.getItem(WEATHER_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LiveWeatherData;
    if (
      typeof parsed?.temperatureC !== 'number' ||
      (cityName && parsed.cityName && parsed.cityName !== cityName)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function fetchLiveWeather(
  latitude: number,
  longitude: number,
  cityName: string,
  forceRefresh = false
): Promise<LiveWeatherData | null> {
  if (!forceRefresh) {
    const cached = getCachedWeather(cityName);
    if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
      return cached;
    }
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return getCachedWeather(cityName);
  }

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(
      latitude
    )}&longitude=${encodeURIComponent(
      longitude
    )}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m&timezone=auto`;

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 7000);
    const res = await fetch(url, { signal: controller.signal });
    window.clearTimeout(timer);

    if (!res.ok) {
      return getCachedWeather(cityName);
    }

    const json = (await res.json()) as {
      current?: {
        temperature_2m?: number;
        relative_humidity_2m?: number;
        apparent_temperature?: number;
        is_day?: number;
        weather_code?: number;
        wind_speed_10m?: number;
      };
    };

    const cur = json.current;
    if (!cur || typeof cur.temperature_2m !== 'number') {
      return getCachedWeather(cityName);
    }

    const code = Number(cur.weather_code ?? 1);
    const mapped = mapWmoWeatherCode(code);
    const data: LiveWeatherData = {
      temperatureC: Math.round(cur.temperature_2m),
      feelsLikeC: Math.round(cur.apparent_temperature ?? cur.temperature_2m),
      humidity: Math.round(cur.relative_humidity_2m ?? 60),
      windKmh: Math.round(cur.wind_speed_10m ?? 6),
      isDay: Number(cur.is_day ?? 1) === 1,
      weatherCode: code,
      kind: mapped.kind,
      labelEn: mapped.labelEn,
      labelBn: mapped.labelBn,
      cityName: cityName || 'Dhaka',
      fetchedAt: Date.now(),
    };

    try {
      localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota issues
    }
    return data;
  } catch {
    return getCachedWeather(cityName);
  }
}

export async function reverseGeocodeCity(latitude: number, longitude: number): Promise<string | null> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return null;
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      latitude
    )}&lon=${encodeURIComponent(longitude)}&zoom=10`;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    window.clearTimeout(timer);
    if (!res.ok) return null;
    const data = (await res.json()) as {
      address?: {
        city?: string;
        town?: string;
        village?: string;
        state_district?: string;
        county?: string;
        state?: string;
        country_code?: string;
      };
    };
    const addr = data.address;
    if (!addr) return null;
    const place =
      addr.city || addr.town || addr.state_district || addr.county || addr.village || addr.state;
    const cc = addr.country_code ? addr.country_code.toUpperCase() : '';
    if (!place) return null;
    return cc ? `${place}, ${cc}` : place;
  } catch {
    return null;
  }
}

export async function detectLocationByIP(): Promise<{
  cityName: string;
  latitude: number;
  longitude: number;
} | null> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return null;
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 4000);
    const res = await fetch('https://get.geojs.io/v1/ip/geo.json', {
      signal: controller.signal,
    });
    window.clearTimeout(timer);
    if (!res.ok) return null;
    const data = (await res.json()) as {
      city?: string;
      region?: string;
      country_code?: string;
      latitude?: string | number;
      longitude?: string | number;
    };
    const lat = Number(data.latitude);
    const lon = Number(data.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    const city = (data.city || data.region || '').trim();
    const cc = (data.country_code || '').trim().toUpperCase();
    const cityName = city ? (cc ? `${city}, ${cc}` : city) : `Local (${lat.toFixed(2)}, ${lon.toFixed(2)})`;
    return { cityName, latitude: lat, longitude: lon };
  } catch {
    return null;
  }
}

