import React, { useState, useEffect } from 'react';
import Header from './components/Header';
import Navigation from './components/Navigation';
import FarmProfileBar from './components/FarmProfileBar';
import CropRecommendation from './components/CropRecommendation';
import DiseaseDetection from './components/DiseaseDetection';
import WeatherAdvisory from './components/WeatherAdvisory';
import IrrigationGuidance from './components/IrrigationGuidance';
import FertilizerPestGuidance from './components/FertilizerPestGuidance';
import MarketInformation from './components/MarketInformation';
import GovernmentSchemes from './components/GovernmentSchemes';
import IoTSimulator from './components/IoTSimulator';
import AdminDashboard from './components/AdminDashboard';
import HarvestTracker from './components/HarvestTracker';
import NDVIMap from './components/NDVIMap';
import AgriChatbot from './components/AgriChatbot';
import SoilHealthCardModal from './components/SoilHealthCardModal';
import AuthPage from './components/AuthPage';
import AlertsInbox from './components/alerts/AlertsInbox';
import CriticalAlertBanner from './components/alerts/CriticalAlertBanner';
import { AlertsProvider } from './hooks/useFarmerAlerts';
import { AuthProvider, useAuth } from './context/AuthContext';
import { REGIONS, LIVE_MANDI_PRICES } from './data/agriData';
import { Sprout, Heart, ShieldCheck, LogOut } from 'lucide-react';

function AppContent() {
  const [currentLang, setLang] = useState('en');
  const [darkMode, setDarkMode] = useState(false);
  const [activeTab, setActiveTab] = useState('cropRec');
  const [isSoilCardOpen, setIsSoilCardOpen] = useState(false);
  const [alertFocus, setAlertFocus] = useState(null);

  const { currentUser, checking, logout } = useAuth();

  // Dynamic Mandi Prices State managed at top level
  const [mandiPrices, setMandiPrices] = useState(LIVE_MANDI_PRICES);

  // Farm Profile Context State
  const [farmProfile, setFarmProfile] = useState({
    regionId: REGIONS[0].id,
    locationName: REGIONS[0].name,
    soilType: 'alluvial',
    landAcres: 2.5,
    season: 'Rabi',
    npk: REGIONS[0].npkDefault
  });

  // Apply dark mode class to root body
  useEffect(() => {
    if (darkMode) {
      document.body.classList.add('dark-mode');
    } else {
      document.body.classList.remove('dark-mode');
    }
  }, [darkMode]);

  // 1. ENTRY ROUTE CHECK: If user is not logged in, render the AuthPage directly!
  if (!currentUser) {
    if (checking) return <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }} role="status">Loading AgriSmart…</div>;
    return <AuthPage currentLang={currentLang} setLang={setLang} />;
  }

  // 2. ADMIN ROLE VIEW: If logged in as Admin / Extension Officer, render ONLY the Admin Dashboard!
  if (currentUser.role === 'admin') {
    return (
      <div style={{ maxWidth: '1440px', margin: '0 auto', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
        
        {/* Dedicated Admin Officer Header */}
        <header className="glass-panel" style={{ margin: '16px 16px 8px 16px', padding: '14px 24px', borderRadius: '16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: 'linear-gradient(135deg, #0284c7, #0369a1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
              <ShieldCheck size={26} />
            </div>
            <div>
              <h2 style={{ fontSize: '1.3rem', margin: 0, color: 'var(--text-primary)' }}>
                AgriSmart Extension Officer Portal
              </h2>
              <span style={{ fontSize: '0.8rem', color: 'var(--sky-600)', fontWeight: 600 }}>
                Logged in as {currentUser.name} ({currentUser.designation || 'Senior Agricultural Officer'})
              </span>
            </div>
          </div>

          <button className="btn btn-secondary" onClick={logout} style={{ padding: '8px 14px', fontSize: '0.85rem' }}>
            <LogOut size={16} /> Sign Out
          </button>
        </header>

        {/* Admin Dashboard ONLY */}
        <main style={{ flex: 1 }}>
          <AdminDashboard mandiPrices={mandiPrices} setMandiPrices={setMandiPrices} currentLang={currentLang} />
        </main>

        <footer style={{ margin: '20px 16px', padding: '16px 24px', borderRadius: '16px', background: 'var(--bg-glass)', border: '1px solid var(--border-color)', fontSize: '0.85rem', color: 'var(--text-muted)', textAlign: 'center' }}>
          AgriSmart Agricultural Extension Command Center • Government of India & State Agriculture Departments
        </footer>
      </div>
    );
  }

  // 3. FARMER ROLE VIEW: Render the complete 10-module Advisory Platform for Farmers!
  const handleVoiceSearchRoute = (query) => {
    const q = query.toLowerCase();
    if (q.includes('disease') || q.includes('leaf') || q.includes('spot') || q.includes('blight')) {
      setActiveTab('disease');
    } else if (q.includes('weather') || q.includes('rain') || q.includes('temp')) {
      setActiveTab('weather');
    } else if (q.includes('water') || q.includes('irrigation') || q.includes('pump')) {
      setActiveTab('irrigation');
    } else if (q.includes('fertilizer') || q.includes('pest') || q.includes('urea') || q.includes('dap')) {
      setActiveTab('fertilizer');
    } else if (q.includes('price') || q.includes('mandi') || q.includes('market') || q.includes('rate')) {
      setActiveTab('market');
    } else if (q.includes('harvest') || q.includes('history') || q.includes('profit')) {
      setActiveTab('harvest');
    } else if (q.includes('satellite') || q.includes('ndvi') || q.includes('map')) {
      setActiveTab('ndvi');
    } else if (q.includes('scheme') || q.includes('subsidy') || q.includes('kisan') || q.includes('insurance')) {
      setActiveTab('schemes');
    } else if (q.includes('iot') || q.includes('sensor')) {
      setActiveTab('iot');
    } else {
      setActiveTab('cropRec');
    }
  };

  const renderActiveTabModule = () => {
    switch (activeTab) {
      case 'cropRec':
        return <CropRecommendation farmProfile={farmProfile} currentLang={currentLang} />;
      case 'disease':
        return <DiseaseDetection currentLang={currentLang} />;
      case 'weather':
        return <WeatherAdvisory farmProfile={farmProfile} currentLang={currentLang} />;
      case 'irrigation':
        return <IrrigationGuidance farmProfile={farmProfile} currentLang={currentLang} />;
      case 'fertilizer':
        return <FertilizerPestGuidance farmProfile={farmProfile} currentLang={currentLang} />;
      case 'market':
        return <MarketInformation farmProfile={farmProfile} mandiPrices={mandiPrices} currentLang={currentLang} />;
      case 'harvest':
        return <HarvestTracker farmProfile={farmProfile} currentLang={currentLang} />;
      case 'ndvi':
        return <NDVIMap farmProfile={farmProfile} currentLang={currentLang} />;
      case 'schemes':
        return <GovernmentSchemes farmProfile={farmProfile} currentLang={currentLang} />;
      case 'iot':
        return <IoTSimulator farmProfile={farmProfile} currentLang={currentLang} />;
      case 'alerts':
        return <AlertsInbox lang={currentLang} focusId={alertFocus} />;
      default:
        return <CropRecommendation farmProfile={farmProfile} currentLang={currentLang} />;
    }
  };

  const openAlerts = (id) => { setAlertFocus(id || null); setActiveTab('alerts'); };

  return (
    // Keyed per user: logging out unmounts the provider, closing the alert stream and clearing that farmer's data.
    <AlertsProvider key={currentUser.id ?? 'offline'} user={currentUser}>
    <div style={{ maxWidth: '1440px', margin: '0 auto', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      
      {/* Header */}
      <Header
        currentLang={currentLang}
        setLang={setLang}
        darkMode={darkMode}
        setDarkMode={setDarkMode}
        farmProfile={farmProfile}
        onVoiceSearch={handleVoiceSearchRoute}
        onOpenAlerts={openAlerts}
      />

      {/* Navigation Tabs */}
      <Navigation
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        currentLang={currentLang}
      />

      {/* Farm Context Setup Bar */}
      <FarmProfileBar
        farmProfile={farmProfile}
        setFarmProfile={setFarmProfile}
        currentLang={currentLang}
        onOpenSoilCard={() => setIsSoilCardOpen(true)}
      />

      {/* Critical officer alerts (non-modal) and new-alert notice */}
      <CriticalAlertBanner lang={currentLang} onOpen={openAlerts} />

      {/* Main Advisory Feature Workspace */}
      <main style={{ flex: 1 }}>
        {renderActiveTabModule()}
      </main>

      {/* Floating AI Kisan Chatbot Widget */}
      <AgriChatbot currentLang={currentLang} />

      {/* Soil Health Card Modal */}
      <SoilHealthCardModal
        isOpen={isSoilCardOpen}
        onClose={() => setIsSoilCardOpen(false)}
        farmProfile={farmProfile}
      />

      {/* Unified AgriSmart Footer */}
      <footer style={{
        margin: '20px 16px',
        padding: '16px 24px',
        borderRadius: '16px',
        background: 'var(--bg-glass)',
        border: '1px solid var(--border-color)',
        fontSize: '0.85rem',
        color: 'var(--text-muted)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Sprout size={18} style={{ color: 'var(--emerald-500)' }} />
          <strong>AgriSmart</strong> — Empowering Farmers with AI & Data-Driven Crop Guidance.
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <span>Kisan Call Helpline: <strong>1800-180-1551 (Toll-Free)</strong></span>
          <span>|</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            Built with <Heart size={14} style={{ color: 'var(--rose-500)' }} /> for Indian Agriculture
          </span>
        </div>
      </footer>

    </div>
    </AlertsProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
