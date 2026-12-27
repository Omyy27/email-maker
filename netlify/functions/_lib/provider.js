import {
  callOllama,
  toHttpError as toOllamaHttpError,
  OllamaError,
} from './ollamaClient.js'
import {
  callGroq,
  toHttpError as toGroqHttpError,
  GroqError,
} from './groqClient.js'

const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-120b'
const DEFAULT_OLLAMA_MODEL = 'gpt-oss:120b'

export class ProviderConfigError extends Error {
  constructor(message) {
    super(message)
    this.name = 'ProviderConfigError'
    this.code = 'CONFIG'
    this.status = 500
  }
}

export function getProvider() {
  const configured = (process.env.LLM_PROVIDER || '').trim().toLowerCase()
  const name = configured || (process.env.GROQ_API_KEY ? 'groq' : 'ollama')

  if (name === 'groq') {
    const model = process.env.GROQ_MODEL || DEFAULT_GROQ_MODEL
    return {
      name,
      model,
      async generate({ messages, timeoutMs }) {
        const data = await callGroq({ model, messages, timeoutMs })
        return data?.choices?.[0]?.message?.content ?? ''
      },
    }
  }

  if (name === 'ollama') {
    const model = process.env.OLLAMA_MODEL || DEFAULT_OLLAMA_MODEL
    return {
      name,
      model,
      async generate({ messages, timeoutMs }) {
        const data = await callOllama({ model, messages, timeoutMs })
        return data?.message?.content ?? data?.response ?? ''
      },
    }
  }

  throw new ProviderConfigError(
    `LLM_PROVIDER="${configured}" no es válido. Usa "groq" u "ollama".`
  )
}

export function mapError(err) {
  if (err instanceof GroqError) return toGroqHttpError(err)
  if (err instanceof OllamaError) return toOllamaHttpError(err)
  if (err instanceof ProviderConfigError) {
    return { statusCode: err.status, code: err.code, message: err.message }
  }
  return {
    statusCode: 500,
    code: 'INTERNAL',
    message: 'Error interno al generar el correo. Intenta de nuevo.',
  }
}
