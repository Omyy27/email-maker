import { useCallback, useRef, useState } from 'react'
import { cleanEmailResponse } from '../constants'

const REQUEST_TIMEOUT_MS = 60_000

const MESSAGES = {
  NO_CREDITS:
    'La cuenta de Ollama Cloud no tiene créditos disponibles. Añade créditos o suscríbete en https://ollama.com/plans.',
  AUTH: 'La API key del proveedor de IA no es válida o no tiene permisos.',
  RATE_LIMIT: 'Se alcanzó el límite de solicitudes. Espera un momento e intenta de nuevo.',
  TIMEOUT: 'La solicitud al proveedor de IA tardó demasiado. Intenta de nuevo.',
  MODEL_NOT_FOUND: 'El modelo configurado no está disponible. Revisa la configuración.',
  NETWORK: 'No se pudo conectar con el proveedor de IA. Revisa tu conexión o el servidor.',
  EMPTY_RESPONSE: 'El modelo devolvió una respuesta vacía. Intenta de nuevo.',
  CONFIG: 'La configuración del proveedor de IA en el servidor está incompleta.',
  INTERNAL: 'Error interno al generar el correo. Intenta de nuevo.',
}

function friendlyError(code, message, status) {
  const text = typeof message === 'string' ? message.trim() : ''

  if (text && /usage credits|subscribe/i.test(text)) return MESSAGES.NO_CREDITS
  if (text && !/^HTTP \d+$/i.test(text)) return text

  if (MESSAGES[code]) return MESSAGES[code]
  if (status === 401 || status === 403) return MESSAGES.AUTH
  if (status === 402) return MESSAGES.NO_CREDITS
  if (status === 429) return MESSAGES.RATE_LIMIT
  if (status === 504) return MESSAGES.TIMEOUT
  return MESSAGES.INTERNAL
}

export function useEmailGenerator() {
  const [generatedEmail, setGeneratedEmail] = useState('')
  const [generatedTone, setGeneratedTone] = useState(null)
  const [generatedInputs, setGeneratedInputs] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const controllerRef = useRef(null)

  const cancel = useCallback(() => {
    const controller = controllerRef.current
    controllerRef.current = null
    controller?.abort()
    setLoading(false)
  }, [])

  const reset = useCallback(() => {
    const controller = controllerRef.current
    controllerRef.current = null
    controller?.abort()
    setLoading(false)
    setGeneratedEmail('')
    setGeneratedTone(null)
    setGeneratedInputs(null)
    setError('')
  }, [])

  const generate = useCallback(async ({ thoughts, selectedTone, replyContext }) => {
    if (!thoughts.trim() || !selectedTone) return

    controllerRef.current?.abort()

    const controller = new AbortController()
    controllerRef.current = controller
    let timedOut = false

    const timer = setTimeout(() => {
      timedOut = true
      controller.abort()
    }, REQUEST_TIMEOUT_MS)

    setLoading(true)
    setError('')

    const normalizedReply = replyContext || ''

    try {
      const response = await fetch('/api/ollama', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          thoughts,
          toneId: selectedTone,
          replyContext: normalizedReply,
        }),
        signal: controller.signal,
      })

      const raw = await response.text()
      let data = {}
      if (raw) {
        try {
          data = JSON.parse(raw)
        } catch {
          data = {}
        }
      }

      if (!response.ok) {
        const code = data?.error?.code
        const message =
          (typeof data?.error === 'string' ? data.error : data?.error?.message) ||
          data?.message ||
          `HTTP ${response.status}`
        throw new Error(friendlyError(code, message, response.status))
      }

      const content = data?.content || data?.message?.content || data?.response || ''
      const cleaned = cleanEmailResponse(content)
      if (!cleaned) {
        throw new Error(MESSAGES.EMPTY_RESPONSE)
      }

      setGeneratedEmail(cleaned)
      setGeneratedTone(selectedTone)
      setGeneratedInputs({
        thoughts,
        toneId: selectedTone,
        replyContext: normalizedReply,
      })
    } catch (e) {
      if (controllerRef.current !== controller) return

      if (e?.name === 'AbortError') {
        if (timedOut) setError(MESSAGES.TIMEOUT)
      } else {
        setError(e?.message || 'Ocurrió un error al generar el correo. Intenta de nuevo.')
      }
    } finally {
      clearTimeout(timer)
      if (controllerRef.current === controller) {
        controllerRef.current = null
        setLoading(false)
      }
    }
  }, [])

  return {
    generatedEmail,
    generatedTone,
    generatedInputs,
    loading,
    error,
    generate,
    cancel,
    reset,
  }
}
