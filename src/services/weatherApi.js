// Weather & climate via the AgriSmart backend (which calls Open-Meteo and caches).
import { request } from './cropApi';

export const geocode = (q) => request(`/api/weather/geocode?q=${encodeURIComponent(q)}`, { timeoutMs: 15000 });
export const getClimate = (lat, lon, season) =>
  request(`/api/weather/climate?lat=${lat}&lon=${lon}&season=${season}`, { timeoutMs: 60000 });
export const getForecast = (lat, lon) => request(`/api/weather/forecast?lat=${lat}&lon=${lon}`, { timeoutMs: 15000 });

// Browser GPS, only after the farmer presses the button (permission prompt).
export function detectGps({ timeoutMs = 15000 } = {}) {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('GPS is not available on this device/browser.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ latitude: +pos.coords.latitude.toFixed(4), longitude: +pos.coords.longitude.toFixed(4) }),
      (err) => reject(new Error(err.code === 1 ? 'Location permission was denied.' : 'Could not get your location.')),
      { enableHighAccuracy: false, timeout: timeoutMs, maximumAge: 600000 }
    );
  });
}
