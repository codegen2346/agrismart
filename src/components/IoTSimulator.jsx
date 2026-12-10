import React, { useState, useEffect } from 'react';
import { Cpu, Activity, RefreshCw, CloudRain, Flame, Zap, Droplets, Thermometer, ShieldAlert, CheckCircle, Volume2 } from 'lucide-react';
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
        label: 'Soil Moisture Telemetry (%)',
        data: history,
        borderColor: '#0284c7',
        backgroundColor: 'rgba(2, 132, 199, 0.15)',
        tension: 0.4,
        fill: true
      }
    ]
  };

  return (
    <div style={{ padding: '0 16px 24px 16px' }}>
      
      {/* Top Banner */}
      <div className="glass-panel" style={{ padding: '20px 24px', marginBottom: '20px', borderRadius: '18px', background: 'linear-gradient(135deg, rgba(2, 132, 199, 0.12), rgba(16, 185, 129, 0.05))' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px' }}>
          <div>
            <h2 style={{ fontSize: '1.4rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Cpu size={24} style={{ color: 'var(--sky-500)' }} />
              Live IoT Field Soil Telemetry Simulator
            </h2>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
              Real-time streaming telemetry node (LoRaWAN / ESP32) monitoring soil moisture, NPK & automated pump triggers.
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span className="pulse-dot"></span>
            <span style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--emerald-600)' }}>
              Node Status: Live (Online)
            </span>
          </div>
        </div>
      </div>

      {/* Scenario Triggers */}
      <div className="glass-card" style={{ padding: '16px', marginBottom: '20px' }}>
        <h4 style={{ fontSize: '0.95rem', marginBottom: '12px', color: 'var(--text-secondary)' }}>
          Simulate Real-time Farm Environmental Triggers:
        </h4>
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <button className="btn btn-secondary" onClick={triggerRain}>
            <CloudRain size={16} style={{ color: '#0284c7' }} /> Simulate Heavy Rain
          </button>
          <button className="btn btn-secondary" onClick={triggerDrought}>
            <Flame size={16} style={{ color: '#f43f5e' }} /> Simulate Drought Heatwave
          </button>
          <button className="btn btn-secondary" onClick={triggerFertilizer}>
            <Zap size={16} style={{ color: '#f59e0b' }} /> Simulate Fertilizer Dose
          </button>
          <button className="btn btn-outline" onClick={() => setSensorData({ moisture: 32, temp: 26, ph: 6.8, ec: 1.2, nitrogen: 110, phosphorus: 55, potassium: 45 })}>
            <RefreshCw size={16} /> Reset Sensors
          </button>
        </div>
      </div>

      {/* Sensor Gauges Grid */}
      <div className="grid-4" style={{ marginBottom: '20px' }}>
        
        {/* Soil Moisture */}
        <div className="glass-card" style={{ padding: '16px', borderTop: '4px solid var(--sky-500)' }}>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Capacitive Soil Moisture</span>
          <div style={{ fontSize: '2rem', fontWeight: 900, color: sensorData.moisture < 25 ? 'var(--rose-600)' : 'var(--sky-600)', margin: '4px 0' }}>
            {sensorData.moisture}%
          </div>
          <span className={`badge ${sensorData.moisture < 25 ? 'badge-danger' : 'badge-success'}`} style={{ fontSize: '0.68rem' }}>
            {sensorData.moisture < 25 ? 'Auto Irrigation ON' : 'Normal Moisture'}
          </span>
        </div>

        {/* Soil Temp */}
        <div className="glass-card" style={{ padding: '16px', borderTop: '4px solid var(--amber-500)' }}>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Soil Probe Temperature</span>
          <div style={{ fontSize: '2rem', fontWeight: 900, color: sensorData.temp > 35 ? 'var(--rose-600)' : 'var(--amber-600)', margin: '4px 0' }}>
            {sensorData.temp}°C
          </div>
          <span className={`badge ${sensorData.temp > 35 ? 'badge-danger' : 'badge-success'}`} style={{ fontSize: '0.68rem' }}>
            {sensorData.temp > 35 ? 'Heat Stress Warning' : 'Optimal Soil Temp'}
          </span>
        </div>

        {/* pH */}
        <div className="glass-card" style={{ padding: '16px', borderTop: '4px solid var(--emerald-500)' }}>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Digital Soil pH</span>
          <div style={{ fontSize: '2rem', fontWeight: 900, color: 'var(--emerald-600)', margin: '4px 0' }}>
            {sensorData.ph}
          </div>
          <span className="badge badge-success" style={{ fontSize: '0.68rem' }}>Optimal Neutral</span>
        </div>

        {/* EC */}
        <div className="glass-card" style={{ padding: '16px', borderTop: '4px solid #8b5cf6' }}>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Electrical Conductivity</span>
          <div style={{ fontSize: '2rem', fontWeight: 900, color: '#8b5cf6', margin: '4px 0' }}>
            {sensorData.ec} dS/m
          </div>
          <span className="badge badge-info" style={{ fontSize: '0.68rem' }}>Low Salinity</span>
        </div>

      </div>

      {/* Main Telemetry Chart */}
      <div className="glass-panel" style={{ padding: '20px', borderRadius: '16px' }}>
        <h3 style={{ fontSize: '1.1rem', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Activity size={20} style={{ color: 'var(--sky-500)' }} />
          Real-time Soil Moisture Telemetry Graph
        </h3>
        <div style={{ height: '220px' }}>
          <Line
            data={chartData}
            options={{
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { display: false } }
            }}
          />
        </div>
      </div>

    </div>
  );
}
