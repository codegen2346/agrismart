import React, { useState, useEffect, useRef, useCallback } from 'react';
import Header from './components/Header';
import Navigation, { MobileNav, findNavItem } from './components/Navigation';
import Dashboard from './components/Dashboard';
import SettingsPage from './components/SettingsPage';
import CropRecommendation from './components/CropRecommendation';
import DiseaseDetection from './components/DiseaseDetection';
import WeatherAdvisory from './components/WeatherAdvisory';
import IrrigationGuidance from './components/IrrigationGuidance';
import FertilizerPestGuidance from './components/FertilizerPestGuidance';
import MarketInformation from './components/MarketInformation';
import GovernmentSchemes from './components/GovernmentSchemes';
import IoTSimulator from './components/IoTSimulator';
import AdminDashboard from './components/AdminDashboard';
import OfficerNavigation, { OfficerMobileNav, findOfficerNavItem } from './components/OfficerNavigation';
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
import { geocode } from './services/weatherApi';
import { communitySummary } from './services/alertsApi';

function AppContent() {
  const [currentLang, setLang] = useState('en');
  const [darkMode, setDarkMode] = useState(false);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [officerView, setOfficerView] = useState('overview');
  const [isSoilCardOpen, setIsSoilCardOpen] = useState(false);
  const [alertFocus, setAlertFocus] = useState(null);

  const { currentUser, checking } = useAuth();

  // A newly signed-in officer always starts on the overview.
  useEffect(() => { setOfficerView('overview'); }, [currentUser?.id]);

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

  // One farm location everywhere: a signed-in farmer's confirmed, server-registered farm drives the
  // dashboard, header and weather (the same location officer alerts are targeted at).
  const regFarm = currentUser?.role === 'farmer' && !currentUser.offline && currentUser.farm?.location_confirmed ? currentUser.farm : null;
  const regKey = regFarm ? `${regFarm.state}|${regFarm.district}|${regFarm.village || ''}|${regFarm.region_id}|${regFarm.season}` : '';
  useEffect(() => {
    if (!regFarm) return undefined;
    const region = REGIONS.find((r) => r.id === regFarm.region_id);
    const season = regFarm.season ? regFarm.season[0].toUpperCase() + regFarm.season.slice(1) : null;
    setFarmProfile((p) => ({
      ...p,
      ...(region ? { regionId: region.id, npk: region.npkDefault } : {}),
      locationName: [regFarm.village, regFarm.district, regFarm.state].filter(Boolean).join(', '),
      ...(['Kharif', 'Rabi', 'Zaid'].includes(season) ? { season } : {}),
      weatherGPS: null,
    }));
    let cancelled = false;
    geocode(regFarm.district).then((r) => {
      const hit = (r.results || []).find((x) => (x.state || '').toLowerCase() === regFarm.state.toLowerCase());
      if (!cancelled && hit) {
        setFarmProfile((p) => ({ ...p, weatherPlace: [regFarm.district, regFarm.state, hit.latitude, hit.longitude] }));
      }
    }).catch(() => {});   // weather then falls back to the region's representative town
    return () => { cancelled = true; };
  }, [regKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Officer notification: community incidents awaiting review (database state, polled).
  const [officerBadges, setOfficerBadges] = useState({});
  const isOfficer = currentUser?.role === 'admin';
  useEffect(() => {
    if (!isOfficer) { setOfficerBadges({}); return undefined; }
    let alive = true;
    const tick = () => communitySummary()
      .then((d) => alive && setOfficerBadges({ overview: d.cards.pending_reviews }))
      .catch(() => {});
    tick();
    const t = setInterval(tick, 5000);
    return () => { alive = false; clearInterval(t); };
  }, [isOfficer, currentUser?.id]);

  // Session activity log (real, in-session events shown on the Dashboard)
  const [activities, setActivities] = useState([]);
  const logActivity = useCallback((text) => {
    setActivities((prev) => [{ id: `${Date.now()}-${Math.random()}`, text, at: new Date() }, ...prev].slice(0, 20));
  }, []);

  // Apply dark mode class to root body
  useEffect(() => {
    if (darkMode) {
      document.body.classList.add('dark-mode');
    } else {
      document.body.classList.remove('dark-mode');
    }
  }, [darkMode]);

  // Start a fresh activity log for every sign-in; land on the dashboard
  const userKey = currentUser ? `${currentUser.id ?? 'offline'}:${currentUser.email ?? ''}` : null;
  const userName = currentUser?.name;
  useEffect(() => {
    if (userKey) {
      setActivities([{ id: `signin-${Date.now()}`, text: `Signed in as ${userName}`, at: new Date() }]);
      setActiveTab('dashboard');
    }
  }, [userKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Record farm profile edits (debounced so typing doesn't flood the log)
  const lastProfile = useRef(farmProfile);
  useEffect(() => {
    if (lastProfile.current === farmProfile) return;
    lastProfile.current = farmProfile;
    const id = setTimeout(() => logActivity('Updated farm details'), 900);
    return () => clearTimeout(id);
  }, [farmProfile, logActivity]);

  // Scroll to top on module change
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [activeTab]);

  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;

  const navigate = useCallback(
    (tabId) => {
      if (activeTabRef.current !== tabId && tabId !== 'dashboard') {
        const item = findNavItem(tabId, 'en');
        if (item) logActivity(`Opened ${item.label}`);
      }
      setActiveTab(tabId);
    },
    [logActivity]
  );

  // 1. ENTRY ROUTE CHECK: If user is not logged in, render the AuthPage directly!
  if (!currentUser) {
    if (checking) return <div className="empty" style={{ minHeight: '100vh' }} role="status">Loading AgriSmart…</div>;
    return <AuthPage currentLang={currentLang} setLang={setLang} />;
  }

  // 2. ADMIN ROLE VIEW: If logged in as Admin / Extension Officer, render ONLY the Admin Dashboard!
  if (currentUser.role === 'admin') {
    const goOfficer = (id) => { setOfficerView(id); window.scrollTo({ top: 0 }); };
    return (
      <div className="app-shell">
        <OfficerNavigation activeView={officerView} setActiveView={goOfficer} badges={officerBadges} />

        <div className="main-col">
          <Header
            currentLang={currentLang}
            setLang={setLang}
            darkMode={darkMode}
            setDarkMode={setDarkMode}
            activeTab="admin"
            pageTitle={findOfficerNavItem(officerView)?.label}
          />

          <main className="content">
            <AdminDashboard mandiPrices={mandiPrices} setMandiPrices={setMandiPrices} currentLang={currentLang}
                            view={officerView} setView={goOfficer} />
          </main>

          <footer className="app-footer">
            <span><strong>AgriSmart</strong> — Agricultural Extension Officer Portal</span>
            <span>Alerts are delivered to farmers' AgriSmart inbox only</span>
          </footer>
        </div>

        <OfficerMobileNav activeView={officerView} setActiveView={goOfficer} badges={officerBadges} />
      </div>
    );
  }

  // 3. FARMER ROLE VIEW: Render the complete advisory platform for farmers
  const handleVoiceSearchRoute = (query) => {
    const q = query.toLowerCase();
    if (q.includes('disease') || q.includes('leaf') || q.includes('spot') || q.includes('blight')) {
      navigate('disease');
    } else if (q.includes('weather') || q.includes('rain') || q.includes('temp')) {
      navigate('weather');
    } else if (q.includes('water') || q.includes('irrigation') || q.includes('pump')) {
      navigate('irrigation');
    } else if (q.includes('fertilizer') || q.includes('pest') || q.includes('urea') || q.includes('dap')) {
      navigate('fertilizer');
    } else if (q.includes('price') || q.includes('mandi') || q.includes('market') || q.includes('rate')) {
      navigate('market');
    } else if (q.includes('harvest') || q.includes('history') || q.includes('profit')) {
      navigate('harvest');
    } else if (q.includes('satellite') || q.includes('ndvi') || q.includes('map')) {
      navigate('ndvi');
    } else if (q.includes('scheme') || q.includes('subsidy') || q.includes('kisan') || q.includes('insurance')) {
      navigate('schemes');
    } else if (q.includes('iot') || q.includes('sensor')) {
      navigate('iot');
    } else {
      navigate('cropRec');
    }
  };

  const openSoilCard = () => setIsSoilCardOpen(true);

  const renderActiveTabModule = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <Dashboard
            currentUser={currentUser}
            farmProfile={farmProfile}
            mandiPrices={mandiPrices}
            setActiveTab={navigate}
            activities={activities}
            onOpenSoilCard={openSoilCard}
          />
        );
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
      case 'settings':
        return (
          <SettingsPage
            farmProfile={farmProfile}
            setFarmProfile={setFarmProfile}
            currentLang={currentLang}
            setLang={setLang}
            darkMode={darkMode}
            setDarkMode={setDarkMode}
            onOpenSoilCard={openSoilCard}
          />
        );
      case 'alerts':
        return <AlertsInbox lang={currentLang} focusId={alertFocus} />;
      default:
        return <CropRecommendation farmProfile={farmProfile} currentLang={currentLang} />;
    }
  };

  const openAlerts = (id) => { setAlertFocus(id || null); navigate('alerts'); };

  return (
    // Keyed per user: logging out unmounts the provider, closing the alert stream and clearing that farmer's data.
    <AlertsProvider key={currentUser.id ?? 'offline'} user={currentUser}>
    <div className="app-shell">
      {/* Desktop sidebar */}
      <Navigation activeTab={activeTab} setActiveTab={navigate} currentLang={currentLang} />

      <div className="main-col">
        <Header
          currentLang={currentLang}
          setLang={setLang}
          darkMode={darkMode}
          setDarkMode={setDarkMode}
          farmProfile={farmProfile}
          onVoiceSearch={handleVoiceSearchRoute}
          activeTab={activeTab}
          onOpenSettings={() => navigate('settings')}
          onOpenAlerts={openAlerts}
        />

        {/* Critical officer alerts (non-modal) and new-alert notice */}
        <CriticalAlertBanner lang={currentLang} onOpen={openAlerts} />

        <main className="content" key={activeTab}>
          {renderActiveTabModule()}
        </main>

        <footer className="app-footer">
          <span><strong>AgriSmart</strong> — AI-powered crop advisory for Indian farmers</span>
          <span>Kisan Call Centre: <strong>1800-180-1551</strong> (toll-free)</span>
        </footer>
      </div>

      {/* Mobile bottom navigation */}
      <MobileNav activeTab={activeTab} setActiveTab={navigate} currentLang={currentLang} />

      {/* Floating AI Kisan Chatbot Widget */}
      <AgriChatbot currentLang={currentLang} />

      {/* Soil Health Card Modal */}
      <SoilHealthCardModal
        isOpen={isSoilCardOpen}
        onClose={() => setIsSoilCardOpen(false)}
        farmProfile={farmProfile}
      />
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
