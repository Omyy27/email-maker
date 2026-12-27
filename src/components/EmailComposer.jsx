import { useEffect, useState } from 'react'
import Header from './Header'
import ToneSelector from './ToneSelector'
import EmailOutput from './EmailOutput'
import RichTextEditor from './RichTextEditor'
import { ChevronIcon } from './icons'
import { useEmailGenerator } from '../hooks/useEmailGenerator'
import { LIMITS, TONES, stripHtml } from '../constants'
import styles from './EmailComposer.module.css'

const DRAFT_STORAGE_KEY = 'lettercraft:draft:v1'
const EMPTY_DRAFT = { thoughts: '', selectedTone: null, replyContext: '' }

function loadSavedDraft() {
  if (typeof window === 'undefined') return EMPTY_DRAFT
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY)
    if (!raw) return EMPTY_DRAFT
    const data = JSON.parse(raw)
    if (!data || typeof data !== 'object') return EMPTY_DRAFT
    const thoughts = typeof data.thoughts === 'string' ? data.thoughts : ''
    const replyContext = typeof data.replyContext === 'string' ? data.replyContext : ''
    const selectedTone = TONES.some((tone) => tone.id === data.selectedTone)
      ? data.selectedTone
      : null
    return { thoughts, selectedTone, replyContext }
  } catch {
    return EMPTY_DRAFT
  }
}

function clearSavedDraft() {
  try {
    window.localStorage.removeItem(DRAFT_STORAGE_KEY)
  } catch {
    // localStorage puede no estar disponible (modo privado, permisos...)
  }
}

const formatNumber = (value) => value.toLocaleString('es-ES')

export default function EmailComposer() {
  const [initialDraft] = useState(loadSavedDraft)
  const [thoughts, setThoughts] = useState(initialDraft.thoughts)
  const [selectedTone, setSelectedTone] = useState(initialDraft.selectedTone)
  const [replyContext, setReplyContext] = useState(initialDraft.replyContext)
  const [showReply, setShowReply] = useState(() => Boolean(initialDraft.replyContext.trim()))

  const {
    generatedEmail,
    generatedTone,
    generatedInputs,
    loading,
    error,
    generate,
    cancel,
    reset,
  } = useEmailGenerator()

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        if (stripHtml(thoughts).trim() || selectedTone || replyContext.trim()) {
          window.localStorage.setItem(
            DRAFT_STORAGE_KEY,
            JSON.stringify({ thoughts, selectedTone, replyContext })
          )
        } else {
          window.localStorage.removeItem(DRAFT_STORAGE_KEY)
        }
      } catch {
        // El borrador sigue funcionando en memoria aunque no se pueda guardar.
      }
    }, 250)

    return () => clearTimeout(timer)
  }, [thoughts, selectedTone, replyContext])

  const thoughtsLength = stripHtml(thoughts).length
  const replyLength = stripHtml(replyContext).length
  const thoughtsOver = thoughtsLength > LIMITS.thoughts
  const replyOver = replyLength > LIMITS.reply

  const canGenerate =
    thoughtsLength > 0 && Boolean(selectedTone) && !thoughtsOver && !replyOver

  const hasContent =
    thoughtsLength > 0 ||
    Boolean(selectedTone) ||
    replyLength > 0 ||
    Boolean(generatedEmail) ||
    Boolean(error)

  const stale = Boolean(generatedEmail) && Boolean(generatedInputs) && (
    thoughts !== generatedInputs.thoughts ||
    selectedTone !== generatedInputs.toneId ||
    replyContext !== generatedInputs.replyContext
  )

  let generateHint = ''
  if (!thoughtsLength && !selectedTone) {
    generateHint = 'Añade tus ideas y elige un tono para generar.'
  } else if (!thoughtsLength) {
    generateHint = 'Añade tus ideas para generar el correo.'
  } else if (!selectedTone) {
    generateHint = 'Elige un tono para generar el correo.'
  }

  const handleGenerate = () => {
    if (!canGenerate) return
    generate({ thoughts, selectedTone, replyContext })
  }

  const handleClear = () => {
    reset()
    setThoughts('')
    setSelectedTone(null)
    setReplyContext('')
    setShowReply(false)
    clearSavedDraft()
    requestAnimationFrame(() => {
      document.getElementById('email-editor-content')?.focus()
    })
  }

  return (
    <div className={styles.root}>
      {/* Decorative backgrounds */}
      <div className={styles.bgMesh} aria-hidden="true" />
      <div className={styles.bgGrid} aria-hidden="true" />

      <Header />

      <main className={styles.main}>
        {/* ── Left column ── */}
        <section className={styles.column} aria-label="Borrador del correo">
          {/* Thoughts */}
          <div className={`card-base ${styles.card}`}>
            <div className={styles.cardHeader}>
              <h2 className={styles.label} id="thoughts-label">
                <span className={styles.labelIcon} aria-hidden="true">01</span>
                ¿Qué quieres decir?
              </h2>
              {hasContent && (
                <button type="button" className={styles.clearBtn} onClick={handleClear}>
                  Limpiar
                </button>
              )}
            </div>
            <p className={styles.hint} id="thoughts-hint">
              Escribe en borrador — usa el formato para dar énfasis.
            </p>
            <RichTextEditor
              value={thoughts}
              onChange={setThoughts}
              placeholder="Ej: Necesito pedirle a mi jefe que me apruebe unos días de vacaciones para la próxima semana, pero no quiero que parezca que lo estoy poniendo en un aprieto..."
              ariaLabel="Borrador del correo"
              describedBy="thoughts-hint thoughts-count"
            />
            <div
              className={`${styles.charCount} ${thoughtsOver ? styles.charCountOver : ''}`}
              id="thoughts-count"
            >
              {formatNumber(thoughtsLength)} / {formatNumber(LIMITS.thoughts)} caracteres
            </div>
            {thoughtsOver && (
              <p className={styles.limitError} role="alert">
                Has superado el máximo de {formatNumber(LIMITS.thoughts)} caracteres. Reduce el
                borrador para poder generar.
              </p>
            )}
          </div>

          {/* Reply context (optional) */}
          <div className={`card-base ${styles.card}`}>
            <button
              type="button"
              className={styles.toggleBtn}
              onClick={() => setShowReply((open) => !open)}
              aria-expanded={showReply}
              aria-controls="reply-context-panel"
            >
              <span className={styles.toggleIcon} aria-hidden="true">
                <ChevronIcon open={showReply} />
              </span>
              <span className={styles.toggleLabel}>¿Estás respondiendo a un correo?</span>
              <span className={styles.optionalBadge}>Opcional</span>
            </button>

            {showReply && (
              <div id="reply-context-panel" className={styles.replyBox}>
                <label htmlFor="reply-context" className={styles.hint}>
                  Pega aquí el correo al que vas a responder.
                </label>
                <textarea
                  id="reply-context"
                  className={`${styles.textarea} ${styles.textareaSmall}`}
                  placeholder="Pega el correo original aquí..."
                  value={replyContext}
                  onChange={(event) => setReplyContext(event.target.value)}
                  aria-describedby="reply-count"
                  rows={4}
                />
                <div
                  className={`${styles.charCount} ${replyOver ? styles.charCountOver : ''}`}
                  id="reply-count"
                >
                  {formatNumber(replyLength)} / {formatNumber(LIMITS.reply)} caracteres
                </div>
                {replyOver && (
                  <p className={styles.limitError} role="alert">
                    El correo original supera el máximo de {formatNumber(LIMITS.reply)} caracteres.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Tone selector */}
          <ToneSelector selectedTone={selectedTone} onSelect={setSelectedTone} />

          {/* Generate button */}
          <div className={styles.actions}>
            <button
              type="button"
              className={`${styles.generateBtn} ${canGenerate && !loading ? styles.generateBtnActive : ''} ${loading ? styles.generateBtnLoading : ''}`}
              onClick={handleGenerate}
              disabled={!canGenerate || loading}
              aria-busy={loading}
              aria-describedby={!loading && generateHint ? 'generate-hint' : undefined}
            >
              {loading ? (
                <span className={styles.loadingRow}>
                  <span className={styles.spinner} aria-hidden="true" />
                  Redactando tu correo...
                </span>
              ) : (
                'Generar correo'
              )}
            </button>

            {loading && (
              <button type="button" className={styles.cancelBtn} onClick={cancel}>
                Cancelar generación
              </button>
            )}

            {!loading && generateHint && (
              <p id="generate-hint" className={styles.generateHint}>
                {generateHint}
              </p>
            )}
          </div>
        </section>

        {/* ── Right column ── */}
        <section className={styles.column} aria-label="Correo generado">
          <EmailOutput
            email={generatedEmail}
            loading={loading}
            error={error}
            toneId={generatedTone}
            stale={stale}
            canRegenerate={canGenerate}
            onRegenerate={handleGenerate}
          />
        </section>
      </main>
    </div>
  )
}
