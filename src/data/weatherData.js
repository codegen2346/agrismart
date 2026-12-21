// Shared weather advisory data (moved unchanged from WeatherAdvisory.jsx so the
// Dashboard, top bar and Weather page all present the same readings).
import { CloudRain, ShieldAlert, CheckCircle2 } from 'lucide-react';

export const CURRENT_WEATHER = {
  temp: 27,
  feelsLike: 29,
  humidity: 65,
  windSpeed: 8,
  precipitation: 15,
  uvIndex: 6,
  condition: 'Partly Cloudy',
  evapotranspiration: 4.2 // mm/day
};

// `kind` drives the icon shown in the UI (partly | rain | showers | sun)
export const FORECAST_5_DAY = [
  { day: 'Today', tempMax: 28, tempMin: 19, rainProb: 15, kind: 'partly', desc: 'Partly Cloudy' },
  { day: 'Tomorrow', tempMax: 29, tempMin: 20, rainProb: 75, kind: 'rain', desc: 'Moderate Rain Warning' },
  { day: 'Day 3', tempMax: 26, tempMin: 18, rainProb: 40, kind: 'showers', desc: 'Scattered Showers' },
  { day: 'Day 4', tempMax: 30, tempMin: 21, rainProb: 10, kind: 'sun', desc: 'Sunny & Bright' },
  { day: 'Day 5', tempMax: 31, tempMin: 22, rainProb: 5, kind: 'sun', desc: 'Clear Weather' }
];

// `tone` maps to the design system's semantic colours (warning | info | success)
export const WEATHER_ADVISORIES = [
  {
    id: 1,
    type: 'warning',
    title: 'Rain Warning in Next 24-36 Hours (75% Probability)',
    action: 'Hold Urea & Nitrogen fertilizer broadcasting immediately to prevent surface runoff losses.',
    icon: CloudRain
  },
  {
    id: 2,
    type: 'info',
    title: 'Fungal Spore Risk Alert (High Humidity > 65%)',
    action: 'High humidity favors Wheat Stripe Rust and Paddy Blast proliferation. Inspect crop leaves daily.',
    icon: ShieldAlert
  },
  {
    id: 3,
    type: 'success',
    title: 'Optimal Spray Window Open Today (Wind Speed < 10 km/h)',
    action: 'Low wind velocity permits safe pesticide and bio-agent foliar sprays without spray drift.',
    icon: CheckCircle2
  }
];
