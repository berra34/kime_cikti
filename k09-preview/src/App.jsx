import { useState } from 'react';
import './App.css';

// K02/K05 (Supabase) bağlanana kadar kullanılan mock grup ve eşleşme verisi
const CURRENT_USER_ID = 'u1';

const MEMBERS = [
  { id: 'u1', name: 'Efe (Sen)', avatar: '🧑🏻‍💻' },
  { id: 'u2', name: 'Meltem', avatar: '👩🏻‍🎨' },
  { id: 'u3', name: 'Ahsen', avatar: '👩🏻‍💻' },
  { id: 'u4', name: 'Berra', avatar: '👩🏻‍🚀' },
];

// Gerçekte kimin kime hediye aldığı (revealed aşamasından önce gizli kalır)
const ACTUAL_SECRET_SANTA = {
  u1: 'u2', // Meltem'in hediyesi -> Efe'den (mock)
  u2: 'u3', // Ahsen'in hediyesi -> Meltem'den
  u3: 'u4', // Berra'nın hediyesi -> Ahsen'den
  u4: 'u1', // Efe'nin hediyesi -> Berra'dan (yani seni çeken kişi: Berra)
};

// Diğer üyelerin mock tahminleri (revealed aşamasından önce gösterilmez)
// Kimin bana hediye aldığını (sender) tahmin etme oyunu
const OTHER_MEMBERS_GUESSES = {
  u2: 'u1', // Doğru bildi (Meltem'i Efe çekti) -> 1 puan
  u3: 'u2', // Doğru bildi (Ahsen'i Meltem çekti) -> 1 puan
  u4: 'u1', // Yanlış bildi (Berra'yı Ahsen çekti) -> 0 puan
};

function App() {
  const [phase, setPhase] = useState('drawn'); // 'drawn' | 'guessing' | 'revealed'
  const [isGiftDay, setIsGiftDay] = useState(false);
  const [dateWarning, setDateWarning] = useState('');

  const [selectedGuess, setSelectedGuess] = useState('');
  const [lockedGuess, setLockedGuess] = useState('');
  const [guessError, setGuessError] = useState('');

  // Kendisi dışındaki geçerli adaylar
  const candidateMembers = MEMBERS.filter((m) => m.id !== CURRENT_USER_ID);

  // Bana hediye alan kişi (sadece revealed aşamasında gösterilir)
  const myActualSantaId = Object.keys(ACTUAL_SECRET_SANTA).find(
    (senderId) => ACTUAL_SECRET_SANTA[senderId] === CURRENT_USER_ID
  );

  const handlePhaseChange = (nextPhase) => {
    setDateWarning('');
    if (nextPhase === 'guessing' && !isGiftDay) {
      setDateWarning(
        'Hediye gününden önce tahmin aşaması başlatılamaz! Test için üstteki "Hediye Günü Geldi" anahtarını aç.'
      );
      return;
    }
    if (nextPhase === 'revealed' && !isGiftDay) {
      setDateWarning(
        'Sonuçları açıklamak için önce hediye günü gelmelidir! Test için anahtarı aç.'
      );
      return;
    }
    setPhase(nextPhase);
  };

  const handleLockGuess = (e) => {
    e.preventDefault();
    if (!selectedGuess) {
      setGuessError('Lütfen bir grup üyesi seç.');
      return;
    }
    if (selectedGuess === CURRENT_USER_ID) {
      setGuessError('Kendini tahmin edemezsin.');
      return;
    }
    setGuessError('');
    setLockedGuess(selectedGuess);
  };

  const getMember = (id) => MEMBERS.find((m) => m.id === id);

  // Revealed aşamasında skor ve "Yılın Dedektifi" hesaplama (beraberlik dahil)
  const allScores = MEMBERS.map((member) => {
    const actualSanta = Object.keys(ACTUAL_SECRET_SANTA).find(
      (senderId) => ACTUAL_SECRET_SANTA[senderId] === member.id
    );
    const guessedId =
      member.id === CURRENT_USER_ID
        ? lockedGuess
        : OTHER_MEMBERS_GUESSES[member.id];
    const isCorrect = Boolean(guessedId && guessedId === actualSanta);
    return {
      member,
      guessedId,
      actualSanta,
      score: isCorrect ? 1 : 0,
    };
  });

  const maxScore = Math.max(...allScores.map((s) => s.score));
  const winners =
    maxScore > 0 ? allScores.filter((s) => s.score === maxScore) : [];
  const totalCorrect = allScores.reduce((acc, s) => acc + s.score, 0);

  return (
    <div className="k09-page">
      <div className="k09-card">
        <div className="k09-topbar">
          <span className="k09-badge">GDG İKÇÜ Yılbaşı Çekilişi</span>
          <span className="phase-pill">
            {phase === 'drawn' && '⏳ Çekiliş Yapıldı'}
            {phase === 'guessing' && '🕵️ Tahmin Aşaması'}
            {phase === 'revealed' && '🎉 Sonuçlar Açıklandı'}
          </span>
        </div>

        <h1>Hediye Günü Tahmin Oyunu</h1>
        <p className="subtitle">
          Sana hediye alan gizli arkadaşını tahmin et. Sonuçlar açıklandığında en çok doğru bilene <strong>Yılın Dedektifi</strong> ödülü verilir!
        </p>

        {/* Test / Simülasyon Kontrol Çubuğu */}
        <div className="sim-panel">
          <div className="sim-header">
            <span>🧪 Prototip Durum Kontrolü</span>
            <label className="giftday-toggle">
              <input
                type="checkbox"
                checked={isGiftDay}
                onChange={(e) => {
                  setIsGiftDay(e.target.checked);
                  setDateWarning('');
                }}
              />
              <span>Hediye Günü Geldi</span>
            </label>
          </div>
          <div className="sim-buttons">
            <button
              type="button"
              className={phase === 'drawn' ? 'active' : ''}
              onClick={() => handlePhaseChange('drawn')}
            >
              drawn
            </button>
            <button
              type="button"
              className={phase === 'guessing' ? 'active' : ''}
              onClick={() => handlePhaseChange('guessing')}
            >
              guessing
            </button>
            <button
              type="button"
              className={phase === 'revealed' ? 'active' : ''}
              onClick={() => handlePhaseChange('revealed')}
            >
              revealed
            </button>
          </div>
          {dateWarning && <p className="warning-msg">⚠️ {dateWarning}</p>}
        </div>

        {/* 1. AŞAMA: DRAWN (Beklemede) */}
        {phase === 'drawn' && (
          <div className="state-box">
            <div className="state-icon">🎄</div>
            <h3>Hediye Günü Bekleniyor</h3>
            <p>
              Çekiliş tamamlandı ancak tahmin aşaması henüz başlamadı. Hediye günü geldiğinde (sunucu saatine göre) buradan tahminini yapabileceksin.
            </p>
            <span className="privacy-note">
              🔒 Diğer üyelerin tahminleri ve gerçek eşleşmeler açıklama öncesinde gizlidir.
            </span>
          </div>
        )}

        {/* 2. AŞAMA: GUESSING (Tahmin Ekranı) */}
        {phase === 'guessing' && (
          <div className="guess-section">
            {lockedGuess ? (
              <div className="locked-box">
                <div className="locked-icon">🔒</div>
                <h3>Tahminin Kilitlendi!</h3>
                <p>
                  Seçimin: <strong>{getMember(lockedGuess)?.avatar} {getMember(lockedGuess)?.name}</strong>
                </p>
                <span className="privacy-note">
                  Sonuçlar ve diğer üyelerin tahminleri <strong>revealed</strong> aşamasında açıklanacak.
                </span>
              </div>
            ) : (
              <form onSubmit={handleLockGuess}>
                <h3>Sence sana hediyeni kim aldı?</h3>
                <div className="candidate-list">
                  {candidateMembers.map((member) => {
                    const active = selectedGuess === member.id;
                    return (
                      <button
                        key={member.id}
                        type="button"
                        className={`candidate-card ${active ? 'active' : ''}`}
                        onClick={() => {
                          setSelectedGuess(member.id);
                          setGuessError('');
                        }}
                      >
                        <span className="cand-avatar">{member.avatar}</span>
                        <span className="cand-name">{member.name}</span>
                        <span className="cand-radio">{active ? '●' : '○'}</span>
                      </button>
                    );
                  })}
                </div>
                {guessError && <p className="error-msg">⚠️ {guessError}</p>}
                <button type="submit" className="lock-btn">
                  Tahmini Kaydet & Kilitle
                </button>
              </form>
            )}
          </div>
        )}

        {/* 3. AŞAMA: REVEALED (Sonuçlar ve Ödül) */}
        {phase === 'revealed' && (
          <div className="results-section">
            <div className="detective-card">
              <div className="trophy">🏆</div>
              <h3>Yılın Dedektifi</h3>
              {winners.length > 0 ? (
                <>
                  <p className="winners-line">
                    {winners.map((w) => `${w.member.avatar} ${w.member.name}`).join(' • ')}
                  </p>
                  <span className="score-badge">
                    {maxScore} doğru tahmin {winners.length > 1 ? '(Berabere!)' : ''}
                  </span>
                </>
              ) : (
                <p className="winners-line">Bu yıl kimse doğru tahmin yapamadı!</p>
              )}
              <div className="total-stat">
                Grup toplam doğru tahmin: <strong>{totalCorrect} / {MEMBERS.length}</strong>
              </div>
            </div>

            <div className="my-reveal-box">
              <span>Sana hediye alan kişi:</span>
              <strong>
                {getMember(myActualSantaId)?.avatar} {getMember(myActualSantaId)?.name}
              </strong>
              <span className={lockedGuess === myActualSantaId ? 'badge-hit' : 'badge-miss'}>
                {!lockedGuess
                  ? 'Tahmin yapmadın'
                  : lockedGuess === myActualSantaId
                  ? 'Doğru bildin! 🎉'
                  : 'Yanlış tahmin'}
              </span>
            </div>

            <h4 className="list-title">Tüm Eşleşmeler & Tahminler</h4>
            <div className="results-list">
              {allScores.map((item) => (
                <div key={item.member.id} className="result-row">
                  <div className="res-left">
                    <strong>
                      {item.member.avatar} {item.member.name}
                    </strong>
                    <span>
                      Hediyesi: <b>{getMember(item.actualSanta)?.name}</b> · Tahmini:{' '}
                      {item.guessedId ? getMember(item.guessedId)?.name : '—'}
                    </span>
                  </div>
                  <span className={`res-tag ${item.score > 0 ? 'hit' : 'miss'}`}>
                    {item.score > 0 ? '✓ +1' : '✗ 0'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
