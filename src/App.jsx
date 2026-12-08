import { useEffect, useMemo, useState } from 'react';
import BhavnagarMap from './components/BhavnagarMap.jsx';
import { DISTRICT_INFO, PLACES } from './data/bhavnagarData.js';

export default function App() {
  const [lang, setLang] = useState('gu');
  const [tab, setTab] = useState('all'); // 'all' | 'landmark' | 'taluka'
  const [selectedId, setSelectedId] = useState(null);
  const [flyCounter, setFlyCounter] = useState(0);
  const [autoTour, setAutoTour] = useState(false);

  const ui = DISTRICT_INFO[lang];
  const landmarks = useMemo(() => PLACES.filter((p) => p.kind === 'landmark'), []);

  const filteredPlaces = useMemo(() => {
    if (tab === 'all') return PLACES;
    return PLACES.filter((p) => p.kind === tab);
  }, [tab]);

  const selectedPlace = useMemo(
    () => PLACES.find((p) => p.id === selectedId) || null,
    [selectedId]
  );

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
    setSelectedId(id);
    setFlyCounter((c) => c + 1);
  };

  const handleReset = () => {
    setAutoTour(false);
    setSelectedId(null);
    setFlyCounter((c) => c + 1);
  };

  return (
    <div className="map-root">
      <BhavnagarMap
        lang={lang}
        selectedId={selectedId}
        flyCounter={flyCounter}
        onSelectPlace={handleSelectPlace}
      />

      {/* Top HUD */}
      <header className="hud-top">
        <div className="brand-card">
          <h1>{ui.title}</h1>
          <p>{ui.subtitle}</p>
        </div>

        <div className="top-actions">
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

      {/* Left Places Drawer */}
      <aside className="places-panel">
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
                <span className="title">{p[lang].name}</span>
                <span className="sub">{p[lang].tag}</span>
              </span>
            </button>
          ))}
        </div>
      </aside>

      {/* Selected Place Detail Card */}
      {selectedPlace && (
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
              onClick={() => {
                setAutoTour(false);
                setSelectedId(null);
              }}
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
        </section>
      )}

      <div className="hint-bar">{ui.hint}</div>
    </div>
  );
}
