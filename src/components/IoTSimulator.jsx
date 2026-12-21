import React, { useState, useEffect } from 'react';
import { Activity, RefreshCw, CloudRain, Flame, Zap, Droplets, Thermometer, FlaskConical, Radio, Pause, Play } from 'lucide-react';
import { TRANSLATIONS } from '../utils/translations';
import { speakText } from '../utils/speech';
import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import { PageHeader, chartOptions, CHART_COLORS } from './ui';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend, Filler);

export default function IoTSimulator({ farmProfile, currentLang }) {
  const t = TRANSLATIONS[currentLang] || TRANSLATIONS.en;

  const [sensorData, setSensorData] = useState({
    moisture: 32,
    temp: 26,
    ph: 6.8,
    ec: 1.2,
    nitrogen: 110,
    phosphorus: 55,
    potassium: 45
  });

  const [history, setHistory] = useState([30, 31, 32, 32, 33, 31, 32]);
  const [isLiveStreaming, setIsLiveStreaming] = useState(true);

  // Live telemetry pulse simulation
  useEffect(() => {
    if (!isLiveStreaming) return;

    const interval = setInterval(() => {
      setSensorData(prev => {
        const deltaM = (Math.random() - 0.5) * 1.5;
        const newM = Math.max(10, Math.min(90, parseFloat((prev.moisture + deltaM).toFixed(1))));

        setHistory(h => [...h.slice(1), newM]);

        return {
          ...prev,
          moisture: newM,
          temp: parseFloat((prev.temp + (Math.random() - 0.5) * 0.2).toFixed(1))
        };
      });
    }, 2000);

    return () => clearInterval(interval);
  }, [isLiveStreaming]);

  // Environmental Scenario Triggers
  const triggerRain = () => {
    setSensorData(prev => ({ ...prev, moisture: 84, temp: 21 }));
    speakText('IoT Sensor Alert: Heavy rain detected. Soil moisture saturated at 84%. Drip pump paused.', currentLang);
  };

  const triggerDrought = () => {
    setSensorData(prev => ({ ...prev, moisture: 16, temp: 37 }));
    speakText('IoT Sensor Alert: Critical dry soil moisture at 16%. Auto-irrigation pump triggered.', currentLang);
  };

  const triggerFertilizer = () => {
    setSensorData(prev => ({ ...prev, nitrogen: 165, phosphorus: 80, potassium: 75 }));
    speakText('IoT Sensor Alert: Nitrogen and Phosphorus spike detected post fertilizer dosing.', currentLang);
  };

  const chartData = {
    labels: ['10s ago', '8s ago', '6s ago', '4s ago', '2s ago', '1s ago', 'Now'],
    datasets: [
      {
        label: 'Soil moisture (%)',
        data: history,
        borderColor: CHART_COLORS.water,
        backgroundColor: 'rgba(61, 111, 142, 0.10)',
        borderWidth: 2,
        pointRadius: 0,
        pointHoverRadius: 4,
        tension: 0.4,
        fill: true
      }
    ]
  };

  const sensors = [
    {
      label: 'Soil moisture', value: `${sensorData.moisture}%`, icon: Droplets, tile: 'water',
      alert: sensorData.moisture < 25, ok: 'Normal moisture', bad: 'Auto irrigation ON'
    },
    {
      label: 'Soil temperature', value: `${sensorData.temp}°C`, icon: Thermometer, tile: 'orange',
      alert: sensorData.temp > 35, ok: 'Optimal soil temp', bad: 'Heat stress warning'
    },
    {
      label: 'Soil pH', value: `${sensorData.ph}`, icon: FlaskConical, tile: '',
      alert: false, ok: 'Optimal neutral', bad: ''
    },
    {
      label: 'Electrical conductivity', value: `${sensorData.ec} dS/m`, icon: Zap, tile: 'neutral',
      alert: false, ok: 'Low salinity', bad: ''
    }
  ];

  const nutrients = [
    ['Nitrogen', sensorData.nitrogen, 200],
    ['Phosphorus', sensorData.phosphorus, 150],
    ['Potassium', sensorData.potassium, 150]
  ];

  return (
    <div className="page">
      <PageHeader
        eyebrow="IoT sensors"
        title="Live field sensors"
        description={`Streaming soil telemetry (LoRaWAN / ESP32 node) for ${farmProfile.locationName.split('(')[0].trim()} — moisture, temperature, pH and nutrients.`}
        actions={
          <>
            <span className="badge badge-success" style={{ padding: '8px 12px' }}>
              {isLiveStreaming ? <span className="pulse-dot" /> : <Radio size={13} />}
              {isLiveStreaming ? 'Node online · streaming' : 'Stream paused'}
            </span>
            <button className="btn btn-secondary" onClick={() => setIsLiveStreaming(s => !s)}>
              {isLiveStreaming ? <Pause size={16} /> : <Play size={16} />}
              {isLiveStreaming ? 'Pause' : 'Resume'}
            </button>
          </>
        }
      />

      {/* Sensor readings */}
      <div className="grid-4 keep-2">
        {sensors.map((s) => {
          const Icon = s.icon;
          return (
            <section key={s.label} className="card card-pad">
              <div className="row-between">
                <div className={`icon-tile sm ${s.alert ? 'danger' : s.tile}`}><Icon size={17} /></div>
                <span className={`badge ${s.alert ? 'badge-danger' : 'badge-success'}`}>{s.alert ? s.bad : s.ok}</span>
              </div>
              <div className="stat-label" style={{ marginTop: 14 }}>{s.label}</div>
              <div className="stat-value" style={{ fontSize: '1.6rem', color: s.alert ? 'var(--danger)' : undefined }}>{s.value}</div>
            </section>
          );
        })}
      </div>

      <div className="split-aside">
        <section className="card">
          <div className="card-head">
            <h3><Activity size={18} /> Soil moisture — live</h3>
            <span className="sub">Updates every 2 seconds</span>
          </div>
          <div className="card-body">
            <div style={{ height: 240 }}>
              <Line data={chartData} options={chartOptions({ legend: false })} />
            </div>
          </div>
        </section>

        <aside className="stack">
          <section className="card">
            <div className="card-head">
              <h3><FlaskConical size={18} /> Nutrients (kg/ha)</h3>
            </div>
            <div className="card-body stack-sm" style={{ gap: 14 }}>
              {nutrients.map(([name, val, max]) => (
                <div key={name}>
                  <div className="row-between" style={{ fontSize: '0.84rem', marginBottom: 6 }}>
                    <span className="ink-2">{name}</span>
                    <strong className="tnum">{val}</strong>
                  </div>
                  <div className="meter"><span style={{ width: `${Math.min(100, (val / max) * 100)}%` }} /></div>
                </div>
              ))}
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <h3><Zap size={18} /> Simulate field events</h3>
            </div>
            <div className="card-body stack-sm" style={{ gap: 8 }}>
              <button className="btn btn-secondary btn-block" style={{ justifyContent: 'flex-start' }} onClick={triggerRain}>
                <CloudRain size={16} style={{ color: 'var(--water)' }} /> Heavy rain
              </button>
              <button className="btn btn-secondary btn-block" style={{ justifyContent: 'flex-start' }} onClick={triggerDrought}>
                <Flame size={16} style={{ color: 'var(--danger)' }} /> Drought & heatwave
              </button>
              <button className="btn btn-secondary btn-block" style={{ justifyContent: 'flex-start' }} onClick={triggerFertilizer}>
                <Zap size={16} style={{ color: 'var(--orange-700)' }} /> Fertilizer dose applied
              </button>
              <button className="btn btn-ghost btn-block" style={{ justifyContent: 'flex-start' }} onClick={() => setSensorData({ moisture: 32, temp: 26, ph: 6.8, ec: 1.2, nitrogen: 110, phosphorus: 55, potassium: 45 })}>
                <RefreshCw size={16} /> Reset sensors
              </button>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
