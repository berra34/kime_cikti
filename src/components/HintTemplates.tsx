import { Sparkles } from 'lucide-react'
import type { WishlistKind } from '../types'

const TEMPLATES: Record<WishlistKind, string[]> = {
  wanted: [
    'Kahve / çay ekipmanları',
    'Bilim kurgu veya polisiye kitaplar',
    'Masaüstü düzenleyici / kırtasiye',
    'Kutu oyunu veya puzzle',
    'Sıcak tutan çorap / atkı',
  ],
  unwanted: [
    'Parfüm veya kozmetik',
    'Kıyafet (beden riski)',
    'Aşırı şekerli atıştırmalıklar',
    'Kupa / bardak (çok fazla var)',
    'Kırılabilir süs eşyaları',
  ],
}

interface HintTemplatesProps {
  type: WishlistKind
  onSelect: (template: string) => void
}

export function HintTemplates({ type, onSelect }: HintTemplatesProps) {
  return (
    <div className="space-y-1.5">
      <p className="text-[11px] text-emerald-200/60 flex items-center gap-1">
        <Sparkles className="w-3 h-3 text-amber-400" />
        Hızlı şablon seç (tıklayınca kutuya yazılır):
      </p>
      <div className="flex flex-wrap gap-1.5">
        {TEMPLATES[type].map((tpl) => (
          <button
            key={tpl}
            type="button"
            onClick={() => onSelect(tpl)}
            className="text-xs px-2.5 py-1 rounded-full bg-pine-950 hover:bg-emerald-900/60 border border-emerald-800/80 text-emerald-100/90 transition cursor-pointer"
          >
            + {tpl}
          </button>
        ))}
      </div>
    </div>
  )
}