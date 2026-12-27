const AUTH_RE = /invalid api key|invalid_api_key|unauthorized|authentication|forbidden/i
const RATE_RE = /rate limit|rate_limit|too many requests|quota/i
const MODEL_RE = /model .* does not exist|model_not_found|unknown model|decommissioned|no such model|model .* not found/i

const DEFAULT_BASE_URL = 'https://api.groq.com/openai/v1'

export class GroqError extends Error {
  constructor(message, { code = 'UPSTREAM', status = 502 } = {}) {
    super(message)
    this.name = 'GroqError'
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
  const message = rawMessage || `Groq respondió con HTTP ${status}.`

  if (status === 401 || status === 403 || AUTH_RE.test(message)) {
    return new GroqError(
      'La API key de Groq no es válida o no tiene permisos. Revisa GROQ_API_KEY.',
      { code: 'AUTH', status: 401 }
    )
  }

  if (status === 429 || RATE_RE.test(message)) {
    return new GroqError(
      'Alcanzaste el límite gratuito de Groq (10 peticiones por minuto o 100 al día). Espera un momento o inténtalo de nuevo más tarde.',
      { code: 'RATE_LIMIT', status: 429 }
    )
  }

  if (MODEL_RE.test(message)) {
    return new GroqError(
      'El modelo de Groq configurado no está disponible. Revisa GROQ_MODEL.',
      { code: 'MODEL_NOT_FOUND', status: 502 }
    )
  }

  if (status === 413) {
    return new GroqError('La solicitud es demasiado grande para Groq.', {
      code: 'PAYLOAD_TOO_LARGE',
      status: 413,
    })
  }

  return new GroqError(
    `Groq no pudo procesar la solicitud (HTTP ${status}). Intenta de nuevo.`,
    { code: 'UPSTREAM', status: 502 }
  )
}

export async function callGroq({ model, messages, timeoutMs = 25000 }) {
  const apiKey = process.env.GROQ_API_KEY
  if (!apiKey) {
    throw new GroqError('GROQ_API_KEY no está configurada en el servidor.', {
      code: 'CONFIG',
      status: 500,
    })
  }

  const baseUrl = (process.env.GROQ_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '')
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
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
    if (err instanceof GroqError) throw err
    if (err?.name === 'AbortError') {
      throw new GroqError('La solicitud a Groq tardó demasiado. Intenta de nuevo.', {
        code: 'TIMEOUT',
        status: 504,
      })
    }
    throw new GroqError('No se pudo conectar con Groq. Revisa tu conexión o el servidor.', {
      code: 'NETWORK',
      status: 502,
    })
  } finally {
    clearTimeout(timer)
  }
}

export function toHttpError(err) {
  if (err instanceof GroqError) {
    return { statusCode: err.status, code: err.code, message: err.message }
  }
  return {
    statusCode: 500,
    code: 'INTERNAL',
    message: 'Error interno al generar el correo. Intenta de nuevo.',
  }
}
