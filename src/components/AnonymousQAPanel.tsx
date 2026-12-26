import { useEffect, useState } from 'react'
import {
  answerAnonymousQuestion,
  askAnonymousQuestion,
  fetchMyReceivedQuestions,
  fetchMySentQuestions,
} from '../lib/messagesApi'
import { MESSAGE_MAX_LENGTH, type AnonymousMessage } from '../types/messages'

interface AnonymousQAPanelProps {
  groupId: string
}

export function AnonymousQAPanel({ groupId }: AnonymousQAPanelProps) {
  const [activeTab, setActiveTab] = useState<'ask' | 'inbox'>('ask')
  const [sent, setSent] = useState<AnonymousMessage[]>([])
  const [received, setReceived] = useState<AnonymousMessage[]>([])
  const [questionText, setQuestionText] = useState('')
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    const load = async () => {
      try {
        const [sentRows, receivedRows] = await Promise.all([
          fetchMySentQuestions(groupId),
          fetchMyReceivedQuestions(groupId),
        ])
        if (!active) return
        setSent(sentRows)
        setReceived(receivedRows)
        setError('')
      } catch (err) {
        if (!active) return
        setError(err instanceof Error ? err.message : 'Sorular yüklenemedi.')
      }
    }

    void load()
    return () => {
      active = false
    }
  }, [groupId])

  const handleAsk = async () => {
    const trimmed = questionText.trim()
    if (!trimmed) {
      setError('Lütfen bir soru yazın.')
      return
    }
    if (trimmed.length > MESSAGE_MAX_LENGTH) {
      setError(`Soru en fazla ${MESSAGE_MAX_LENGTH} karakter olabilir.`)
      return
    }
    setLoading(true)
    setError('')
    try {
      const created = await askAnonymousQuestion(groupId, trimmed)
      if (created) {
        setSent((prev) => [...prev, created])
      } else {
        const refreshed = await fetchMySentQuestions(groupId)
        setSent(refreshed)
      }
      setQuestionText('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Soru gönderilemedi.')
    } finally {
      setLoading(false)
    }
  }

  const handleAnswer = async (messageId: string) => {
    const trimmed = (answerDrafts[messageId] ?? '').trim()
    if (!trimmed) {
      setError('Lütfen bir cevap yazın.')
      return
    }
    if (trimmed.length > MESSAGE_MAX_LENGTH) {
      setError(`Cevap en fazla ${MESSAGE_MAX_LENGTH} karakter olabilir.`)
      return
    }
    setLoading(true)
    setError('')
    try {
      const updated = await answerAnonymousQuestion(messageId, trimmed)
      if (updated) {
        setReceived((prev) => prev.map((m) => (m.id === messageId ? updated : m)))
      } else {
        const refreshed = await fetchMyReceivedQuestions(groupId)
        setReceived(refreshed)
      }
      setAnswerDrafts((prev) => ({ ...prev, [messageId]: '' }))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cevap gönderilemedi.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-900/85 p-6 text-white shadow-xl">
      <h2 className="text-xl font-bold text-amber-200 mb-3">Anonim Soru-Cevap</h2>

      <div className="mb-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-950 p-1">
        <button
          type="button"
          onClick={() => setActiveTab('ask')}
          className={`rounded-lg py-2 text-sm font-semibold transition ${
            activeTab === 'ask'
              ? 'bg-red-600 text-white'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          Soru Sor ({sent.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('inbox')}
          className={`rounded-lg py-2 text-sm font-semibold transition ${
            activeTab === 'inbox'
              ? 'bg-emerald-700 text-white'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          Gelen Sorular ({received.length})
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-red-500/40 bg-red-950/60 px-3 py-2 text-sm text-red-200">
          {error}
        </div>
      )}

      {activeTab === 'ask' ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-700 bg-slate-950/60 p-4">
            <label className="mb-2 block text-xs font-semibold text-slate-300">
              Eşleştiğin kişiye anonim bir soru sor
            </label>
            <textarea
              rows={3}
              maxLength={MESSAGE_MAX_LENGTH}
              value={questionText}
              onChange={(e) => setQuestionText(e.target.value)}
              placeholder="Örn: En sevdiğin renk veya kahve türü nedir?"
              className="w-full resize-none rounded-lg border border-slate-700 bg-slate-900 p-3 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
            />
            <div className="mt-2 flex items-center justify-between">
              <span className="text-xs text-slate-400">
                {questionText.length} / {MESSAGE_MAX_LENGTH}
              </span>
              <button
                type="button"
                disabled={loading}
                onClick={handleAsk}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-50"
              >
                {loading ? 'Gönderiliyor...' : 'Anonim Gönder'}
              </button>
            </div>
          </div>

          {sent.length === 0 ? (
            <p className="text-center text-sm text-slate-400">Henüz soru göndermedin.</p>
          ) : (
            <ul className="space-y-3">
              {sent.map((m) => (
                <li
                  key={m.id}
                  className="rounded-xl border border-slate-700 bg-slate-950/60 p-4 text-sm"
                >
                  <p className="font-medium text-amber-100">{m.question}</p>
                  {m.answer ? (
                    <p className="mt-2 rounded-lg bg-emerald-950/50 px-3 py-2 text-emerald-200">
                      Cevap: {m.answer}
                    </p>
                  ) : (
                    <p className="mt-2 text-xs text-slate-400">Henüz cevaplanmadı.</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {received.length === 0 ? (
            <p className="text-center text-sm text-slate-400">
              Sana henüz anonim bir soru gelmedi.
            </p>
          ) : (
            received.map((m) => {
              const draft = answerDrafts[m.id] ?? ''
              return (
                <div
                  key={m.id}
                  className="rounded-xl border border-slate-700 bg-slate-950/60 p-4 text-sm"
                >
                  <p className="font-medium text-amber-100">{m.question}</p>
                  {m.answer ? (
                    <p className="mt-2 rounded-lg bg-emerald-950/50 px-3 py-2 text-emerald-200">
                      Cevabın: {m.answer}
                    </p>
                  ) : (
                    <div className="mt-3 space-y-2">
                      <textarea
                        rows={2}
                        maxLength={MESSAGE_MAX_LENGTH}
                        value={draft}
                        onChange={(e) =>
                          setAnswerDrafts((prev) => ({ ...prev, [m.id]: e.target.value }))
                        }
                        placeholder="Cevabını yaz..."
                        className="w-full resize-none rounded-lg border border-slate-700 bg-slate-900 p-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
                      />
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-slate-400">
                          {draft.length} / {MESSAGE_MAX_LENGTH}
                        </span>
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() => handleAnswer(m.id)}
                          className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-50"
                        >
                          Cevapla
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>
      )}
    </section>
  )
}
