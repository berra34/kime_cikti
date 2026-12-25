import { useState } from 'react';
import confetti from 'canvas-confetti';
import './App.css';

// K01 ve Supabase (K02/K05) bağlanana kadar geçici test verisi
const MOCK_MEMBERS = ['Efe', 'Ahsen', 'Meltem', 'Deniz', 'Mert'];

const MOCK_RESULT = {
  groupName: 'GDG İKÇÜ Yılbaşı Çekilişi',
  receiverName: 'Ahsen Kaya',
  budget: '250 - 350 TL',
  wishlist: ['Filtre kahve', 'Masa üstü kaktüs', 'Çizgisiz defter'],
  dislikeList: ['Parfüm / koku', 'Kupa bardak', 'Çikolata'],
};

// Harici ses dosyasına ihtiyaç duymadan basit bir kutlama sesi üretir
function playRevealSound() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99]; // C5, E5, G5

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.08, ctx.currentTime + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.08 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.08);
      osc.stop(ctx.currentTime + i * 0.08 + 0.36);
    });
  } catch {
    // Ses desteklenmiyorsa sessizce geç
  }
}

function App() {
  // Ekran modları: 'admin' (çekiliş başlat) | 'result' (hediye kutusu) | 'error'
  const [view, setView] = useState('admin');
  const [isOpened, setIsOpened] = useState(false);
  const [skipAnimation, setSkipAnimation] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  // Yasaklı eşleşme seçimi (grup sahibi)
  const [personA, setPersonA] = useState('Efe');
  const [personB, setPersonB] = useState('Meltem');
  const [excludedPairs, setExcludedPairs] = useState([
    { from: 'Efe', to: 'Meltem' },
  ]);

  const handleAddExclusion = () => {
    if (personA === personB) return;
    const exists = excludedPairs.some(
      (p) =>
        (p.from === personA && p.to === personB) ||
        (p.from === personB && p.to === personA)
    );
    if (!exists) {
      setExcludedPairs([...excludedPairs, { from: personA, to: personB }]);
    }
  };

  const handleRemoveExclusion = (index) => {
    setExcludedPairs(excludedPairs.filter((_, i) => i !== index));
  };

  const handleStartDraw = (simulateError = false) => {
    if (simulateError) {
      setErrorMessage(
        'Çekiliş kuralları çakıştığı için eşleştirme oluşturulamadı. Lütfen yasaklı eşleşmeleri kontrol edip tekrar dene.'
      );
      setView('error');
      return;
    }

    setErrorMessage('');
    setIsOpened(skipAnimation);
    setView('result');
  };

  const handleOpenBox = () => {
    if (isOpened) return;
    setIsOpened(true);

    if (soundEnabled) {
      playRevealSound();
    }

    if (!skipAnimation) {
      confetti({
        particleCount: 140,
        spread: 80,
        origin: { y: 0.6 },
      });
    }
  };

  return (
    <div className="k06-page">
      <div className="k06-card">
        <div className="k06-topbar">
          <span className="k06-badge">{MOCK_RESULT.groupName}</span>
          <button
            className="icon-toggle"
            onClick={() => setSoundEnabled((prev) => !prev)}
            title="Ses efektlerini aç/kapat"
          >
            {soundEnabled ? '🔊 Ses Açık' : '🔇 Ses Kapalı'}
          </button>
        </div>

        {/* --- 1. GRUP SAHİBİ: YASAKLI EŞLEŞME & ÇEKİLİŞİ BAŞLAT --- */}
        {view === 'admin' && (
          <div className="admin-stage">
            <h1>Çekiliş Yönetimi (K06)</h1>
            <p className="subtitle">
              Birbiriyle eşleşmesini istemediğin kişileri ekleyip çekilişi başlatabilirsin.
            </p>

            <div className="exclusion-box">
              <h3>Yasaklı Eşleşmeler</h3>
              <div className="exclusion-controls">
                <select value={personA} onChange={(e) => setPersonA(e.target.value)}>
                  {MOCK_MEMBERS.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
                <span>↔</span>
                <select value={personB} onChange={(e) => setPersonB(e.target.value)}>
                  {MOCK_MEMBERS.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
                <button className="secondary-btn" onClick={handleAddExclusion}>
                  Ekle
                </button>
              </div>

              {excludedPairs.length === 0 ? (
                <p className="empty-text">Henüz yasaklı eşleşme eklenmedi.</p>
              ) : (
                <ul className="exclusion-list">
                  {excludedPairs.map((pair, idx) => (
                    <li key={`${pair.from}-${pair.to}`}>
                      <span>{pair.from} ↔ {pair.to}</span>
                      <button
                        className="remove-btn"
                        onClick={() => handleRemoveExclusion(idx)}
                      >
                        Kaldır
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={skipAnimation}
                onChange={(e) => setSkipAnimation(e.target.checked)}
              />
              Animasyonsuz sonucu direkt göster
            </label>

            <div className="action-stack">
              <button className="primary-btn" onClick={() => handleStartDraw(false)}>
                Çekilişi Başlat ve Sonucu Gör
              </button>
              <button className="danger-outline-btn" onClick={() => handleStartDraw(true)}>
                Hata Durumunu Test Et
              </button>
            </div>
          </div>
        )}

        {/* --- 2. HATA DURUMU EKRANI --- */}
        {view === 'error' && (
          <div className="error-stage">
            <div className="error-icon">⚠️</div>
            <h1>Çekiliş Başlatılamadı</h1>
            <p className="error-text">{errorMessage}</p>
            <button className="primary-btn" onClick={() => setView('admin')}>
              Ayarlara Geri Dön
            </button>
          </div>
        )}

        {/* --- 3. HEDİYE KUTUSU & ÇEKİLİŞ SONUCU --- */}
        {view === 'result' && (
          <>
            <h1>{isOpened ? 'Hediye Alacağın Kişi!' : 'Sürpriz Kutun Hazır'}</h1>

            {!isOpened ? (
              <div className="box-stage">
                <div
                  className="gift-box"
                  onClick={handleOpenBox}
                  role="button"
                  tabIndex={0}
                >
                  <div className="gift-lid">
                    <div className="gift-bow" />
                  </div>
                  <div className="gift-body">
                    <div className="gift-ribbon-v" />
                    <div className="gift-ribbon-h" />
                  </div>
                </div>
                <p className="hint-text">Açmak için hediye kutusuna tıkla 🎁</p>
                <button
                  className="text-link-btn"
                  onClick={() => setIsOpened(true)}
                >
                  Animasyonsuz doğrudan göster
                </button>
              </div>
            ) : (
              <div className="result-stage">
                <div className="receiver-name">{MOCK_RESULT.receiverName}</div>

                <div className="result-meta">
                  <p><strong>Bütçe:</strong> {MOCK_RESULT.budget}</p>

                  <div className="list-section">
                    <strong>İstek Listesi:</strong>
                    <ul>
                      {MOCK_RESULT.wishlist.map((item) => (
                        <li key={item}>✅ {item}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="list-section dislike-section">
                    <strong>İstenmeyen Hediyeler:</strong>
                    <ul>
                      {MOCK_RESULT.dislikeList.map((item) => (
                        <li key={item}>🚫 {item}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="action-row">
                  <button className="secondary-btn" onClick={() => setIsOpened(false)}>
                    Kutuyu Tekrar Kapat
                  </button>
                  <button className="primary-btn" onClick={() => setView('admin')}>
                    Yönetim Ekranı
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default App;
