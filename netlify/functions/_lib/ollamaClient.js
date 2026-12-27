const CREDITS_RE = /usage credits|subscribe|plans/i
const AUTH_RE = /unauthorized|invalid api key|authentication|forbidden/i
const MODEL_RE = /model .* not found|unknown model|no such model/i
const LOCAL_HOST_RE = /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(?::\d+)?(?:\/|$)/i

export class OllamaError extends Error {
  constructor(message, { code = 'UPSTREAM', status = 502 } = {}) {
    super(message)
    this.name = 'OllamaError'
    this.code = code
    this.status = status
  }
}

function extractErrorMessage(data, fallback) {
  if (typeof data?.error === 'string') return data.error
  if (typeof data?.error?.message === 'string') return data.error.message
  if (typeof data?.message === 'string') return data.message
  return fallback
}

function upstreamError(status, rawMessage) {
  const message = rawMessage || `Ollama respondió con HTTP ${status}.`

  if (status === 402 || CREDITS_RE.test(message)) {
    return new OllamaError(
      'La cuenta de Ollama Cloud no tiene créditos disponibles. Añade créditos o suscríbete en https://ollama.com/plans.',
      { code: 'NO_CREDITS', status: 402 }
    )
  }

  if (status === 401 || status === 403 || AUTH_RE.test(message)) {
    return new OllamaError(
      'La API key de Ollama no es válida o no tiene permisos. Revisa OLLAMA_API_KEY.',
      { code: 'AUTH', status: 401 }
    )
  }

  if (status === 429) {
    return new OllamaError(
      'Ollama está limitando las solicitudes. Espera un momento e intenta de nuevo.',
      { code: 'RATE_LIMIT', status: 429 }
    )
  }

  if (MODEL_RE.test(message)) {
    return new OllamaError(
      'El modelo configurado no está disponible en Ollama Cloud. Revisa OLLAMA_MODEL.',
      { code: 'MODEL_NOT_FOUND', status: 502 }
    )
  }

  return new OllamaError(`Error de Ollama: ${message}`, { code: 'UPSTREAM', status: 502 })
}

export async function callOllama({ model, messages, timeoutMs = 25000 }) {
  const host = (process.env.OLLAMA_HOST || 'https://ollama.com').replace(/\/+$/, '')
  const apiKey = process.env.OLLAMA_API_KEY
  const isLocal = LOCAL_HOST_RE.test(host)

  if (!apiKey && !isLocal) {
    throw new OllamaError('OLLAMA_API_KEY no está configurada en el servidor.', {
      code: 'CONFIG',
      status: 500,
    })
  }

  const headers = { 'Content-Type': 'application/json' }
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const response = await fetch(`${host}/api/chat`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ model, messages, stream: false }),
      signal: controller.signal,
    })

    const raw = await response.text()
    let data = {}
    if (raw) {
      try {
        data = JSON.parse(raw)
      } catch {
        data = { error: raw }
      }
    }

    if (!response.ok || data?.error) {
      throw upstreamError(response.status, extractErrorMessage(data, raw))
    }

    return data
  } catch (err) {
    if (err instanceof OllamaError) throw err
    if (err?.name === 'AbortError') {
      throw new OllamaError('La solicitud a Ollama tardó demasiado. Intenta de nuevo.', {
        code: 'TIMEOUT',
        status: 504,
      })
    }
    throw new OllamaError('No se pudo conectar con Ollama. Revisa tu conexión o el servidor.', {
      code: 'NETWORK',
      status: 502,
    })
  } finally {
    clearTimeout(timer)
  }
}

export function toHttpError(err) {
  if (err instanceof OllamaError) {
    return { statusCode: err.status, code: err.code, message: err.message }
  }
  return {
    statusCode: 500,
    code: 'INTERNAL',
    message: 'Error interno al generar el correo. Intenta de nuevo.',
  }
}
