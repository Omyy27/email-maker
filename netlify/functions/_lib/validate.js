import { SERVER_TONES } from './prompt.js'

export const LIMITS = {
  bodyBytes: 64 * 1024,
  thoughtsRaw: 20_000,
  thoughtsText: 5_000,
  replyRaw: 20_000,
  replyText: 10_000,
}

export class ValidationError extends Error {
  constructor(message, { status = 400, code = 'VALIDATION' } = {}) {
    super(message)
    this.name = 'ValidationError'
    this.status = status
    this.code = code
  }
}

export function stripHtml(value) {
  return String(value)
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function byteLength(value) {
  if (typeof Buffer !== 'undefined') return Buffer.byteLength(value, 'utf8')
  return new TextEncoder().encode(value).length
}

export function validateRequest(rawBody) {
  if (typeof rawBody !== 'string' || rawBody.length === 0) {
    throw new ValidationError('El cuerpo de la solicitud está vacío.', { code: 'EMPTY_BODY' })
  }

  if (byteLength(rawBody) > LIMITS.bodyBytes) {
    throw new ValidationError('La solicitud es demasiado grande.', {
      status: 413,
      code: 'PAYLOAD_TOO_LARGE',
    })
  }

  let body
  try {
    body = JSON.parse(rawBody)
  } catch {
    throw new ValidationError('El cuerpo de la solicitud no es JSON válido.', {
      code: 'INVALID_JSON',
    })
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ValidationError('El cuerpo de la solicitud debe ser un objeto JSON.', {
      code: 'INVALID_BODY',
    })
  }

  const { thoughts, toneId, replyContext } = body

  if (typeof thoughts !== 'string') {
    throw new ValidationError('El campo "thoughts" es obligatorio.', {
      code: 'MISSING_THOUGHTS',
    })
  }

  if (thoughts.length > LIMITS.thoughtsRaw) {
    throw new ValidationError('El borrador es demasiado largo.', {
      status: 413,
      code: 'THOUGHTS_TOO_LARGE',
    })
  }

  const thoughtsText = stripHtml(thoughts)
  if (!thoughtsText) {
    throw new ValidationError('Escribe al menos una idea para generar el correo.', {
      code: 'EMPTY_THOUGHTS',
    })
  }

  if (thoughtsText.length > LIMITS.thoughtsText) {
    throw new ValidationError(
      `El borrador supera el máximo de ${LIMITS.thoughtsText} caracteres.`,
      { code: 'THOUGHTS_TOO_LONG' }
    )
  }

  if (typeof toneId !== 'string' || !SERVER_TONES[toneId]) {
    throw new ValidationError('Selecciona un tono válido.', { code: 'INVALID_TONE' })
  }

  let reply = ''
  if (replyContext !== undefined && replyContext !== null) {
    if (typeof replyContext !== 'string') {
      throw new ValidationError('El contexto de respuesta debe ser texto.', {
        code: 'INVALID_REPLY',
      })
    }

    if (replyContext.length > LIMITS.replyRaw) {
      throw new ValidationError('El correo original es demasiado largo.', {
        status: 413,
        code: 'REPLY_TOO_LARGE',
      })
    }

    if (stripHtml(replyContext).length > LIMITS.replyText) {
      throw new ValidationError(
        `El correo original supera el máximo de ${LIMITS.replyText} caracteres.`,
        { code: 'REPLY_TOO_LONG' }
      )
    }

    reply = replyContext.trim()
  }

  return { thoughts: thoughts.trim(), toneId, replyContext: reply }
}
