// SunCalc's sun position (Vladimir Agafonkin), as hour angles: how far the sun
// has turned past the local noon, in radians.

const RAD = Math.PI / 180;
const DAY_MS = 86400000;
const J1970 = 2440588;
const J2000 = 2451545;
const OBLIQUITY = RAD * 23.4397;

// Altitudes of the sun's center, in degrees. The horizon is the sun's radius
// plus the bend of the air.
const HORIZON = -0.833;
const DARK = -6;

export interface SunAngles {
  // From -π to π, 0 at noon.
  hour: number;
  // The sun is above the horizon while the hour is between -horizon and horizon,
  // and above DARK between -dark and dark. π if it never goes below, 0 if it never gets above.
  horizon: number;
  dark: number;
}

export function sunAngles(date: Date, latitude: number, longitude: number): SunAngles {
  const days = date.getTime() / DAY_MS - 0.5 + J1970 - J2000;
  const anomaly = RAD * (357.5291 + 0.98560028 * days);
  const ecliptic = eclipticLongitude(anomaly);
  const declination = Math.asin(Math.sin(ecliptic) * Math.sin(OBLIQUITY));
  const ascension = Math.atan2(Math.sin(ecliptic) * Math.cos(OBLIQUITY), Math.cos(ecliptic));
  const sidereal = RAD * (280.16 + 360.9856235 * days + longitude);
  const latitudeRad = RAD * latitude;
  const crossing = (altitude: number) => {
    const cosHour =
      (Math.sin(RAD * altitude) - Math.sin(latitudeRad) * Math.sin(declination)) /
      (Math.cos(latitudeRad) * Math.cos(declination));
    return Math.acos(Math.min(1, Math.max(-1, cosHour)));
  };
  return { hour: wrap(sidereal - ascension), horizon: crossing(HORIZON), dark: crossing(DARK) };
}

function eclipticLongitude(anomaly: number): number {
  const center =
    RAD * (1.9148 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly) + 0.0003 * Math.sin(3 * anomaly));
  return anomaly + center + RAD * 102.9372 + Math.PI;
}

// Wraps the angle into the range from -π to π.
function wrap(angle: number): number {
  return angle - 2 * Math.PI * Math.floor((angle + Math.PI) / (2 * Math.PI));
}
