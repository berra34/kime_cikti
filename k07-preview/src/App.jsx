import { useState } from 'react';
import './App.css';

const MAX_LENGTH = 250;

// K02/K03/K05 (Supabase) bağlanana kadar geçici test verisi
const INITIAL_SENT_QUESTIONS = [
  {
    id: 1,
    text: 'Koyu renk kahve mi seversin yoksa daha yumuşak içimli mi?',
    createdAt: 'Bugün 14:20',
    answer: 'Orta-yumuşak içimli filtre kahveyi daha çok seviyorum 😊',
  },
];

const INITIAL_INCOMING_QUESTIONS = [
  {
    id: 101,
    text: 'Masa üstünde kullanabileceğin küçük bir aksesuar ister misin?',
    createdAt: 'Bugün 13:05',
    answer: '',
  },
  {
    id: 102,
    text: 'Alerjin olan bir şey ya da hiç sevmediğin bir renk var mı?',
    createdAt: 'Dün 21:40',
    answer: 'Alerjim yok, neon renkler dışında her şey olur.',
  },
];

function App() {
  // Sekmeler: 'ask' (Soru Sor & Takip Et) | 'incoming' (Gelen Sorular)
  const [activeTab, setActiveTab] = useState('ask');

  // Soru gönderme alanı state'leri
  const [questionText, setQuestionText] = useState('');
  const [askError, setAskError] = useState('');
  const [askSuccess, setAskSuccess] = useState('');
  const [sentQuestions, setSentQuestions] = useState(INITIAL_SENT_QUESTIONS);

  // Gelen soruları cevaplama state'leri
  const [incomingQuestions, setIncomingQuestions] = useState(INITIAL_INCOMING_QUESTIONS);
  const [answerDrafts, setAnswerDrafts] = useState({});
  const [answerErrors, setAnswerErrors] = useState({});
  const [answerSuccessId, setAnswerSuccessId] = useState(null);

  const unansweredCount = incomingQuestions.filter((q) => !q.answer).length;

  const formatNow = () => {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    return `Bugün ${hh}:${mm}`;
  };

  // Anonim soru gönderme
  const handleSendQuestion = (e) => {
    e.preventDefault();
    setAskSuccess('');

    const trimmed = questionText.trim();
    if (!trimmed) {
      setAskError('Lütfen göndermeden önce bir soru yaz.');
      return;
    }
    if (trimmed.length > MAX_LENGTH) {
      setAskError(`Mesaj en fazla ${MAX_LENGTH} karakter olabilir.`);
      return;
    }

    const newQuestion = {
      id: Date.now(),
      text: trimmed,
      createdAt: formatNow(),
      answer: '',
    };

    setSentQuestions([newQuestion, ...sentQuestions]);
    setQuestionText('');
    setAskError('');
    setAskSuccess('Sorun kimliğin gizli olarak alıcıya gönderildi!');
  };

  // Cevap taslağı güncelleme
  const handleDraftChange = (id, value) => {
    setAnswerDrafts((prev) => ({ ...prev, [id]: value }));
    if (answerErrors[id]) {
      setAnswerErrors((prev) => ({ ...prev, [id]: '' }));
    }
    if (answerSuccessId === id) {
      setAnswerSuccessId(null);
    }
  };

  // Gelen soruyu cevaplama
  const handleSendAnswer = (id) => {
    const draft = (answerDrafts[id] || '').trim();

    if (!draft) {
      setAnswerErrors((prev) => ({
        ...prev,
        [id]: 'Cevap alanı boş bırakılamaz.',
      }));
      return;
    }

    if (draft.length > MAX_LENGTH) {
      setAnswerErrors((prev) => ({
        ...prev,
        [id]: `Cevap en fazla ${MAX_LENGTH} karakter olabilir.`,
      }));
      return;
    }

    setIncomingQuestions((prev) =>
      prev.map((q) => (q.id === id ? { ...q, answer: draft } : q))
    );
    setAnswerDrafts((prev) => ({ ...prev, [id]: '' }));
    setAnswerErrors((prev) => ({ ...prev, [id]: '' }));
    setAnswerSuccessId(id);
  };

  return (
    <div className="k07-page">
      <div className="k07-card">
        <div className="k07-topbar">
          <span className="k07-badge">GDG İKÇÜ Yılbaşı Çekilişi</span>
          <span className="anon-pill">🔒 Kimlik Gizli</span>
        </div>

        <h1>Anonim Soru & Cevap</h1>
        <p className="subtitle">
          Eşleştiğin kişiye kimliğini belli etmeden soru sorabilir, sana gelen gizli soruları yanıtlayabilirsin.
        </p>

        {/* Sekme Geçişleri */}
        <div className="tab-bar">
          <button
            type="button"
            className={`tab-btn ${activeTab === 'ask' ? 'active' : ''}`}
            onClick={() => setActiveTab('ask')}
          >
            Soru Sor ({sentQuestions.length})
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === 'incoming' ? 'active' : ''}`}
            onClick={() => setActiveTab('incoming')}
          >
            Gelen Sorular
            {unansweredCount > 0 && (
              <span className="notif-dot">{unansweredCount}</span>
            )}
          </button>
        </div>

        {/* --- 1. SEKME: ANONİM SORU SOR & GÖNDERİLENLER --- */}
        {activeTab === 'ask' && (
          <div className="section-stack">
            <form className="panel-box" onSubmit={handleSendQuestion}>
              <div className="panel-header">
                <h3>Eşleştiğin Kişiye Soru Sor</h3>
                <span className="receiver-tag">Alıcı: Ahsen Kaya</span>
              </div>

              <textarea
                className="msg-input"
                rows={3}
                placeholder="Örn: Favori rengin ya da sevdiğin bir kitap türü var mı?"
                value={questionText}
                onChange={(e) => {
                  setQuestionText(e.target.value);
                  if (askError) setAskError('');
                  if (askSuccess) setAskSuccess('');
                }}
              />

              <div className="input-footer">
                <span
                  className={`char-counter ${
                    questionText.length > MAX_LENGTH ? 'over-limit' : ''
                  }`}
                >
                  {questionText.length} / {MAX_LENGTH}
                </span>
                <button type="submit" className="primary-btn">
                  Anonim Gönder
                </button>
              </div>

              {askError && <p className="feedback error">{askError}</p>}
              {askSuccess && <p className="feedback success">{askSuccess}</p>}
            </form>

            <div className="list-wrapper">
              <h3 className="list-title">Gönderdiğin Sorular</h3>
              {sentQuestions.length === 0 ? (
                <p className="empty-text">Henüz soru göndermedin.</p>
              ) : (
                sentQuestions.map((q) => (
                  <div key={q.id} className="qa-item">
                    <div className="qa-meta">
                      <span>Sen (Gizli)</span>
                      <span>{q.createdAt}</span>
                    </div>
                    <p className="qa-question">{q.text}</p>
                    {q.answer ? (
                      <div className="qa-answer-box">
                        <span className="answer-label">Cevap:</span>
                        <p>{q.answer}</p>
                      </div>
                    ) : (
                      <span className="waiting-badge">⏳ Cevap bekleniyor</span>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* --- 2. SEKME: GELEN GİZLİ SORULAR & CEVAPLAMA --- */}
        {activeTab === 'incoming' && (
          <div className="section-stack">
            <div className="privacy-note">
              🛡️ Gizlilik kuralı gereği bu soruları kimin gönderdiği sana asla gösterilmez.
            </div>

            {incomingQuestions.length === 0 ? (
              <p className="empty-text">Henüz sana gelen bir soru yok.</p>
            ) : (
              incomingQuestions.map((q) => {
                const draftValue = answerDrafts[q.id] || '';
                const errText = answerErrors[q.id];

                return (
                  <div key={q.id} className="qa-item">
                    <div className="qa-meta">
                      <span>🕵️ Gizli Gönderici</span>
                      <span>{q.createdAt}</span>
                    </div>
                    <p className="qa-question">{q.text}</p>

                    {q.answer ? (
                      <div className="qa-answer-box">
                        <span className="answer-label">Senin Cevabın:</span>
                        <p>{q.answer}</p>
                        {answerSuccessId === q.id && (
                          <span className="feedback success small">
                            Cevabın kaydedildi!
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="reply-box">
                        <textarea
                          className="msg-input compact"
                          rows={2}
                          placeholder="Cevabını buraya yaz..."
                          value={draftValue}
                          onChange={(e) => handleDraftChange(q.id, e.target.value)}
                        />
                        <div className="input-footer">
                          <span
                            className={`char-counter ${
                              draftValue.length > MAX_LENGTH ? 'over-limit' : ''
                            }`}
                          >
                            {draftValue.length} / {MAX_LENGTH}
                          </span>
                          <button
                            type="button"
                            className="secondary-btn"
                            onClick={() => handleSendAnswer(q.id)}
                          >
                            Cevabı Gönder
                          </button>
                        </div>
                        {errText && <p className="feedback error">{errText}</p>}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
