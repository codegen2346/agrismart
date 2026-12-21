import React from 'react';
import { Volume2, CloudSun, CloudRain, CloudDrizzle, Sun } from 'lucide-react';

/** Consistent page title block used at the top of every module. */
export function PageHeader({ eyebrow, title, description, actions }) {
  return (
    <header className="page-head">
      <div style={{ minWidth: 0 }}>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}

/** Text-to-speech trigger shown on each advisory page. */
export function ListenButton({ onClick, label }) {
  return (
    <button className="btn btn-secondary" onClick={onClick}>
      <Volume2 size={17} />
      {label}
    </button>
  );
}

/** Typographic crop marker – replaces emoji icons with a calm monogram tile. */
export function CropMark({ name = '', size }) {
  const clean = name.replace(/^(Bt|Hybrid)\s+/i, '').split(/[\s/(]/)[0];
  const letters = clean.slice(0, 2);
  return <div className={`crop-mark ${size === 'lg' ? 'lg' : ''}`}>{letters}</div>;
}

/** CSS custom property that paints the filled portion of a range slider. */
export function rangeFill(value, min, max) {
  const pct = ((Number(value) - Number(min)) / (Number(max) - Number(min))) * 100;
  return { '--pct': `${Math.max(0, Math.min(100, pct))}%` };
}

const WEATHER_ICONS = { partly: CloudSun, rain: CloudRain, showers: CloudDrizzle, sun: Sun };

export function WeatherIcon({ kind, size = 22, ...rest }) {
  const Icon = WEATHER_ICONS[kind] || CloudSun;
  return <Icon size={size} {...rest} />;
}

/** Chart palette + shared Chart.js options so every chart feels the same. */
export const CHART_COLORS = {
  green: '#367A50',
  forest: '#174D35',
  orange: '#E69A38',
  beige: '#D8CDB6',
  water: '#3D6F8E'
};

export function chartOptions({ legend = true, money = false, extra = {} } = {}) {
  const tick = { color: '#8A9186', font: { family: 'Inter', size: 11 } };
  const fmt = (v) => (money ? `₹${Number(v).toLocaleString('en-IN')}` : v);
  return {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: {
        display: legend,
        position: 'top',
        align: 'end',
        labels: { boxWidth: 10, boxHeight: 10, useBorderRadius: true, borderRadius: 3, color: '#737B70', font: { family: 'Inter', size: 12 } }
      },
      tooltip: {
        backgroundColor: '#202820',
        titleFont: { family: 'Inter', weight: '600' },
        bodyFont: { family: 'Inter' },
        padding: 10,
        cornerRadius: 8,
        callbacks: money ? { label: (c) => ` ${c.dataset.label}: ${fmt(c.parsed.y)}` } : undefined
      }
    },
    scales: {
      x: { grid: { display: false }, border: { display: false }, ticks: tick },
      y: {
        grid: { color: 'rgba(115,123,112,0.14)' },
        border: { display: false },
        ticks: { ...tick, callback: (v) => (money ? `₹${Number(v) >= 1000 ? `${Math.round(Number(v) / 1000)}k` : v}` : v) }
      }
    },
    ...extra
  };
}

/** Maps advisory tone to icon-tile + badge classes. */
export const TONE = {
  warning: { tile: 'orange', badge: 'badge-warning', label: 'Caution' },
  info: { tile: 'water', badge: 'badge-info', label: 'Watch' },
  success: { tile: '', badge: 'badge-success', label: 'Go ahead' },
  danger: { tile: 'danger', badge: 'badge-danger', label: 'Urgent' }
};
