import { buildMessages } from './prompt.js'
import { checkRateLimit } from './rateLimit.js'
import { json, corsHeaders } from './http.js'
import { getProvider, mapError } from './provider.js'
import { validateRequest, ValidationError } from './validate.js'

const DEFAULT_TIMEOUT_MS = 25_000

function getTimeoutMs() {
  const raw = process.env.LLM_TIMEOUT_MS ?? process.env.OLLAMA_TIMEOUT_MS
  const value = Number(raw)
  if (!Number.isFinite(value) || value <= 0) return DEFAULT_TIMEOUT_MS
  return Math.min(Math.max(Math.floor(value), 1_000), 55_000)
}

export async function handleRequest({ method, body, ip }) {
  if (method === 'OPTIONS') {
    return { statusCode: 204, headers: corsHeaders(), body: '' }
  }

  if (method !== 'POST') {
    return json(405, {
      error: { code: 'METHOD_NOT_ALLOWED', message: 'Método no permitido.' },
    })
  }

  const rate = checkRateLimit(ip)
  if (!rate.allowed) {
    return json(
      429,
      {
        error: {
          code: 'RATE_LIMIT',
          message: 'Demasiadas solicitudes. Espera un momento e intenta de nuevo.',
        },
      },
      { 'Retry-After': String(rate.retryAfter) }
    )
  }

  try {
    const payload = validateRequest(body)
    const messages = buildMessages(payload)
    const provider = getProvider()

    const content = await provider.generate({
      messages,
      timeoutMs: getTimeoutMs(),
    })

    if (!String(content).trim()) {
      return json(502, {
        error: {
          code: 'EMPTY_RESPONSE',
          message: 'El modelo devolvió una respuesta vacía. Intenta de nuevo.',
        },
      })
    }

    return json(200, { content })
  } catch (err) {
    if (err instanceof ValidationError) {
      return json(err.status, { error: { code: err.code, message: err.message } })
    }

    const mapped = mapError(err)
    return json(mapped.statusCode, {
      error: { code: mapped.code, message: mapped.message },
    })
  }
}
