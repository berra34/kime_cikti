interface HintTemplatesProps {
  type: 'want' | 'avoid'
  onSelect: (template: string) => void
}

const WANT_TEMPLATES = [
  'Boş zamanımda ',
  'Şu aralar çok ilgilendiğim: ',
  'En sevdiğim hobiler: ',
  'Sevdiğim renkler / tarzım: ',
]

const AVOID_TEMPLATES = [
  'Bende zaten çok var: ',
  'Hiç kullanmam: ',
  'Alerjim / hassasiyetim var: ',
  'Pek tarzım değil: ',
]

export function HintTemplates({ type, onSelect }: HintTemplatesProps) {
  const templates = type === 'want' ? WANT_TEMPLATES : AVOID_TEMPLATES

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-[11px] text-emerald-200/60 mr-1">Hızlı şablonlar:</span>
      {templates.map((tpl) => (
        <button
          key={tpl}
          type="button"
          onClick={() => onSelect(tpl)}
          className="text-xs px-2.5 py-1 rounded-full bg-pine-950 hover:bg-pine-800 border border-emerald-800/80 hover:border-amber-400/60 text-emerald-100/90 transition cursor-pointer"
        >
          {tpl.trim()}...
        </button>
      ))}
    </div>
  )
}