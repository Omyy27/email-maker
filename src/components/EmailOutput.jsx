import { useEffect, useRef, useState } from 'react'
import DOMPurify from 'dompurify'
import { TONES } from '../constants'
import {
  AlertIcon,
  CheckIcon,
  CopyIcon,
  InfoIcon,
  MailIcon,
  RotateIcon,
  ToneIcon,
} from './icons'
import styles from './EmailOutput.module.css'

function htmlToPlainText(html) {
  if (!html) return ''
  const withBreaks = html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|li|div|tr|h[1-6])>/gi, '\n')
  const doc = new DOMParser().parseFromString(withBreaks, 'text/html')
  return (doc.body.textContent || '')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function legacyCopy(html, plain) {
  const textarea = document.createElement('textarea')
  textarea.value = plain
  textarea.setAttribute('readonly', '')
  textarea.style.position = 'fixed'
  textarea.style.top = '0'
  textarea.style.left = '-9999px'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)
  textarea.select()

  let copiedViaEvent = false
  const onCopy = (event) => {
    if (!event.clipboardData) return
    event.clipboardData.setData('text/html', html)
    event.clipboardData.setData('text/plain', plain)
    event.preventDefault()
    copiedViaEvent = true
  }

  document.addEventListener('copy', onCopy)
  let ok = false
  try {
    ok = document.execCommand('copy')
  } catch {
    ok = false
  }
  document.removeEventListener('copy', onCopy)
  document.body.removeChild(textarea)

  if (!ok && !copiedViaEvent) {
    throw new Error('No se pudo copiar')
  }
}

export default function EmailOutput({
  email,
  loading,
  error,
  toneId,
  stale,
  canRegenerate,
  onRegenerate,
}) {
  const [copyStatus, setCopyStatus] = useState('idle')
  const copyTimerRef = useRef(null)
  const cardRef = useRef(null)
  const headingRef = useRef(null)
  const previousEmailRef = useRef(email)

  const sanitizedEmail = email ? DOMPurify.sanitize(email) : ''
  const tone = TONES.find((item) => item.id === toneId)

  useEffect(() => {
    return () => clearTimeout(copyTimerRef.current)
  }, [])

  useEffect(() => {
    setCopyStatus('idle')
    clearTimeout(copyTimerRef.current)
  }, [email])

  useEffect(() => {
    if (!loading) return
    setCopyStatus('idle')
    clearTimeout(copyTimerRef.current)
  }, [loading])

  useEffect(() => {
    const hadEmail = previousEmailRef.current
    previousEmailRef.current = email
    if (!email || email === hadEmail) return undefined

    const frame = requestAnimationFrame(() => {
      const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      const isNarrow = window.matchMedia?.('(max-width: 900px)').matches
      headingRef.current?.focus({ preventScroll: true })
      cardRef.current?.scrollIntoView({
        behavior: reduceMotion ? 'auto' : 'smooth',
        block: isNarrow ? 'start' : 'nearest',
      })
    })

    return () => cancelAnimationFrame(frame)
  }, [email])

  const copyToClipboard = async () => {
    if (!email || loading) return

    clearTimeout(copyTimerRef.current)

    try {
      const safeHtml = DOMPurify.sanitize(email)
      const plainText = htmlToPlainText(safeHtml)
      let copied = false

      const canWriteRich =
        typeof window !== 'undefined' &&
        typeof window.ClipboardItem === 'function' &&
        typeof navigator.clipboard?.write === 'function'

      if (canWriteRich) {
        try {
          const item = new window.ClipboardItem({
            'text/html': new Blob([safeHtml], { type: 'text/html' }),
            'text/plain': new Blob([plainText], { type: 'text/plain' }),
          })
          await navigator.clipboard.write([item])
          copied = true
        } catch {
          copied = false
        }
      }

      if (!copied && typeof navigator.clipboard?.writeText === 'function') {
        try {
          await navigator.clipboard.writeText(plainText)
          copied = true
        } catch {
          copied = false
        }
      }

      if (!copied) {
        legacyCopy(safeHtml, plainText)
      }

      setCopyStatus('copied')
      copyTimerRef.current = setTimeout(() => setCopyStatus('idle'), 2000)
    } catch {
      setCopyStatus('error')
      copyTimerRef.current = setTimeout(() => setCopyStatus('idle'), 3000)
    }
  }

  const copyLabel =
    copyStatus === 'copied'
      ? 'Copiado'
      : copyStatus === 'error'
        ? 'Error al copiar'
        : 'Copiar'

  return (
    <div
      ref={cardRef}
      className={`card-base ${styles.card} ${email ? styles.cardFilled : ''}`}
      aria-busy={loading}
    >
      {loading && email && (
        <div className={styles.regenerating} role="status" aria-live="polite">
          <span className={styles.spinnerDark} aria-hidden="true" />
          Regenerando correo...
        </div>
      )}

      {!email && !loading && !error && (
        <div className={styles.emptyState}>
          <div className={styles.emptyIcon} aria-hidden="true">
            <MailIcon size={42} />
          </div>
          <p className={styles.emptyTitle}>Tu correo aparecerá aquí</p>
          <p className={styles.emptySubtitle}>
            Escribe tus ideas, elige un tono y genera tu correo.
          </p>
        </div>
      )}

      {loading && !email && (
        <div className={styles.emptyState} role="status" aria-live="polite">
          <div className={styles.pulsingDot} aria-hidden="true" />
          <p className={styles.emptyTitle}>Escribiendo...</p>
          <p className={styles.emptySubtitle}>
            Transformando tus ideas en un correo impecable.
          </p>
        </div>
      )}

      {error && !email && !loading && (
        <div className={styles.errorState} role="alert">
          <div className={styles.errorIcon} aria-hidden="true">
            <AlertIcon size={24} />
          </div>
          <h2 className={styles.errorTitle}>No se pudo generar el correo</h2>
          <p className={styles.errorMessage}>{error}</p>
          <button
            type="button"
            className={styles.retryBtn}
            onClick={onRegenerate}
            disabled={loading || !canRegenerate}
          >
            <RotateIcon size={14} />
            Reintentar
          </button>
        </div>
      )}

      {email && (
        <>
          <div className={styles.outputHeader}>
            <div className={styles.outputMeta}>
              <h2
                ref={headingRef}
                id="email-output-title"
                className={styles.outputLabel}
                tabIndex={-1}
              >
                Correo generado
              </h2>
              {tone && (
                <span className={styles.toneBadge}>
                  <span className={styles.toneIcon} aria-hidden="true">
                    <ToneIcon id={tone.id} size={13} />
                  </span>
                  {tone.label}
                </span>
              )}
            </div>
            <button
              type="button"
              className={`${styles.copyBtn} ${copyStatus === 'copied' ? styles.copyBtnDone : ''} ${copyStatus === 'error' ? styles.copyBtnError : ''}`}
              onClick={copyToClipboard}
              disabled={loading}
            >
              {copyStatus === 'copied' ? (
                <CheckIcon size={14} />
              ) : (
                <CopyIcon size={14} />
              )}
              {copyLabel}
            </button>
            <span className="srOnly" role="status" aria-live="polite">
              {copyStatus === 'copied'
                ? 'Correo copiado al portapapeles.'
                : copyStatus === 'error'
                  ? 'No se pudo copiar el correo. Inténtalo de nuevo.'
                  : ''}
            </span>
          </div>

          <div className={styles.divider} />

          {error && (
            <div className={styles.inlineError} role="alert">
              <span className={styles.inlineErrorIcon} aria-hidden="true">
                <AlertIcon size={18} />
              </span>
              <p>{error}</p>
              <button
                type="button"
                className={styles.inlineRetry}
                onClick={onRegenerate}
                disabled={loading || !canRegenerate}
              >
                Reintentar
              </button>
            </div>
          )}

          <article
            className={styles.emailText}
            aria-labelledby="email-output-title"
            dangerouslySetInnerHTML={{ __html: sanitizedEmail }}
          />

          <p className={styles.disclaimer}>
            <InfoIcon size={15} />
            <span>La IA puede inventar nombres, fechas o datos. Revisa el correo antes de enviarlo.</span>
          </p>

          {!error && (
            <div className={styles.outputFooter}>
              {stale && (
                <p className={styles.staleNote} role="status">
                  El borrador o el tono cambiaron desde esta versión. Regenera para actualizarla.
                </p>
              )}
              <button
                type="button"
                className={styles.regenerateBtn}
                onClick={onRegenerate}
                disabled={loading || !canRegenerate}
                title={
                  !canRegenerate
                    ? 'Añade tus ideas y elige un tono para regenerar'
                    : undefined
                }
              >
                <RotateIcon size={14} />
                Regenerar
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
