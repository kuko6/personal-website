// SunCalc's sunrise formula (Vladimir Agafonkin). The sun counts as up once its
// center climbs through 0.833° below the horizon, covering its radius and the
// bend of the air.

const SUNRISE_DIP = -0.833;
const DAY_MS = 86400000;
const J1970 = 2440588;
const J2000 = 2451545;
const J0 = 0.0009;
const OBLIQUITY = (Math.PI / 180) * 23.4397;

export type Sun = { sunrise: Date; sunset: Date } | "up" | "down";

export function sunAt(date: Date, latitude: number, longitude: number): Sun {
  const days = date.getTime() / DAY_MS - 0.5 + J1970 - J2000;
  const west = (-longitude * Math.PI) / 180;
  const latitudeRad = (latitude * Math.PI) / 180;
  const cycle = Math.round(days - J0 - west / (2 * Math.PI));
  const noonDays = J0 + west / (2 * Math.PI) + cycle;
  const anomaly = (Math.PI / 180) * (357.5291 + 0.98560028 * noonDays);
  const ecliptic = eclipticLongitude(anomaly);
  const declination = Math.asin(Math.sin(ecliptic) * Math.sin(OBLIQUITY));
  const noon = J2000 + transit(noonDays, anomaly, ecliptic);
  const dip = (SUNRISE_DIP * Math.PI) / 180;
  const cosHour =
    (Math.sin(dip) - Math.sin(latitudeRad) * Math.sin(declination)) /
    (Math.cos(latitudeRad) * Math.cos(declination));
  if (cosHour < -1) return "up";
  if (cosHour > 1) return "down";

  const set =
    J2000 + transit(J0 + (Math.acos(cosHour) + west) / (2 * Math.PI) + cycle, anomaly, ecliptic);
  return { sunrise: fromJulian(noon - (set - noon)), sunset: fromJulian(set) };
}

function eclipticLongitude(anomaly: number): number {
  const center =
    (Math.PI / 180) *
    (1.9148 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly) + 0.0003 * Math.sin(3 * anomaly));
  return anomaly + center + (Math.PI / 180) * 102.9372 + Math.PI;
}

function transit(days: number, anomaly: number, ecliptic: number): number {
  return days + 0.0053 * Math.sin(anomaly) - 0.0069 * Math.sin(2 * ecliptic);
}

function fromJulian(julian: number): Date {
  return new Date((julian + 0.5 - J1970) * DAY_MS);
}
