import { useEffect, useMemo, useState } from 'react';
import BhavnagarMap from './components/BhavnagarMap.jsx';
import { DISTRICT_INFO, PLACES } from './data/bhavnagarData.js';
import { INITIAL_CITIZENS } from './data/citizens.js';
import { supabase } from './lib/supabaseClient.js';

const STORAGE_KEY = 'bhavnagar_citizens_v1';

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
  const [newHandle, setNewHandle] = useState('');
  const [newTaluka, setNewTaluka] = useState('taluka-talaja');
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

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

  // Show "Build a house in your name" prompt 10 seconds after opening (optional, skippable)
  useEffect(() => {
    const timer = setTimeout(() => {
      setShowAddModal(true);
    }, 10000);
    return () => clearTimeout(timer);
  }, []);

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
    setHighlightedCitizen(null);
    setActiveCitizen(null);
    setSearchQuery('');
    setDetailExpanded(false);
    setMobileListOpen(false);
    setSelectedId(null);
    setFlyCounter((c) => c + 1);
  };

  const handleAddCitizen = async (e) => {
    e.preventDefault();
    if (!normalizedInputHandle) return;
    const clean = normalizedInputHandle;
    const isUpdate = Boolean(existingCitizen);

    const entry = { handle: clean, taluka: newTaluka };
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

  const handleCopyCitizensCode = async () => {
    const code = `export const INITIAL_CITIZENS = ${JSON.stringify(citizens, null, 2)};`;
    try {
      await navigator.clipboard.writeText(code);
      setCopiedMsg(true);
      setTimeout(() => setCopiedMsg(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="map-root">
      <BhavnagarMap
        lang={lang}
        selectedId={selectedId}
        flyCounter={flyCounter}
        citizens={citizens}
        highlightedCitizen={highlightedCitizen}
        onSelectPlace={handleSelectPlace}
        onSelectCitizen={(c) => {
          setAutoTour(false);
          setHighlightedCitizen(c.handle);
          setActiveCitizen(c);
          setSelectedId(c.taluka);
          setFlyCounter((n) => n + 1);
        }}
      />

      {/* Top HUD */}
      <header className="hud-top">
        <div className="brand-card">
          <h1>{ui.title}</h1>
          <p>
            {ui.subtitle} · 👥 {citizens.length} {lang === 'gu' ? 'નાગરિકો' : 'Citizens'} ·{' '}
            {supabase ? '🟢 Live' : '💾 Local'}
          </p>
        </div>

        <div className="top-actions">
          <button
            type="button"
            className="pill-btn insta"
            onClick={() => setShowAddModal(true)}
          >
            🏠 {lang === 'gu' ? 'તમારું ઘર બનાવો' : 'Build Your House'}
          </button>
          <button
            type="button"
            className="pill-btn"
            onClick={() => setLang((l) => (l === 'gu' ? 'en' : 'gu'))}
          >
            {lang === 'gu' ? '🌐 English' : '🌐 ગુજરાતી'}
          </button>
          <button
            type="button"
            className={`pill-btn ${autoTour ? 'active' : 'gold'}`}
            onClick={() => setAutoTour((t) => !t)}
          >
            {autoTour ? `⏹ ${ui.stopTourBtn}` : `▶ ${ui.tourBtn}`}
          </button>
          <button type="button" className="pill-btn" onClick={handleReset}>
            🗺️ {ui.resetBtn}
          </button>
        </div>
      </header>

      {/* Mobile Places Toggle Button */}
      <button
        type="button"
        className="mobile-places-toggle"
        onClick={() => setMobileListOpen((o) => !o)}
      >
        📍 {lang === 'gu' ? `સ્થળો (${PLACES.length})` : `Places (${PLACES.length})`}
      </button>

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

      {/* Selected Place: Compact Bar by default (doesn't block 3D map), expandable via Info */}
      {selectedPlace && !detailExpanded && (
        <div className="compact-place-bar">
          <div className="compact-place-title">
            <span>{selectedPlace.icon}</span>
            <strong>{selectedPlace[lang].name}</strong>
            {selectedPlace.kind === 'taluka' && (
              <span className="pop-badge">👥 {selectedTalukaCitizens.length}</span>
            )}
          </div>
          <div className="compact-place-actions">
            {selectedPlace.kind === 'taluka' && (
              <button
                type="button"
                className="mini-add-btn"
                onClick={() => {
                  setNewTaluka(selectedPlace.id);
                  setShowAddModal(true);
                }}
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
                  onClick={() => {
                    setNewTaluka(selectedPlace.id);
                    setShowAddModal(true);
                  }}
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
              onClick={() => setActiveCitizen(null)}
              aria-label="Close"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* Build Your House Modal (10s welcome prompt & manual trigger) */}
      {showAddModal && (
        <div className="modal-backdrop" onClick={() => setShowAddModal(false)}>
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
                onClick={() => setShowAddModal(false)}
              >
                ×
              </button>
            </div>
            <p className="modal-sub">
              {lang === 'gu'
                ? 'તમારો તાલુકો પસંદ કરો અને 3D નકશામાં તમારા નામનું ઘર & Instagram ID ઉમેરો (ના કરવું હોય તો Skip કરી શકો છો).'
                : 'Pick your Taluka to build your own 3D house & @ID on the map (optional — you can skip anytime).'}
            </p>
            <label className="field-label">
              {lang === 'gu' ? 'તમારું નામ / Instagram ID' : 'Your Name / Instagram Handle'}
              <input
                type="text"
                required
                autoFocus
                value={newHandle}
                onChange={(e) => setNewHandle(e.target.value)}
                placeholder="@avinash_bhaliya"
              />
            </label>
            <label className="field-label">
              {lang === 'gu' ? 'તમારો તાલુકો પસંદ કરો' : 'Select Your Taluka'}
              <select value={newTaluka} onChange={(e) => setNewTaluka(e.target.value)}>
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
                onClick={() => setShowAddModal(false)}
              >
                {lang === 'gu' ? 'પછી કરીશ (Skip)' : 'Skip for now'}
              </button>
              <button type="button" className="pill-btn" onClick={handleCopyCitizensCode}>
                {copiedMsg ? '✅ Copied!' : '📋 Copy'}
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

      <div className="hint-bar">{ui.hint}</div>
    </div>
  );
}
