import { useEffect, useState } from 'react';
import './App.css';

const STORAGE_KEY = 'k08_gift_status_v1';

const STATUS_OPTIONS = [
  {
    id: 'none',
    label: 'Henüz seçilmedi',
    icon: '🎁',
    desc: 'Hediye fikri aranıyor',
  },
  {
    id: 'selected',
    label: 'Seçildi',
    icon: '💡',
    desc: 'Ne alınacağına karar verildi',
  },
  {
    id: 'bought',
    label: 'Alınan',
    icon: '🛍️',
    desc: 'Hediye alındı, paketleme bekleniyor',
  },
  {
    id: 'wrapped',
    label: 'Paketlenen',
    icon: '🎀',
    desc: 'Ağaç altına bırakılmaya hazır!',
  },
];

// K02/K05 (Supabase) bağlanana kadar diğer üyelerin bireysel durumunu gizleyen mock grup özeti
const OTHER_MEMBERS_TOTAL = 5;
const OTHER_MEMBERS_READY_COUNT = 3; // Sadece 'Paketlenen' sayısı döner, kimin ne durumda olduğu gizlidir

// Ağaç üzerindeki 6 ışığın koordinatları (%)
const TREE_LIGHTS = [
  { id: 1, top: '24%', left: '50%', color: '#ffe599' },
  { id: 2, top: '41%', left: '39%', color: '#ff6b6b' },
  { id: 3, top: '43%', left: '61%', color: '#74c69d' },
  { id: 4, top: '61%', left: '31%', color: '#ffd166' },
  { id: 5, top: '63%', left: '52%', color: '#ff99c8' },
  { id: 6, top: '61%', left: '70%', color: '#a0c4ff' },
];

function App() {
  const [myStatus, setMyStatus] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && STATUS_OPTIONS.some((s) => s.id === saved)) {
        return saved;
      }
    } catch {
      // localStorage erişilemezse varsayılan değerle devam et
    }
    return 'none';
  });

  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, myStatus);
    } catch {
      // ignore
    }
  }, [myStatus]);

  const handleStatusChange = (statusId) => {
    setMyStatus(statusId);
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 1800);
  };

  const isMyGiftReady = myStatus === 'wrapped';
  const totalMembers = OTHER_MEMBERS_TOTAL + 1;
  const readyCount = OTHER_MEMBERS_READY_COUNT + (isMyGiftReady ? 1 : 0);
  const progressPercent = Math.round((readyCount / totalMembers) * 100);
  const allReady = readyCount === totalMembers;

  return (
    <div className="k08-page">
      <div className="k08-card">
        <div className="k08-topbar">
          <span className="k08-badge">GDG İKÇÜ Yılbaşı Çekilişi</span>
          <span className="privacy-pill">🔒 Bireysel Durum Gizli</span>
        </div>

        <h1>Hediye Takibi & Yılbaşı Ağacı</h1>
        <p className="subtitle">
          Kendi hazırlık durumunu güncelle. Hediyeni <strong>Paketlenen</strong> olarak işaretlediğinde ağaçtaki bir ışık daha yanar!
        </p>

        {/* İnteraktif Yılbaşı Ağacı */}
        <div className="tree-section">
          <div className="tree-wrapper">
            <div className={`tree-star ${allReady ? 'star-glow' : ''}`}>⭐</div>
            <div className="tree-tier tier-1" />
            <div className="tree-tier tier-2" />
            <div className="tree-tier tier-3" />
            <div className="tree-trunk" />

            {TREE_LIGHTS.map((light, index) => {
              const isOn = index < readyCount;
              return (
                <span
                  key={light.id}
                  className={`tree-light ${isOn ? 'on' : 'off'}`}
                  style={{
                    top: light.top,
                    left: light.left,
                    '--light-color': light.color,
                  }}
                  title={isOn ? 'Hazır hediye ışığı' : 'Bekleniyor'}
                />
              );
            })}
          </div>

          <div className="progress-box">
            <div className="progress-header">
              <span>Grup İlerlemesi</span>
              <strong>
                {readyCount} / {totalMembers} Hediye Hazır (%{progressPercent})
              </strong>
            </div>
            <div className="progress-track">
              <div
                className="progress-fill"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <p className="group-note">
              🛡️ Gizlilik kuralı gereği diğer üyelerin bireysel hazırlık durumları gösterilmez; yalnızca toplam hazır (paketlenen) hediye sayısı paylaşılır.
            </p>
          </div>
        </div>

        {/* 4 Aşamalı Durum Seçici */}
        <div className="status-section">
          <div className="section-head">
            <h3>Senin Hediye Durumun</h3>
            {justSaved && <span className="saved-toast">Kaydedildi ✓</span>}
          </div>

          <div className="status-grid">
            {STATUS_OPTIONS.map((item) => {
              const active = myStatus === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`status-card ${active ? 'active' : ''}`}
                  onClick={() => handleStatusChange(item.id)}
                >
                  <span className="status-icon">{item.icon}</span>
                  <div className="status-text">
                    <strong>{item.label}</strong>
                    <span>{item.desc}</span>
                  </div>
                  <span className="status-check">{active ? '✓' : ''}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
