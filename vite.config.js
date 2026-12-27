import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { handleRequest } from './netlify/functions/_lib/handler.js'

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = ''
    req.on('data', (chunk) => {
      data += chunk
      if (data.length > 128 * 1024) {
        reject(new Error('PAYLOAD_TOO_LARGE'))
        req.destroy()
      }
    })
    req.on('end', () => resolve(data))
    req.on('error', reject)
  })
}

function ollamaMiddleware() {
  return {
    name: 'ollama-middleware',
    configureServer(server) {
      server.middlewares.use('/api/ollama', async (req, res) => {
        const ip = req.socket?.remoteAddress || 'unknown'

        let body = ''
        try {
          body = await readBody(req)
        } catch {
          res.statusCode = 413
          res.setHeader('Content-Type', 'application/json')
          res.end(
            JSON.stringify({
              error: {
                code: 'PAYLOAD_TOO_LARGE',
                message: 'La solicitud es demasiado grande.',
              },
            })
          )
          return
        }

        const result = await handleRequest({ method: req.method, body, ip })

        res.statusCode = result.statusCode
        for (const [key, value] of Object.entries(result.headers || {})) {
          res.setHeader(key, value)
        }
        res.end(result.body || '')
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  for (const [key, value] of Object.entries(env)) {
    if (!process.env[key]) {
      process.env[key] = value
    }
  }

  return {
    plugins: [react(), ollamaMiddleware()],
    server: {
      host: true,
      port: 5173,
    },
  }
})
