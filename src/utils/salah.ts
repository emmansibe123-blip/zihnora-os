import type { AsrJuristic, SalahMethod, SalahName, SalahSettings } from '../types';

export interface CityPreset {
  id: string;
  name: string;
  nameBn: string;
  latitude: number;
  longitude: number;
  timezoneOffset: number;
}

export const CITY_PRESETS: CityPreset[] = [
  { id: 'dhaka', name: 'Dhaka, BD', nameBn: 'ঢাকা, বাংলাদেশ', latitude: 23.8103, longitude: 90.4125, timezoneOffset: 6 },
  { id: 'chattogram', name: 'Chattogram, BD', nameBn: 'চট্টগ্রাম, বাংলাদেশ', latitude: 22.3569, longitude: 91.7832, timezoneOffset: 6 },
  { id: 'sylhet', name: 'Sylhet, BD', nameBn: 'সিলেট, বাংলাদেশ', latitude: 24.8949, longitude: 91.8687, timezoneOffset: 6 },
  { id: 'rajshahi', name: 'Rajshahi, BD', nameBn: 'রাজশাহী, বাংলাদেশ', latitude: 24.3745, longitude: 88.6042, timezoneOffset: 6 },
  { id: 'khulna', name: 'Khulna, BD', nameBn: 'খুলনা, বাংলাদেশ', latitude: 22.8456, longitude: 89.5403, timezoneOffset: 6 },
  { id: 'rangpur', name: 'Rangpur, BD', nameBn: 'রংপুর, বাংলাদেশ', latitude: 25.7439, longitude: 89.2752, timezoneOffset: 6 },
  { id: 'barishal', name: 'Barishal, BD', nameBn: 'বরিশাল, বাংলাদেশ', latitude: 22.701, longitude: 90.3535, timezoneOffset: 6 },
  { id: 'mymensingh', name: 'Mymensingh, BD', nameBn: 'ময়মনসিংহ, বাংলাদেশ', latitude: 24.7471, longitude: 90.4203, timezoneOffset: 6 },
  { id: 'makkah', name: 'Makkah, SA', nameBn: 'মক্কা মুকাররমা', latitude: 21.4225, longitude: 39.8262, timezoneOffset: 3 },
  { id: 'madinah', name: 'Madinah, SA', nameBn: 'মদিনা মুনাওয়ারা', latitude: 24.4672, longitude: 39.6111, timezoneOffset: 3 },
  { id: 'london', name: 'London, UK', nameBn: 'লন্ডন, যুক্তরাজ্য', latitude: 51.5074, longitude: -0.1278, timezoneOffset: 0 },
  { id: 'nyc', name: 'New York, US', nameBn: 'নিউ ইয়র্ক, যুক্তরাষ্ট্র', latitude: 40.7128, longitude: -74.006, timezoneOffset: -5 },
];

export const DEFAULT_SALAH_SETTINGS: SalahSettings = {
  cityId: 'dhaka',
  cityName: 'Dhaka, BD',
  latitude: 23.8103,
  longitude: 90.4125,
  timezoneOffset: 6,
  method: 'Karachi',
  asrJuristic: 'Hanafi',
  adhanEnabled: true,
  adhanVolume: 0.75,
  reminderMinutesBefore: 10,
  autoPrayerPause: true,
};

export interface SalahTimesResult {
  Fajr: number; // decimal hours 0..24
  Sunrise: number;
  Dhuhr: number;
  Asr: number;
  Maghrib: number;
  Isha: number;
}

const dtr = (d: number) => (d * Math.PI) / 180;
const rtd = (r: number) => (r * 180) / Math.PI;
const fixHour = (a: number) => {
  let x = a - 24 * Math.floor(a / 24);
  if (x < 0) x += 24;
  return x;
};

function julianDay(year: number, month: number, day: number): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + B - 1524.5;
}

function sunPosition(jd: number): { decl: number; eqTime: number } {
  const D = jd - 2451545.0;
  const g = (357.529 + 0.98560028 * D) % 360;
  const q = (280.459 + 0.98564736 * D) % 360;
  const L = (q + 1.915 * Math.sin(dtr(g)) + 0.02 * Math.sin(dtr(2 * g))) % 360;
  const e = 23.439 - 0.00000036 * D;
  const RA = rtd(Math.atan2(Math.cos(dtr(e)) * Math.sin(dtr(L)), Math.cos(dtr(L)))) / 15;
  const decl = rtd(Math.asin(Math.sin(dtr(e)) * Math.sin(dtr(L))));
  const eqTime = q / 15 - fixHour(RA);
  return { decl, eqTime };
}

function getMethodAngles(method: SalahMethod): { fajr: number; isha: number; ishaMinutes?: number } {
  switch (method) {
    case 'Karachi':
      return { fajr: 18, isha: 18 };
    case 'MWL':
      return { fajr: 18, isha: 17 };
    case 'ISNA':
      return { fajr: 15, isha: 15 };
    case 'Makkah':
      return { fajr: 18.5, isha: 0, ishaMinutes: 90 };
    default:
      return { fajr: 18, isha: 18 };
  }
}

function sunAngleTime(
  angle: number,
  timeHour: number,
  lat: number,
  jd: number,
  ccw: boolean
): number {
  const { decl, eqTime } = sunPosition(jd + timeHour / 24);
  const noon = fixHour(12 - eqTime);
  const numerator = -Math.sin(dtr(angle)) - Math.sin(dtr(decl)) * Math.sin(dtr(lat));
  const denominator = Math.cos(dtr(decl)) * Math.cos(dtr(lat));
  const ratio = Math.max(-0.999, Math.min(0.999, numerator / denominator));
  const t = rtd(Math.acos(ratio)) / 15;
  return noon + (ccw ? -t : t);
}

function asrTime(factor: number, timeHour: number, lat: number, jd: number): number {
  const { decl, eqTime } = sunPosition(jd + timeHour / 24);
  const noon = fixHour(12 - eqTime);
  const angle = -rtd(Math.atan(1 / (factor + Math.tan(Math.abs(dtr(lat - decl))))));
  const numerator = -Math.sin(dtr(angle)) - Math.sin(dtr(decl)) * Math.sin(dtr(lat));
  const denominator = Math.cos(dtr(decl)) * Math.cos(dtr(lat));
  const ratio = Math.max(-0.999, Math.min(0.999, numerator / denominator));
  const t = rtd(Math.acos(ratio)) / 15;
  return noon + t;
}

export function computeSalahTimes(
  date: Date,
  settings: SalahSettings
): SalahTimesResult {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const jd = julianDay(year, month, day) - settings.longitude / (15 * 24);
  const angles = getMethodAngles(settings.method);
  const asrFactor = settings.asrJuristic === 'Hanafi' ? 2 : 1;
  const zawalSafetyHours = settings.asrJuristic === 'Salafi' ? 1 / 60 : 2 / 60;

  const adjust = (h: number) => fixHour(h + settings.timezoneOffset - settings.longitude / 15);

  const fajrRaw = sunAngleTime(angles.fajr, 5, settings.latitude, jd, true);
  const sunriseRaw = sunAngleTime(0.833, 6, settings.latitude, jd, true);
  const { eqTime } = sunPosition(jd + 12 / 24);
  const dhuhrRaw = fixHour(12 - eqTime);
  const asrRaw = asrTime(asrFactor, 13, settings.latitude, jd);
  const maghribRaw = sunAngleTime(0.833, 18, settings.latitude, jd, false);
  const ishaRaw = angles.ishaMinutes
    ? maghribRaw + angles.ishaMinutes / 60
    : sunAngleTime(angles.isha, 19, settings.latitude, jd, false);

  return {
    Fajr: adjust(fajrRaw),
    Sunrise: adjust(sunriseRaw),
    Dhuhr: fixHour(adjust(dhuhrRaw) + zawalSafetyHours),
    Asr: adjust(asrRaw),
    Maghrib: adjust(maghribRaw),
    Isha: adjust(ishaRaw),
  };
}

export function formatDecimalHour(hourDecimal: number, use12h = true): string {
  const totalMinutes = Math.round(fixHour(hourDecimal) * 60) % (24 * 60);
  const h24 = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (!use12h) {
    return `${String(h24).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  }
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(mins).padStart(2, '0')} ${period}`;
}

export interface NextSalahInfo {
  name: SalahName;
  nameBn: string;
  timeFormatted: string;
  secondsRemaining: number;
  isTomorrow: boolean;
}

export const SALAH_META: Record<SalahName, { en: string; bn: string; rakats: string }> = {
  Fajr: { en: 'Fajr', bn: 'ফজর', rakats: '2 Sunnah + 2 Fard' },
  Dhuhr: { en: 'Dhuhr', bn: 'যোহর', rakats: '4 Sunnah + 4 Fard + 2 Sunnah' },
  Asr: { en: 'Asr', bn: 'আসর', rakats: '4 Fard' },
  Maghrib: { en: 'Maghrib', bn: 'মাগরিব', rakats: '3 Fard + 2 Sunnah' },
  Isha: { en: 'Isha', bn: 'ইশা', rakats: '4 Fard + 2 Sunnah + 3 Witr' },
};

export function getNextSalah(now: Date, settings: SalahSettings): NextSalahInfo {
  const times = computeSalahTimes(now, settings);
  const currentHour = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
  const order: SalahName[] = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

  for (const name of order) {
    const t = times[name];
    if (t > currentHour) {
      return {
        name,
        nameBn: SALAH_META[name].bn,
        timeFormatted: formatDecimalHour(t),
        secondsRemaining: Math.max(0, Math.round((t - currentHour) * 3600)),
        isTomorrow: false,
      };
    }
  }

  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const tomorrowTimes = computeSalahTimes(tomorrow, settings);
  const remaining = (24 - currentHour + tomorrowTimes.Fajr) * 3600;
  return {
    name: 'Fajr',
    nameBn: SALAH_META.Fajr.bn,
    timeFormatted: formatDecimalHour(tomorrowTimes.Fajr),
    secondsRemaining: Math.max(0, Math.round(remaining)),
    isTomorrow: true,
  };
}

export function getAsrJuristicLabel(j: AsrJuristic, isBn: boolean): string {
  if (j === 'Salafi') {
    return isBn ? 'সালাফি / আহলে হাদিস (১× ছায়া)' : 'Salafi / Ahle Hadith (1x Shadow)';
  }
  if (j === 'Hanafi') return isBn ? 'হানাফি (২× ছায়া · প্রচলিত)' : 'Hanafi (2x Shadow)';
  return isBn ? 'শাফেয়ী / জমহুর (১× ছায়া)' : 'Shafi / Jamhoor (1x Shadow)';
}

export function getActivePrayerWindow(
  now: Date,
  settings: SalahSettings,
  windowMinutes = 15
): { name: SalahName; nameBn: string; startsFormatted: string } | null {
  if (!settings.autoPrayerPause) return null;
  const times = computeSalahTimes(now, settings);
  const currentHour = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
  const order: SalahName[] = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
  const windowHours = windowMinutes / 60;

  for (const name of order) {
    const start = times[name];
    if (currentHour >= start && currentHour < start + windowHours) {
      return {
        name,
        nameBn: SALAH_META[name].bn,
        startsFormatted: formatDecimalHour(start),
      };
    }
  }
  return null;
}
