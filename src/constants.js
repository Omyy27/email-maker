export const TONES = [
  { id: 'formal',      label: 'Formal',      icon: '◈', desc: 'Profesional y estructurado' },
  { id: 'concise',     label: 'Conciso',     icon: '◉', desc: 'Directo al punto'            },
  { id: 'warm',        label: 'Cálido',      icon: '◍', desc: 'Amigable y cercano'          },
  { id: 'persuasive',  label: 'Persuasivo',  icon: '◎', desc: 'Convincente y claro'         },
  { id: 'diplomatic',  label: 'Diplomático', icon: '◌', desc: 'Con tacto y equilibrado'     },
  { id: 'assertive',   label: 'Asertivo',    icon: '●', desc: 'Directo y seguro'            },
]

export function stripHtml(html) {
  if (!html) return ''
  return html.replace(/<[^>]*>/g, '').trim()
}

export function cleanEmailResponse(raw) {
  if (!raw) return ''
  let cleaned = raw.replace(/```html\s*/gi, '').replace(/```\s*/g, '')
  const bodyMatch = cleaned.match(/<body[^>]*>([\s\S]*)<\/body>/i)
  if (bodyMatch) {
    cleaned = bodyMatch[1].trim()
  }
  cleaned = cleaned.replace(/<!DOCTYPE[^>]*>/gi, '').replace(/<html[^>]*>/gi, '').replace(/<\/html>/gi, '').replace(/<head[^>]*>[\s\S]*?<\/head>/gi, '').replace(/<title[^>]*>[\s\S]*?<\/title>/gi, '')
  return cleaned.trim()
}
