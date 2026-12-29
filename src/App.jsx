import { useEffect, useMemo, useRef, useState } from 'react';
import BhavnagarMap from './components/BhavnagarMap.jsx';
import { DISTRICT_INFO, PLACES } from './data/bhavnagarData.js';
import { INITIAL_CITIZENS } from './data/citizens.js';
import { supabase } from './lib/supabaseClient.js';
import { heliAudio } from './utils/heliAudio.js';
import { vehicleAudio } from './utils/vehicleAudio.js';
import { darshanAudio } from './utils/darshanAudio.js';
import { walkAudio } from './utils/walkAudio.js';

const STORAGE_KEY = 'bhavnagar_citizens_v1';
const SKIP_MODAL_KEY = 'bhavnagar_modal_skipped_v1';
const MY_CITIZEN_KEY = 'bhavnagar_my_citizen_v1';

function loadLocalCitizens() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_CITIZENS;
    const saved = JSON.parse(raw);
    if (!Array.isArray(saved)) return INITIAL_CITIZENS;
    const map = new Map();
    INITIAL_CITIZENS.forEach((c) => map.set(c.handle.toLowerCase(), c));
    saved.forEach((c) => map.set(c.handle.toLowerCase(), c));
    return Array.from(map.values());
  } catch {
    return INITIAL_CITIZENS;
  }
}

export default function App() {
  const [lang, setLang] = useState('gu');
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState('');
  const [tab, setTab] = useState('all'); // 'all' | 'landmark' | 'taluka'
  const [selectedId, setSelectedId] = useState(null);
  const [flyCounter, setFlyCounter] = useState(0);
  const [autoTour, setAutoTour] = useState(false);

  const [citizens, setCitizens] = useState(() => (supabase ? [] : loadLocalCitizens()));
  const [searchQuery, setSearchQuery] = useState('');
  const [highlightedCitizen, setHighlightedCitizen] = useState(null);
  const [activeCitizen, setActiveCitizen] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [detailExpanded, setDetailExpanded] = useState(false);
  const [mobileListOpen, setMobileListOpen] = useState(false);
  const [timeOfDay, setTimeOfDay] = useState('day'); // 'day' | 'sunset' | 'night'
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [heliActive, setHeliActive] = useState(false);
  const [heliInfo, setHeliInfo] = useState(null);
  const [heliMuted, setHeliMuted] = useState(false);
  const [driveActive, setDriveActive] = useState(false);
  const [driveVehicle, setDriveVehicle] = useState('person');
  const [modeMenuOpen, setModeMenuOpen] = useState(false);
  const [firstPerson, setFirstPerson] = useState(false);
  const [sprintOn, setSprintOn] = useState(false);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const joyDragRef = useRef({ active: false, pointerId: null, cx: 0, cy: 0 });
  const [steerLeft, setSteerLeft] = useState(false);
  const [steerRight, setSteerRight] = useState(false);
  const [pedalGas, setPedalGas] = useState(false);
  const [pedalBrake, setPedalBrake] = useState(false);
  const heliActiveRef = useRef(false);
  heliActiveRef.current = heliActive;
  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;
  const [driveSpeed, setDriveSpeed] = useState(0);
  const [outsideDistrict, setOutsideDistrict] = useState(false);
  const [vehicleSubmerged, setVehicleSubmerged] = useState(false);
  const [nearNishkalank, setNearNishkalank] = useState(false);
  const [nearAlang, setNearAlang] = useState(false);
  const [nearTrafficCar, setNearTrafficCar] = useState(false);
  const [nearTrafficType, setNearTrafficType] = useState(null);
  const [nearParkedVehicle, setNearParkedVehicle] = useState(null);
  const [darshanActive, setDarshanActive] = useState(false);
  const [darshanArrived, setDarshanArrived] = useState(false);
  const [darshanExiting, setDarshanExiting] = useState(false);
  const [darshanWalkTrigger, setDarshanWalkTrigger] = useState(0);
  const [darshanExitTrigger, setDarshanExitTrigger] = useState(0);
  const [garlandBurst, setGarlandBurst] = useState(0);
  const [biliBurst, setBiliBurst] = useState(0);
  const [petalBurst, setPetalBurst] = useState(0);
  const [tideLevel, setTideLevel] = useState(0.3);

  const startNishkalankDarshan = () => {
    setHeliActive(false);
    setDetailExpanded(false);
    setDriveVehicle('person');
    setDriveActive(true);
    setDarshanArrived(false);
    setDarshanExiting(false);
    setDarshanActive(true);
    setDarshanWalkTrigger((c) => c + 1);
  };

  const exitNishkalankDarshan = () => {
    setDarshanExiting(true);
    setDarshanExitTrigger((c) => c + 1);
  };
  const [driveMuted, setDriveMuted] = useState(false);
  const driveInputRef = useRef(null);
  const miniMapRef = useRef(null);
  const [newHandle, setNewHandle] = useState('');
  const [newTaluka, setNewTaluka] = useState('');
  const [toastMsg, setToastMsg] = useState('');
  const isReelMode = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('reel') === '1';
  const [reelCaption, setReelCaption] = useState({ text: '', badge: '' });

  useEffect(() => {
    if (!isReelMode) return;
    window.__REEL_APP__ = {
      setTimeOfDay,
      setHeliActive,
      setDriveActive,
      setDriveVehicle,
      setDarshanActive,
      setBiliBurst,
      setGarlandBurst,
      setPetalBurst,
      setSelectedId,
      setFlyCounter,
      setCaption: (text, badge = '') => setReelCaption({ text, badge }),
      enterNearest: () => {
        const v = driveInputRef.current?.enterNearest?.();
        if (v) setDriveVehicle(v);
        return v;
      },
      setDriveInput: (k, v) => driveInputRef.current?.setInput?.(k, v),
    };
    return () => {
      delete window.__REEL_APP__;
    };
  }, [isReelMode]);

  const normalizedInputHandle = useMemo(() => {
    let clean = newHandle.trim().replace(/\s+/g, '').toLowerCase();
    if (!clean) return '';
    return clean.startsWith('@') ? clean : `@${clean}`;
  }, [newHandle]);

  const existingCitizen = useMemo(
    () =>
      normalizedInputHandle
        ? citizens.find((c) => c.handle.toLowerCase() === normalizedInputHandle) || null
        : null,
    [citizens, normalizedInputHandle]
  );

  useEffect(() => {
    if (heliActive) {
      heliAudio.start();
    } else {
      heliAudio.stop();
    }
  }, [heliActive]);

  useEffect(() => () => heliAudio.stop(), []);

  useEffect(() => {
    if (driveActive && driveVehicle !== 'person') {
      vehicleAudio.start(driveVehicle);
    } else {
      vehicleAudio.stop();
    }
  }, [driveActive, driveVehicle]);

  useEffect(() => {
    if (driveActive && driveVehicle !== 'person') {
      vehicleAudio.setSpeed(driveSpeed, driveVehicle);
    }
  }, [driveSpeed, driveVehicle, driveActive]);

  useEffect(() => () => vehicleAudio.stop(), []);

  useEffect(() => {
    if (supabase) return; // Use strict DB state when Supabase is connected
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(citizens));
    } catch {
      // ignore storage quota errors
    }
  }, [citizens]);

  // Real-time Supabase sync (shows strictly DB-fetched values)
  useEffect(() => {
    if (!supabase) return;

    const fetchAll = () => {
      supabase
        .from('citizens')
        .select('handle, taluka')
        .order('created_at', { ascending: true })
        .then(({ data, error }) => {
          if (error) {
            console.error('Supabase fetch error:', error.message);
            return;
          }
          if (Array.isArray(data)) {
            setCitizens(data.filter((c) => c?.handle && c?.taluka));
          }
        });
    };

    fetchAll();
    const pollTimer = setInterval(fetchAll, 10000);

    const channel = supabase
      .channel('citizens-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'citizens' },
        () => {
          fetchAll();
        }
      )
      .subscribe();

    return () => {
      clearInterval(pollTimer);
      supabase.removeChannel(channel);
    };
  }, []);

  // Show "Build a house in your name" prompt 12s after opening only if not skipped before
  useEffect(() => {
    if (isReelMode) return;
    try {
      if (localStorage.getItem(SKIP_MODAL_KEY) === '1') return;
    } catch {
      // ignore
    }
    const timer = setTimeout(() => {
      if (!heliActiveRef.current && !selectedIdRef.current) {
        setShowAddModal(true);
      }
    }, 12000);
    return () => clearTimeout(timer);
  }, [isReelMode]);

  const ui = DISTRICT_INFO[lang];
  const landmarks = useMemo(() => PLACES.filter((p) => p.kind === 'landmark'), []);
  const talukas = useMemo(() => PLACES.filter((p) => p.kind === 'taluka'), []);

  const citizenCountByTaluka = useMemo(() => {
    const counts = {};
    citizens.forEach((c) => {
      counts[c.taluka] = (counts[c.taluka] || 0) + 1;
    });
    return counts;
  }, [citizens]);

  const leaderboard = useMemo(() => {
    return talukas
      .map((t) => ({ ...t, count: citizenCountByTaluka[t.id] || 0 }))
      .sort((a, b) => b.count - a.count);
  }, [talukas, citizenCountByTaluka]);

  const filteredPlaces = useMemo(() => {
    if (tab === 'all') return PLACES;
    return PLACES.filter((p) => p.kind === tab);
  }, [tab]);

  const selectedPlace = useMemo(
    () => PLACES.find((p) => p.id === selectedId) || null,
    [selectedId]
  );

  const selectedTalukaCitizens = useMemo(() => {
    if (!selectedPlace) return [];
    const list = citizens.filter((c) => c.taluka === selectedPlace.id);
    const q = searchQuery.trim().toLowerCase().replace(/^@/, '');
    if (!q) return list;
    return list.filter((c) => c.handle.toLowerCase().replace(/^@/, '').includes(q));
  }, [citizens, selectedPlace, searchQuery]);

  // Auto-Tour cycles through the 6 hero landmarks
  useEffect(() => {
    if (!autoTour) return;
    let idx = Math.max(
      0,
      landmarks.findIndex((p) => p.id === selectedId)
    );
    if (!selectedId) {
      setSelectedId(landmarks[0].id);
      setFlyCounter((c) => c + 1);
    }

    const timer = setInterval(() => {
      idx = (idx + 1) % landmarks.length;
      setSelectedId(landmarks[idx].id);
      setFlyCounter((c) => c + 1);
    }, 5500);

    return () => clearInterval(timer);
  }, [autoTour, landmarks, selectedId]);

  const handleSelectPlace = (id) => {
    setAutoTour(false);
    setHeliActive(false);
    setHeliInfo(null);
    setDriveActive(false);
    setHighlightedCitizen(null);
    setActiveCitizen(null);
    setSearchQuery('');
    setDetailExpanded(false);
    setMobileListOpen(false);
    setSelectedId(id);
    setFlyCounter((c) => c + 1);
  };

  const handleReset = () => {
    setAutoTour(false);
    setHeliActive(false);
    setHeliInfo(null);
    setDriveActive(false);
    setHighlightedCitizen(null);
    setActiveCitizen(null);
    setSearchQuery('');
    setDetailExpanded(false);
    setMobileListOpen(false);
    setSelectedId(null);
    setFlyCounter((c) => c + 1);
  };

  const cycleTimeOfDay = () => {
    setTimeOfDay((m) => (m === 'day' ? 'sunset' : m === 'sunset' ? 'night' : 'day'));
  };

  const dismissAddModal = (rememberSkip = true) => {
    setShowAddModal(false);
    if (rememberSkip) {
      try {
        localStorage.setItem(SKIP_MODAL_KEY, '1');
      } catch {
        // ignore
      }
    }
  };

  const openAddModal = (talukaId = '') => {
    const resolvedTaluka =
      talukaId || (selectedPlace?.kind === 'taluka' ? selectedPlace.id : '');
    setNewTaluka(resolvedTaluka);
    setShowAddModal(true);
  };

  const handleAddCitizen = async (e) => {
    e.preventDefault();
    if (!normalizedInputHandle || !newTaluka) return;
    const clean = normalizedInputHandle;
    const isUpdate = Boolean(existingCitizen);

    const entry = { handle: clean, taluka: newTaluka };
    try {
      localStorage.setItem(MY_CITIZEN_KEY, JSON.stringify(entry));
      localStorage.setItem(SKIP_MODAL_KEY, '1');
    } catch {
      // ignore
    }
    setCitizens((prev) => {
      const filtered = prev.filter((c) => c.handle.toLowerCase() !== clean);
      return [...filtered, entry];
    });
    setNewHandle('');
    setShowAddModal(false);
    setAutoTour(false);
    setHighlightedCitizen(clean);
    setActiveCitizen(entry);
    setSelectedId(newTaluka);
    setFlyCounter((c) => c + 1);

    const talukaName = PLACES.find((p) => p.id === newTaluka)?.[lang].name || newTaluka;
    setToastMsg(
      isUpdate
        ? lang === 'gu'
          ? `🔄 ${clean} નું ઘર ${talukaName} માં અપડેટ થયું!`
          : `🔄 Updated ${clean}'s house to ${talukaName}!`
        : lang === 'gu'
          ? `🏠 ${clean} નું ઘર ${talukaName} માં બની ગયું!`
          : `🏠 Built ${clean}'s house in ${talukaName}!`
    );
    setTimeout(() => setToastMsg(''), 4000);

    if (supabase) {
      const { error } = await supabase.from('citizens').upsert(entry, { onConflict: 'handle' });
      if (error) {
        console.error('Supabase save error:', error.message);
      }
    }
  };

  const isRacingMode = driveActive && driveVehicle !== 'person' && !darshanActive;
  return (
    <div className={`map-root${isReelMode ? ' reel-mode' : ''}${isRacingMode ? ' racing-mode' : ''}`}>
      {isReelMode && (
        <style>{`
          .map-root.reel-mode .hud-top,
          .map-root.reel-mode .hud-bottom,
          .map-root.reel-mode .drive-hud,
          .map-root.reel-mode .drive-arrows,
          .map-root.reel-mode .virtual-joystick,
          .map-root.reel-mode .drive-action-cluster,
          .map-root.reel-mode .modal-backdrop,
          .map-root.reel-mode .darshan-float-btn,
          .map-root.reel-mode .outside-district-badge,
          .map-root.reel-mode .heli-hud,
          .map-root.reel-mode .toast-pill,
          .map-root.reel-mode .places-toggle,
          .map-root.reel-mode .places-drawer,
          .map-root.reel-mode .darshan-bar,
          .map-root.reel-mode .hud-side-drawer {
            display: none !important;
          }
        `}</style>
      )}
      {isReelMode && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            pointerEvents: 'none',
            zIndex: 90,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: '28px 20px 64px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div
              style={{
                background: 'rgba(15, 23, 42, 0.78)',
                border: '1.5px solid rgba(250, 204, 21, 0.7)',
                borderRadius: '999px',
                padding: '6px 14px',
                color: '#fef08a',
                fontWeight: 800,
                fontSize: '13px',
                letterSpacing: '0.04em',
                backdropFilter: 'blur(8px)',
              }}
            >
              🗺️ BHAVNAGAR 3D · LIVE
            </div>
            {reelCaption.badge && (
              <div
                style={{
                  background: 'rgba(234, 88, 12, 0.9)',
                  borderRadius: '999px',
                  padding: '6px 12px',
                  color: '#ffffff',
                  fontWeight: 800,
                  fontSize: '12px',
                }}
              >
                {reelCaption.badge}
              </div>
            )}
          </div>
          {reelCaption.text && (
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '26px' }}>
              <div
                style={{
                  background: 'rgba(10, 15, 28, 0.84)',
                  border: '1.5px solid rgba(250, 204, 21, 0.55)',
                  borderRadius: '16px',
                  padding: '12px 18px',
                  color: '#ffffff',
                  fontWeight: 800,
                  fontSize: '20px',
                  lineHeight: 1.35,
                  textAlign: 'center',
                  maxWidth: '92%',
                  textShadow: '0 2px 6px rgba(0,0,0,0.8)',
                  boxShadow: '0 8px 28px rgba(0,0,0,0.45)',
                }}
              >
                {reelCaption.text}
              </div>
            </div>
          )}
        </div>
      )}
      <BhavnagarMap
        lang={lang}
        selectedId={selectedId}
        flyCounter={flyCounter}
        citizens={citizens}
        highlightedCitizen={highlightedCitizen}
        timeOfDay={timeOfDay}
        heliActive={heliActive}
        driveActive={driveActive}
        driveVehicle={driveVehicle}
        firstPerson={firstPerson}
        darshanActive={darshanActive}
        darshanWalkTrigger={darshanWalkTrigger}
        darshanExitTrigger={darshanExitTrigger}
        garlandBurst={garlandBurst}
        biliBurst={biliBurst}
        petalBurst={petalBurst}
        driveInputRef={driveInputRef}
        miniMapRef={miniMapRef}
        onHeliProgress={setHeliInfo}
        onTideChange={setTideLevel}
        onDarshanArrive={() => {
          setDarshanArrived(true);
          darshanAudio.playOmChime();
        }}
        onDarshanExitDone={() => {
          setDarshanActive(false);
          setDarshanArrived(false);
          setDarshanExiting(false);
        }}
        onVehicleChange={(v) => setDriveVehicle(v)}
        onDriveSpeed={(info) => {
          if (typeof info === 'number') {
            setDriveSpeed(info);
          } else if (info) {
            setDriveSpeed(info.kmh);
            setOutsideDistrict(Boolean(info.outsideDistrict));
            setNearNishkalank(Boolean(info.nearNishkalank));
            setNearAlang(Boolean(info.nearAlang));
            setNearTrafficCar(Boolean(info.nearTrafficCar));
            setNearTrafficType(info.nearTrafficType || null);
            setNearParkedVehicle(info.nearParkedVehicle || null);
            setVehicleSubmerged(Boolean(info.vehicleSubmerged));
          }
        }}
        onSelectPlace={handleSelectPlace}
        onReady={() => setMapReady(true)}
        onError={(msg) => setMapError(msg)}
        onSelectCitizen={(c) => {
          setAutoTour(false);
          setHeliActive(false);
          setDriveActive(false);
          setHighlightedCitizen(c.handle);
          setActiveCitizen(c);
          setSelectedId(c.taluka);
          setFlyCounter((n) => n + 1);
        }}
      />

      {/* 3D Map Loading & Error Recovery Overlay */}
      {!mapReady && !mapError && !isReelMode && (
        <div className="map-loading-overlay">
          <div className="map-loading-card">
            <div className="map-spinner" />
            <strong>
              {lang === 'gu' ? '🗺️ ભાવનગર 3D નકશો લોડ થઈ રહ્યો છે...' : '🗺️ Loading Bhavnagar 3D Map...'}
            </strong>
            <span>{lang === 'gu' ? 'કૃપા કરીને થોડી સેકન્ડ રાહ જુઓ' : 'Preparing terrain, roads & landmarks'}</span>
          </div>
        </div>
      )}
      {mapError && (
        <div className="map-loading-overlay">
          <div className="map-loading-card">
            <strong>⚠️ {lang === 'gu' ? '3D નકશો લોડ કરવામાં સમસ્યા આવી' : 'Unable to load 3D Map'}</strong>
            <span>{mapError}</span>
            <button type="button" className="pill-btn gold" onClick={() => window.location.reload()}>
              🔄 {lang === 'gu' ? 'ફરી લોડ કરો' : 'Reload 3D Map'}
            </button>
          </div>
        </div>
      )}

      {/* Top HUD (hidden when driving Car/Bike for a clean racing-game view) */}
      {!(driveActive && driveVehicle !== 'person' && !darshanActive) && (
      <header className="hud-top">
        <div className="brand-card">
          <div className="brand-row">
            <h1>{ui.title}</h1>
            {leaderboard[0]?.count > 0 && (
              <button
                type="button"
                className="leader-pill"
                onClick={() => setShowLeaderboard((s) => !s)}
              >
                🏆 #1 {leaderboard[0][lang].name} ({leaderboard[0].count})
              </button>
            )}
          </div>
          <p>
            {ui.subtitle} · 👥 {citizens.length} {lang === 'gu' ? 'નાગરિકો' : 'Citizens'} ·{' '}
            {supabase ? '🟢 Live' : '💾 Local'}
          </p>
        </div>

        <div className="top-actions">
          <button
            type="button"
            className="pill-btn insta"
            onClick={() => openAddModal()}
          >
            🏠 {lang === 'gu' ? 'તમારું ઘર બનાવો' : 'Build Your House'}
          </button>
          <button
            type="button"
            className={`pill-btn ${heliActive ? 'active' : ''}`}
            onClick={() => {
              setAutoTour(false);
              setDriveActive(false);
              setHeliActive((v) => {
                if (v) setHeliInfo(null);
                return !v;
              });
            }}
          >
            {heliActive
              ? (lang === 'gu' ? '⏹ 🚁 બંધ' : '⏹ 🚁 Stop')
              : (lang === 'gu' ? '🚁 હેલિકોપ્ટર' : '🚁 Tour')}
          </button>
          <button
            type="button"
            className={`pill-btn ${driveActive && driveVehicle === 'person' ? 'active' : ''}`}
            onClick={() => {
              setAutoTour(false);
              setHeliActive(false);
              setHeliInfo(null);
              setModeMenuOpen(false);
              if (driveActive && driveVehicle === 'person') {
                setDriveActive(false);
              } else {
                setDriveVehicle('person');
                setDriveActive(true);
              }
            }}
          >
            {driveActive && driveVehicle === 'person'
              ? (lang === 'gu' ? '⏹ બંધ' : '⏹ Walk')
              : (lang === 'gu' ? '🚶 ચાલો' : '🚶 Walk')}
          </button>
          <button
            type="button"
            className={`pill-btn ${driveActive && driveVehicle !== 'person' ? 'active' : ''}`}
            onClick={() => {
              setAutoTour(false);
              setHeliActive(false);
              setHeliInfo(null);
              setDriveSpeed(0);
              setModeMenuOpen(false);
              if (driveActive && driveVehicle !== 'person') {
                setDriveActive(false);
              } else {
                setDriveVehicle('car');
                setDriveActive(true);
              }
            }}
          >
            {driveActive && driveVehicle !== 'person'
              ? (lang === 'gu' ? '⏹ બંધ' : '⏹ Drive')
              : (lang === 'gu' ? '🚗 ચલાવો' : '🚗 Drive')}
          </button>
          <button type="button" className="pill-btn" onClick={cycleTimeOfDay}>
            {timeOfDay === 'day'
              ? (lang === 'gu' ? '☀️ દિવસ' : '☀️ Day')
              : timeOfDay === 'sunset'
                ? (lang === 'gu' ? '🌅 સાંજ' : '🌅 Sunset')
                : (lang === 'gu' ? '🌙 રાત' : '🌙 Night')}
          </button>
          <button
            type="button"
            className="pill-btn"
            onClick={() => setLang((l) => (l === 'gu' ? 'en' : 'gu'))}
          >
            {lang === 'gu' ? '🌐 EN' : '🌐 ગુજ'}
          </button>
          <button
            type="button"
            className={`pill-btn ${autoTour ? 'active' : 'gold'}`}
            onClick={() => {
              setHeliActive(false);
              setDriveActive(false);
              setAutoTour((t) => !t);
            }}
          >
            {autoTour ? `⏹ ${ui.stopTourBtn}` : `▶ ${ui.tourBtn}`}
          </button>
          <button type="button" className="pill-btn" onClick={handleReset}>
            🗺️ {ui.resetBtn}
          </button>
        </div>
      </header>
      )}

      {/* Leaderboard Dropdown */}
      {showLeaderboard && (
        <div className="floating-popover leader-popover">
          <div className="popover-head">
            <strong>🏆 {lang === 'gu' ? 'તાલુકા લીડરબોર્ડ' : 'Taluka Leaderboard'}</strong>
            <button type="button" className="close-btn" onClick={() => setShowLeaderboard(false)}>
              ×
            </button>
          </div>
          {leaderboard.slice(0, 5).map((t, idx) => (
            <button
              key={t.id}
              type="button"
              className="leader-row"
              onClick={() => {
                setShowLeaderboard(false);
                handleSelectPlace(t.id);
              }}
            >
              <span>{['🥇', '🥈', '🥉', '4️⃣', '5️⃣'][idx]} {t[lang].name}</span>
              <span className="pop-badge">👥 {t.count}</span>
            </button>
          ))}
        </div>
      )}

      {/* Live Helicopter District Tour HUD */}
      {heliActive && (
        <div className="heli-hud">
          <span>
            🚁 {lang === 'gu' ? 'સમગ્ર ભાવનગર ટૂર' : 'Bhavnagar District Tour'}
            {heliInfo?.place ? ` · ${heliInfo.place.icon} ${heliInfo.place[lang].name}` : ''}
          </span>
          <button
            type="button"
            className="mini-add-btn"
            onClick={() => {
              const next = !heliMuted;
              setHeliMuted(next);
              heliAudio.setMuted(next);
            }}
            aria-label="Toggle helicopter sound"
          >
            {heliMuted ? '🔇' : '🔊'}
          </button>
          <button
            type="button"
            className="mini-add-btn"
            onClick={() => {
              setHeliActive(false);
              setHeliInfo(null);
            }}
          >
            ✕
          </button>
        </div>
      )}

      {/* Live Walk / Drive Mode HUD, Virtual Joystick & Action Buttons */}
      {driveActive && !darshanActive && (
        <>
          {vehicleSubmerged && driveVehicle !== 'person' && (
            <div className="under-dev-banner">
              💧 {lang === 'gu'
                ? 'ગાડી પાણીમાં ફસાઈ ગઈ! રિવર્સ કરો અથવા 🚶 Walk લો'
                : 'Vehicle stuck in water! Reverse out or switch to 🚶 Walk'}
            </div>
          )}
          {outsideDistrict && !vehicleSubmerged && (
            <div className="under-dev-banner">
              🚧 {lang === 'gu'
                ? 'અંડર ડેવલપમેન્ટ · ભાવનગર જિલ્લાની બહાર (અમરેલી / બોટાદ / અમદાવાદ ટૂંક સમયમાં!)'
                : 'Under Development · Outside Bhavnagar District (Coming Soon!)'}
            </div>
          )}
          {nearAlang && !darshanActive && (
            <div className="outside-district-badge" style={{ top: '64px', background: 'rgba(15, 23, 42, 0.88)', borderColor: '#f59e0b', color: '#fef08a' }}>
              🚢 {lang === 'gu'
                ? 'આ જુઓ અલંગ! જહાજ તૂટે છે, તણખા ઉડે છે, ક્રેન ચાલે છે, મજૂરો કામ કરે છે.'
                : 'Look at Alang! Ships breaking, sparks flying, cranes running, workers in action.'}
            </div>
          )}
          {nearNishkalank && !darshanActive && (
            <button
              type="button"
              className="darshan-float-btn"
              onClick={startNishkalankDarshan}
            >
              🙏 {lang === 'gu' ? 'નિષ્કલંક મહાદેવ દર્શન કરો' : 'Take Nishkalank Darshan'}
            </button>
          )}
          {driveVehicle === 'person' && (nearParkedVehicle || nearTrafficCar) && !darshanActive && (
            <button
              type="button"
              className="darshan-float-btn"
              style={{ bottom: nearNishkalank ? '156px' : '112px' }}
              onClick={() => {
                const entered = driveInputRef.current?.enterNearest?.();
                if (entered) setDriveVehicle(entered);
              }}
            >
              🛞 {nearParkedVehicle === 'bike'
                ? (lang === 'gu' ? 'બાઈક ચલાવો' : 'Ride Bike')
                : nearParkedVehicle === 'car'
                  ? (lang === 'gu' ? 'કારમાં બેસી ચલાવો' : 'Enter & Drive Car')
                  : nearTrafficType === 'bike'
                    ? (lang === 'gu' ? 'રાઈડરને ઉતારી બાઈક ચલાવો' : 'Take & Ride Bike')
                    : (lang === 'gu' ? 'ડ્રાઈવરને કાઢી કાર ચલાવો' : 'Pull Driver & Drive')}
            </button>
          )}
          {driveVehicle === 'person' ? (
            <div className="drive-hud">
              <div className="drive-top-row">
                <span className="mini-info-btn active" style={{ cursor: 'default' }}>
                  🚶 {lang === 'gu' ? 'ફરો (ટચથી જુઓ)' : 'Walk (Drag to Look)'}
                </span>
                <button
                  type="button"
                  className={`mini-info-btn ${firstPerson ? 'active' : ''}`}
                  onClick={() => setFirstPerson((f) => !f)}
                  title="Toggle 1st / 3rd Person Camera"
                >
                  {firstPerson ? '👁️ 1st' : '🎥 3rd'}
                </button>
                <button
                  type="button"
                  className="mini-add-btn"
                  onClick={() => {
                    const next = !driveMuted;
                    setDriveMuted(next);
                    vehicleAudio.setMuted(next);
                    walkAudio.setMuted(next);
                  }}
                  aria-label="Toggle walking sound"
                >
                  {driveMuted ? '🔇' : '🔊'}
                </button>
                <button
                  type="button"
                  className="mini-add-btn"
                  onClick={() => {
                    setModeMenuOpen(false);
                    setDriveActive(false);
                  }}
                >
                  ✕
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Clean Racing-Game Top HUD (MR RACER style) */}
              <div className="race-top-bar">
                <div className="race-top-left">
                  <button
                    type="button"
                    className="race-icon-btn"
                    onClick={() => {
                      setModeMenuOpen(false);
                      setDriveActive(false);
                    }}
                    title={lang === 'gu' ? 'મેપ પર પાછા જાઓ' : 'Back to Map'}
                  >
                    ‹
                  </button>
                  <div className="mode-picker-wrap">
                    {modeMenuOpen && (
                      <div className="mode-picker-menu race-menu-down">
                        <button
                          type="button"
                          className={`mode-option-btn ${driveVehicle === 'car' ? 'active' : ''}`}
                          onClick={() => {
                            setDriveVehicle('car');
                            setModeMenuOpen(false);
                          }}
                        >
                          🚗 Car
                        </button>
                        <button
                          type="button"
                          className={`mode-option-btn ${driveVehicle === 'bike' ? 'active' : ''}`}
                          onClick={() => {
                            setDriveVehicle('bike');
                            setModeMenuOpen(false);
                          }}
                        >
                          🏍️ Bike
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      className="race-pill-btn"
                      onClick={() => setModeMenuOpen((o) => !o)}
                    >
                      {driveVehicle === 'car' ? '🚗' : '🏍️'} ▾
                    </button>
                  </div>
                  <button
                    type="button"
                    className="race-pill-btn"
                    onClick={() => {
                      setModeMenuOpen(false);
                      setDriveVehicle('person');
                    }}
                    title="Exit Vehicle (F)"
                  >
                    🚶 {lang === 'gu' ? 'બહાર' : 'Exit'}
                  </button>
                  <button
                    type="button"
                    className="race-pill-btn"
                    onClick={() => {
                      const next = !driveMuted;
                      setDriveMuted(next);
                      vehicleAudio.setMuted(next);
                      walkAudio.setMuted(next);
                    }}
                    aria-label="Toggle sound"
                  >
                    {driveMuted ? '🔇' : '🔊'}
                  </button>
                </div>

                <div className="race-top-right">
                  <div className="race-telemetry">
                    <div className="race-stat">
                      <span className="race-lbl">KPH</span>
                      <strong className="race-val gold">{driveSpeed}</strong>
                    </div>
                  </div>
                  <canvas
                    ref={miniMapRef}
                    width={104}
                    height={104}
                    className="race-minimap"
                  />
                </div>
              </div>

              {/* Bottom-Left: < > Left / Right Racing Steering Buttons */}
              <div className="race-steer-arrows">
                <button
                  type="button"
                  className={`race-steer-btn ${steerLeft ? 'pressed' : ''}`}
                  onPointerDown={() => {
                    setSteerLeft(true);
                    driveInputRef.current?.setInput?.('left', true);
                  }}
                  onPointerUp={() => {
                    setSteerLeft(false);
                    driveInputRef.current?.setInput?.('left', false);
                  }}
                  onPointerLeave={() => {
                    setSteerLeft(false);
                    driveInputRef.current?.setInput?.('left', false);
                  }}
                  onPointerCancel={() => {
                    setSteerLeft(false);
                    driveInputRef.current?.setInput?.('left', false);
                  }}
                  aria-label="Steer Left"
                >
                  <svg viewBox="0 0 24 24" className="steer-chevron" aria-hidden="true">
                    <path d="M15.5 4.5 L8 12 L15.5 19.5" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span className="pedal-tag">{lang === 'gu' ? 'ડાબે' : 'LEFT'}</span>
                </button>
                <button
                  type="button"
                  className={`race-steer-btn ${steerRight ? 'pressed' : ''}`}
                  onPointerDown={() => {
                    setSteerRight(true);
                    driveInputRef.current?.setInput?.('right', true);
                  }}
                  onPointerUp={() => {
                    setSteerRight(false);
                    driveInputRef.current?.setInput?.('right', false);
                  }}
                  onPointerLeave={() => {
                    setSteerRight(false);
                    driveInputRef.current?.setInput?.('right', false);
                  }}
                  onPointerCancel={() => {
                    setSteerRight(false);
                    driveInputRef.current?.setInput?.('right', false);
                  }}
                  aria-label="Steer Right"
                >
                  <svg viewBox="0 0 24 24" className="steer-chevron" aria-hidden="true">
                    <path d="M8.5 4.5 L16 12 L8.5 19.5" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span className="pedal-tag">{lang === 'gu' ? 'જમણે' : 'RIGHT'}</span>
                </button>
              </div>

              {/* Bottom-Right: Brake & Accelerator Pedals ONLY */}
              <div className="race-pedals">
                <button
                  type="button"
                  className={`race-pedal brake ${pedalBrake ? 'pressed' : ''}`}
                  onPointerDown={() => {
                    setPedalBrake(true);
                    driveInputRef.current?.setInput?.('backward', true);
                  }}
                  onPointerUp={() => {
                    setPedalBrake(false);
                    driveInputRef.current?.setInput?.('backward', false);
                  }}
                  onPointerLeave={() => {
                    setPedalBrake(false);
                    driveInputRef.current?.setInput?.('backward', false);
                  }}
                  onPointerCancel={() => {
                    setPedalBrake(false);
                    driveInputRef.current?.setInput?.('backward', false);
                  }}
                  aria-label="Brake or Reverse"
                >
                  <span className="pedal-ribs" />
                  <span className="pedal-tag">{lang === 'gu' ? 'બ્રેક' : 'BRAKE'}</span>
                </button>
                <button
                  type="button"
                  className={`race-pedal gas ${pedalGas ? 'pressed' : ''}`}
                  onPointerDown={() => {
                    setPedalGas(true);
                    driveInputRef.current?.setInput?.('forward', true);
                  }}
                  onPointerUp={() => {
                    setPedalGas(false);
                    driveInputRef.current?.setInput?.('forward', false);
                  }}
                  onPointerLeave={() => {
                    setPedalGas(false);
                    driveInputRef.current?.setInput?.('forward', false);
                  }}
                  onPointerCancel={() => {
                    setPedalGas(false);
                    driveInputRef.current?.setInput?.('forward', false);
                  }}
                  aria-label="Accelerator"
                >
                  <span className="pedal-ribs tall" />
                  <span className="pedal-tag">{lang === 'gu' ? 'રેસ' : 'GAS'}</span>
                </button>
              </div>
            </>
          )}

          {/* Virtual Joystick ONLY in Walk mode (paired with camera-relative movement & 360° look!) */}
          {driveVehicle === 'person' && (
            <div
              className="virtual-joystick"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                const rect = e.currentTarget.getBoundingClientRect();
                const cx = rect.left + rect.width / 2;
                const cy = rect.top + rect.height / 2;
                joyDragRef.current = { active: true, pointerId: e.pointerId, cx, cy };
                const maxR = 34;
                const dx = e.clientX - cx;
                const dy = e.clientY - cy;
                const dist = Math.hypot(dx, dy);
                const clamped = dist > maxR ? maxR / dist : 1;
                const kx = dx * clamped;
                const ky = dy * clamped;
                setJoyKnob({ x: kx, y: ky });
                driveInputRef.current?.setJoystick?.(kx / maxR, -ky / maxR);
              }}
              onPointerMove={(e) => {
                if (!joyDragRef.current.active || joyDragRef.current.pointerId !== e.pointerId) return;
                const { cx, cy } = joyDragRef.current;
                const maxR = 34;
                const dx = e.clientX - cx;
                const dy = e.clientY - cy;
                const dist = Math.hypot(dx, dy);
                const clamped = dist > maxR ? maxR / dist : 1;
                const kx = dx * clamped;
                const ky = dy * clamped;
                setJoyKnob({ x: kx, y: ky });
                driveInputRef.current?.setJoystick?.(kx / maxR, -ky / maxR);
              }}
              onPointerUp={(e) => {
                if (joyDragRef.current.pointerId !== e.pointerId) return;
                joyDragRef.current.active = false;
                setJoyKnob({ x: 0, y: 0 });
                driveInputRef.current?.setJoystick?.(0, 0);
              }}
              onPointerCancel={() => {
                joyDragRef.current.active = false;
                setJoyKnob({ x: 0, y: 0 });
                driveInputRef.current?.setJoystick?.(0, 0);
              }}
            >
              <div
                className="joystick-thumb"
                style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
              />
            </div>
          )}

          {/* Bottom-Right Walk Action Buttons (Sprint & Jump only — no arrow buttons!) */}
          {driveVehicle === 'person' && (
            <div className="drive-action-cluster">
              <button
                type="button"
                className={`action-circle-btn ${sprintOn ? 'active' : ''}`}
                onClick={() => {
                  const next = !sprintOn;
                  setSprintOn(next);
                  driveInputRef.current?.setInput?.('sprint', next);
                }}
                aria-label="Toggle Sprint"
              >
                🏃
              </button>
              <button
                type="button"
                className="action-circle-btn jump"
                onPointerDown={() => driveInputRef.current?.setInput?.('jump', true)}
                onPointerUp={() => driveInputRef.current?.setInput?.('jump', false)}
                onPointerCancel={() => driveInputRef.current?.setInput?.('jump', false)}
                aria-label="Jump"
              >
                ⏫
              </button>
            </div>
          )}
        </>
      )}

      {/* Mobile Places Toggle Button (hidden while Walk/Drive HUD is active) */}
      {!driveActive && (
        <button
          type="button"
          className="mobile-places-toggle"
          onClick={() => setMobileListOpen((o) => !o)}
        >
          📍 {lang === 'gu' ? `સ્થળો (${PLACES.length})` : `Places (${PLACES.length})`}
        </button>
      )}

      {/* Left Places Drawer */}
      <aside className={`places-panel ${mobileListOpen ? 'mobile-open' : ''}`}>
        <div className="tabs">
          <button
            type="button"
            className={`tab-btn ${tab === 'all' ? 'active' : ''}`}
            onClick={() => setTab('all')}
          >
            {ui.allTab}
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'landmark' ? 'active' : ''}`}
            onClick={() => setTab('landmark')}
          >
            {ui.landmarksTab}
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'taluka' ? 'active' : ''}`}
            onClick={() => setTab('taluka')}
          >
            {ui.talukasTab}
          </button>
        </div>

        <div className="places-list">
          {filteredPlaces.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`place-item ${selectedId === p.id ? 'active' : ''}`}
              onClick={() => handleSelectPlace(p.id)}
            >
              <span className="ico">{p.icon}</span>
              <span className="meta">
                <span className="title">
                  {p[lang].name}
                  {citizenCountByTaluka[p.id] ? (
                    <span className="pop-badge">👥 {citizenCountByTaluka[p.id]}</span>
                  ) : null}
                </span>
                <span className="sub">{p[lang].tag}</span>
              </span>
            </button>
          ))}
        </div>
      </aside>

      {/* Nishkalank Mahadev Interactive Darshan Card */}
      {darshanActive && (
        <div className="darshan-card">
          <div className="darshan-head">
            <div>
              <strong>
                🕉️{' '}
                {darshanExiting
                  ? (lang === 'gu' ? 'સીડી પરથી કિનારે પાછા ફરી રહ્યા છીએ...' : 'Walking back to shore...')
                  : darshanArrived
                    ? (lang === 'gu' ? 'હર હર મહાદેવ · બેસીને દર્શન પૂર્ણ 🙏' : 'Har Har Mahadev · Seated Darshan 🙏')
                    : (lang === 'gu' ? 'શ્રી નિષ્કલંક મહાદેવ તરફ ચાલી રહ્યા છીએ...' : 'Walking to Shri Nishkalank Mahadev...')}
              </strong>
              <span className="darshan-tide">
                {lang === 'gu'
                  ? '🌊 ઓટ લોક · દર્શન માટે દરિયો શાંત છે'
                  : '🌊 Low Tide Locked · Sea Calm for Darshan'}
              </span>
            </div>
            <button
              type="button"
              className="mini-add-btn"
              onClick={exitNishkalankDarshan}
              disabled={darshanExiting}
            >
              {lang === 'gu' ? 'બહાર નીકળો' : 'Exit'}
            </button>
          </div>
          {darshanArrived && !darshanExiting && (
            <div className="darshan-actions">
              <button type="button" className="mini-info-btn active" onClick={() => setGarlandBurst((b) => b + 1)}>
                🌸 {lang === 'gu' ? 'ફૂલનો હાર ચઢાવો' : 'Offer Garland'}
              </button>
              <button type="button" className="mini-info-btn active" onClick={() => setBiliBurst((b) => b + 1)}>
                🍃 {lang === 'gu' ? 'બિલીપત્ર અર્પણ' : 'Offer Bilipatra'}
              </button>
              <button type="button" className="mini-add-btn" onClick={() => darshanAudio.playOmChime()}>
                🕉️ {lang === 'gu' ? 'ઓમ નાદ' : 'Om Naad'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Selected Place: Compact Bar by default (doesn't block 3D map), expandable via Info */}
      {selectedPlace && !detailExpanded && !darshanActive && !mobileListOpen && (
        <div className="compact-place-bar">
          <div className="compact-place-title">
            <span>{selectedPlace.icon}</span>
            <strong>{selectedPlace[lang].name}</strong>
            {selectedPlace.kind === 'taluka' && (
              <span className="pop-badge">👥 {selectedTalukaCitizens.length}</span>
            )}
          </div>
          <div className="compact-place-actions">
            {selectedPlace.id === 'nishkalank-mahadev' && (
              <button
                type="button"
                className="mini-info-btn active"
                onClick={startNishkalankDarshan}
              >
                🙏 {lang === 'gu' ? 'દર્શન કરો' : 'Darshan'}
              </button>
            )}
            {selectedPlace.kind === 'taluka' && (
              <button
                type="button"
                className="mini-add-btn"
                onClick={() => openAddModal(selectedPlace.id)}
              >
                + 🏠
              </button>
            )}
            <button
              type="button"
              className="mini-info-btn"
              onClick={() => setDetailExpanded(true)}
            >
              ℹ️ {lang === 'gu' ? 'માહિતી' : 'Info'}
            </button>
            <button
              type="button"
              className="close-btn"
              onClick={() => {
                setAutoTour(false);
                setSelectedId(null);
              }}
              aria-label="Close"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* Expanded Detail Card (only when user taps Info) */}
      {selectedPlace && detailExpanded && (
        <section className="detail-card">
          <div className="detail-header">
            <div>
              <h2>
                {selectedPlace.icon} {selectedPlace[lang].name}
              </h2>
              <span className="detail-tag">{selectedPlace[lang].tag}</span>
            </div>
            <button
              type="button"
              className="close-btn"
              onClick={() => setDetailExpanded(false)}
              aria-label="Close"
            >
              ×
            </button>
          </div>
          <p className="detail-desc">{selectedPlace[lang].desc}</p>
          <div className="detail-facts">
            <strong>{ui.factsLabel}</strong>
            <ul>
              {selectedPlace[lang].facts.map((fact) => (
                <li key={fact}>{fact}</li>
              ))}
            </ul>
          </div>
          {selectedPlace.kind === 'taluka' && (
            <div className="detail-citizens">
              <div className="citizens-head">
                <strong>
                  👥 {lang === 'gu' ? 'નાગરિકો (Instagram)' : 'Citizens (Instagram)'} (
                  {selectedTalukaCitizens.length})
                </strong>
                <button
                  type="button"
                  className="mini-add-btn"
                  onClick={() => openAddModal(selectedPlace.id)}
                >
                  + {lang === 'gu' ? 'ઉમેરો' : 'Add'}
                </button>
              </div>
              {citizens.some((c) => c.taluka === selectedPlace.id) && (
                <input
                  type="text"
                  className="taluka-citizen-search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={lang === 'gu' ? '🔍 @ID શોધો...' : '🔍 Filter @ID...'}
                />
              )}
              {selectedTalukaCitizens.length === 0 ? (
                <p className="no-citizens">
                  {lang === 'gu'
                    ? 'હજુ કોઈ ઘર બન્યું નથી — તમારું ઘર બનાવો!'
                    : 'No houses yet — build the first one!'}
                </p>
              ) : (
                <div className="citizen-chips">
                  {selectedTalukaCitizens.map((c) => (
                    <button
                      key={c.handle}
                      type="button"
                      onClick={() => {
                        setHighlightedCitizen(c.handle);
                        setActiveCitizen(c);
                      }}
                      className={`citizen-chip ${highlightedCitizen === c.handle ? 'active' : ''}`}
                    >
                      🏠 {c.handle}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Selected Citizen Instagram Visit Popup */}
      {activeCitizen && (
        <div className="citizen-visit-card">
          <div className="citizen-visit-info">
            <span className="citizen-visit-handle">🏠 {activeCitizen.handle}</span>
            <span className="citizen-visit-taluka">
              📍{' '}
              {PLACES.find((p) => p.id === activeCitizen.taluka)?.[lang].name ||
                activeCitizen.taluka}
            </span>
          </div>
          <div className="citizen-visit-actions">
            <a
              href={`https://instagram.com/${activeCitizen.handle.replace(/^@/, '')}`}
              target="_blank"
              rel="noreferrer"
              className="pill-btn insta visit-link"
            >
              📸 {lang === 'gu' ? 'Instagram ID જુઓ' : 'Visit Instagram'}
            </a>
            <button
              type="button"
              className="close-btn"
              onClick={() => {
                setActiveCitizen(null);
                setHighlightedCitizen(null);
              }}
              aria-label="Close"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* Build Your House Modal (12s welcome prompt & manual trigger) */}
      {showAddModal && (
        <div className="modal-backdrop" onClick={() => dismissAddModal(true)}>
          <form
            className="add-modal"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleAddCitizen}
          >
            <div className="detail-header">
              <h2>
                🏠 {lang === 'gu' ? 'તમારા નામનું ઘર બનાવો!' : 'Build a House in Your Name!'}
              </h2>
              <button
                type="button"
                className="close-btn"
                onClick={() => dismissAddModal(true)}
              >
                ×
              </button>
            </div>
            <p className="modal-sub">
              {lang === 'gu'
                ? 'તમારો તાલુકો પસંદ કરો અને 3D નકશામાં તમારા નામનું ઘર & Instagram ID ઉમેરો (ના કરવું હોય તો Skip કરી શકો છો).'
                : 'Pick your Taluka to build your own 3D house & @ID on the map (optional — you can skip anytime).'}
            </p>
            <label className="field-label" htmlFor="citizen-handle-input">
              {lang === 'gu' ? 'તમારું નામ / Instagram ID' : 'Your Name / Instagram Handle'}
              <input
                id="citizen-handle-input"
                name="citizenHandle"
                type="text"
                required
                autoFocus
                value={newHandle}
                onChange={(e) => setNewHandle(e.target.value)}
                placeholder={lang === 'gu' ? '@તમારું_insta_id' : '@your_insta_id'}
              />
            </label>
            <label className="field-label" htmlFor="citizen-taluka-select">
              {lang === 'gu' ? 'તમારો તાલુકો પસંદ કરો' : 'Select Your Taluka'}
              <select
                id="citizen-taluka-select"
                name="citizenTaluka"
                required
                value={newTaluka}
                onChange={(e) => setNewTaluka(e.target.value)}
              >
                <option value="" disabled>
                  {lang === 'gu' ? '-- તમારો તાલુકો પસંદ કરો --' : '-- Select Your Taluka --'}
                </option>
                {talukas.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t[lang].name}
                  </option>
                ))}
              </select>
            </label>
            <div className="modal-actions">
              <button type="submit" className="pill-btn insta">
                {existingCitizen
                  ? `🔄 ${lang === 'gu' ? 'ઘર અપડેટ કરો' : 'Update My House'}`
                  : `🏠 ${lang === 'gu' ? 'મારું ઘર બનાવો' : 'Build My House'}`}
              </button>
              <button
                type="button"
                className="pill-btn"
                onClick={() => dismissAddModal(true)}
              >
                {lang === 'gu' ? 'પછી કરીશ (Skip)' : 'Skip for now'}
              </button>
            </div>
            {existingCitizen && (
              <p className="existing-notice">
                {lang === 'gu'
                  ? `✨ ${existingCitizen.handle} પહેલેથી નકશામાં છે — સબમિટ કરશો તો સ્થાન નવા તાલુકામાં અપડેટ થશે.`
                  : `✨ ${existingCitizen.handle} already exists — submitting will update your house location.`}
              </p>
            )}
          </form>
        </div>
      )}

      {toastMsg && <div className="toast-banner">{toastMsg}</div>}

      {!driveActive && !darshanActive && <div className="hint-bar">{ui.hint}</div>}
    </div>
  );
}
