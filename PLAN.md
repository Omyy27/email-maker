# Lettercraft — Plan de mejoras (Paso 1 + Paso 2 + Groq)

> Estado: **Paso 1, Paso 2 y proveedor gratuito Groq implementados** (21/11/2026 y 26/12/2026). Item 2.16 verificado con Groq.
> Checklist actualizado a medida que se completaron los items.

## Contexto / diagnóstico

- La key de Ollama Cloud es válida (`GET /api/tags` responde 200 y `gpt-oss:120b` existe).
- `POST /api/chat` con `gpt-oss:120b` y `gpt-oss:20b` devuelve:
  `{"error":"Add usage credits or subscribe and save up to 66%: https://ollama.com/plans ..."}`
- Causa: **cuenta sin créditos / sin suscripción activa**. Requiere acción del usuario en https://ollama.com/plans (o usar Ollama local).
- Bug adicional: `src/hooks/useEmailGenerator.js` muestra el JSON crudo del error porque `err.error` es string, no objeto.

## Decisiones de diseño

- **Un solo backend compartido** entre dev (Vite) y producción (Netlify Function), para eliminar la duplicación actual.
- **El cliente ya no envía `model` ni `messages`.** Nuevo contrato:
  - Request: `POST /api/ollama` → `{ thoughts, toneId, replyContext? }`
  - Response OK: `{ content: "<html>" }`
  - Response error: `{ error: { code, message } }`
- **El prompt vive solo en el servidor** (no se incluye en el bundle del navegador).
- **Modelo**: solo desde `OLLAMA_MODEL` del servidor. Se ignora cualquier modelo enviado por el cliente. Opcional: lista blanca `OLLAMA_ALLOWED_MODELS`.
- **Timeouts**: servidor 25 s (por debajo del corte de funciones síncronas de Netlify); cliente 30 s. Usar `AbortController` real, no `Promise.race`.
- **Límites**: `thoughts` ≤ 5.000 caracteres, `replyContext` ≤ 10.000, body ≤ 64 KB.
- **Rate limit**: best-effort en memoria por IP (10 req/min). Nota: en serverless es por instancia; sirve como primera barrera, no como garantía global.
- **Local Ollama**: si `OLLAMA_HOST` apunta a localhost, `OLLAMA_API_KEY` deja de ser obligatoria.
- **Proveedor gratuito (26/12/2026)**: Ollama Cloud ya no tiene plan gratuito. Se añade **Groq** (`openai/gpt-oss-120b`, plan gratuito: 10 req/min, 100 req/día, 200k tokens/día) como proveedor recomendado. Selección con `LLM_PROVIDER=groq|ollama`; si no se define, se usa Groq cuando existe `GROQ_API_KEY`.

---

## Paso 1 — Errores claros + timeout/abort

### Backend

- [x] **1.1** Crear `netlify/functions/_lib/ollamaClient.js`
  - `callOllama({ model, messages, timeoutMs = 25000 })` usando `fetch` directo a `${host}/api/chat`.
  - `AbortController` + `setTimeout`, limpiando el timer en `finally`.
  - Detectar `AbortError` y devolver error tipado `TIMEOUT`.
- [x] **1.2** Crear `netlify/functions/_lib/http.js`
  - `json(statusCode, body)` con `Content-Type` y CORS.
  - `mapOllamaError(err)` → `{ statusCode, code, message }`:
    - 401/403 → `AUTH` ("API key inválida o sin permisos").
    - 402 o mensaje con "usage credits" → `NO_CREDITS` ("La cuenta de Ollama no tiene créditos...").
    - 429 → `RATE_LIMIT` ("Demasiadas solicitudes...").
    - timeout → 504 `TIMEOUT`.
    - resto → 502 `UPSTREAM`.
- [x] **1.3** Refactorizar `netlify/functions/ollama.js` para usar `callOllama` + `json` + `mapOllamaError`. Devolver códigos HTTP reales (401/402/429/504/502), no todo 500.
- [x] **1.4** Refactorizar `vite.config.js`
  - Usar `loadEnv` de Vite en lugar del parser manual de `.env`.
  - Importar y reutilizar la misma lógica del backend (sin duplicar).
  - Mantener el middleware `/api/ollama` para `npm run dev`.

### Frontend

- [x] **1.5** Actualizar `src/hooks/useEmailGenerator.js`
  - `AbortController` con timeout de 30 s; abortar petición anterior si se lanza otra.
  - Parseo robusto del error: soportar `error` string y `error.message`.
  - Mensajes claros por código/estado (`NO_CREDITS`, `AUTH`, `RATE_LIMIT`, `TIMEOUT`).
  - Exponer `cancel()` desde el hook.
- [x] **1.6** Añadir botón/acción de **Cancelar** mientras carga (`EmailComposer.jsx` y/o `EmailOutput.jsx`).
- [x] **1.7** Verificar que un fallo de regeneración no rompa la UI (el resultado anterior se mantiene; el borrado del correo previo se hará en Paso 3/UX si aplica).

### Verificación Paso 1

- [x] **1.8** `npm run build` sin errores.
- [x] **1.9** Simular key inválida → mensaje "API key inválida", no JSON.
- [x] **1.10** Con la cuenta sin créditos → mensaje "sin créditos" con enlace a planes, no JSON.
- [x] **1.11** Simular timeout/latencia → mensaje de timeout y botón de cancelar funcional.

---

## Paso 2 — Seguridad y validación en servidor

### Prompt y validación

- [x] **2.1** Crear `netlify/functions/_lib/prompt.js`
  - `TONES` del servidor (id → label/desc) y `SYSTEM_PROMPT`.
  - `buildMessages({ thoughts, toneId, replyContext })`.
  - Validar que `toneId` esté en la lista blanca.
- [x] **2.2** Quitar `SYSTEM_PROMPT` y `buildUserPrompt` de `src/constants.js` (dejar solo `TONES` para la UI). Confirmar que el prompt no aparece en el bundle de `dist/`.
- [x] **2.3** Crear `netlify/functions/_lib/validate.js`
  - `thoughts`: string, requerido, 1–5.000 caracteres tras `stripHtml`.
  - `replyContext`: string opcional, ≤ 10.000.
  - `toneId`: requerido y en lista blanca.
  - Body > 64 KB → 413.
  - Rechazar JSON inválido con 400.

### Rate limit y handler

- [x] **2.4** Crear `netlify/functions/_lib/rateLimit.js`
  - Ventana de 60 s, 10 req/min por IP, limpieza periódica del Map.
  - Documentar que es best-effort por instancia.
- [x] **2.5** Crear `netlify/functions/_lib/handler.js`
  - Orquesta: método → tamaño → parseo → validación → rate limit → modelo (solo env) → `callOllama` → respuesta `{ content }`.
  - No confiar en `model` ni `messages` del cliente.
- [x] **2.6** `netlify/functions/ollama.js` pasa a ser un wrapper fino del handler.
- [x] **2.7** `vite.config.js` usa el mismo handler; IP desde `req.socket.remoteAddress`.

### Frontend y configuración

- [x] **2.8** `src/hooks/useEmailGenerator.js` envía `{ thoughts, toneId, replyContext }` y lee `data.content`. Eliminar `VITE_OLLAMA_MODEL`.
- [x] **2.9** `.env.example`: quitar `VITE_OLLAMA_MODEL`; añadir `OLLAMA_TIMEOUT_MS` y `RATE_LIMIT_PER_MIN` opcionales; documentar modo local sin key.
- [x] **2.10** `README.md`: actualizar contrato de API, variables y nota sobre créditos/tiempos de Netlify.
- [x] **2.11** Permitir `OLLAMA_API_KEY` vacía cuando `OLLAMA_HOST` sea localhost/127.0.0.1.

### Verificación Paso 2

- [x] **2.12** `npm run build` sin errores.
- [x] **2.13** Curl: sin `toneId` → 400; `thoughts` demasiado largo → 400/413; body gigante → 413.
- [x] **2.14** Curl: enviar `model` arbitrario → se ignora y usa `OLLAMA_MODEL`.
- [x] **2.15** Curl: superar 10 req/min → 429.
- [x] **2.16** Flujo completo en `npm run dev` → correo generado.
  - *Verificado el 26/12/2026 usando Groq (proveedor gratuito)*: `POST /api/ollama` real → HTTP 200 con HTML de 720 caracteres. La ruta con Ollama Cloud sigue devolviendo `NO_CREDITS` hasta recargar créditos.
- [x] **2.17** Confirmar que el system prompt no está en el bundle del cliente.

---

## Paso 3 — Proveedor gratuito Groq (26/12/2026)

### Implementación

- [x] **3.1** Crear `netlify/functions/_lib/groqClient.js`
  - `callGroq({ model, messages, timeoutMs })` contra `${GROQ_BASE_URL}/chat/completions` (por defecto `https://api.groq.com/openai/v1`).
  - Cabecera `Authorization: Bearer GROQ_API_KEY`, body `{ model, messages, stream: false }`.
  - Parseo de `choices[0].message.content`.
  - `AbortController` + timeout; errores tipados: `AUTH` (401/403), `RATE_LIMIT` (429), `MODEL_NOT_FOUND`, `PAYLOAD_TOO_LARGE` (413), `TIMEOUT` (504), `NETWORK`, `CONFIG`.
- [x] **3.2** Crear `netlify/functions/_lib/provider.js`
  - `getProvider()`: `LLM_PROVIDER=groq` → `GROQ_MODEL` (por defecto `openai/gpt-oss-120b`); `LLM_PROVIDER=ollama` → `OLLAMA_MODEL`.
  - Auto-selección: sin `LLM_PROVIDER`, Groq si hay `GROQ_API_KEY`; si no, Ollama.
  - `mapError(err)`: mapea `GroqError`, `OllamaError` y errores de configuración.
- [x] **3.3** `handler.js` usa `provider.generate()` y `mapError()`; deja de depender de `callOllama` directamente. Acepta `LLM_TIMEOUT_MS` (con fallback a `OLLAMA_TIMEOUT_MS`).
- [x] **3.4** `src/hooks/useEmailGenerator.js`
  - Timeout de cliente subido a 60 s (útil para Ollama local; Groq responde en segundos).
  - `friendlyError` prioriza el mensaje específico del servidor (Groq u Ollama) y usa los mensajes genéricos solo como fallback.
- [x] **3.5** Actualizar `.env.example` con Groq como proveedor recomendado, Ollama local/cloud como alternativas y `LLM_TIMEOUT_MS`.
- [x] **3.6** Actualizar `README.md` con las tres configuraciones (Groq gratis, Ollama local, Ollama Cloud), estructura de `_lib` y nota de seguridad.

### Verificación Paso 3

- [x] **3.7** `npm run build` sin errores; prompt ausente del bundle del cliente.
- [x] **3.8** Pruebas con mocks del handler (16/16 OK): petición Groq válida (URL, Bearer, modelo, mensajes del servidor), 401, 429, modelo no disponible, timeout, falta de key, auto-selección Groq/Ollama, proveedor inválido, validación y rate limit.
- [x] **3.9** Prueba real con `npm run dev` y la key de Groq: `POST /api/ollama` → HTTP 200, HTML válido y sin code fences.
- [x] **3.10** `GET /openai/v1/models` con la key → HTTP 200; `openai/gpt-oss-120b` y `openai/gpt-oss-20b` disponibles.

---

## Resultados de verificación (21/11/2026)

- `npm run build` → OK (104 módulos, sin errores).
- System prompt ausente del bundle del cliente (`dist/assets/*.js`).
- **13/13 pruebas del handler con mocks**:
  - respuesta 200 con `content`;
  - usa `OLLAMA_MODEL` del servidor e ignora `model`/`messages` del cliente;
  - `402 → NO_CREDITS`, `401 → AUTH`, timeout `504 → TIMEOUT`;
  - tono inválido → 400 `INVALID_TONE`;
  - borrador > 5.000 → 400 `THOUGHTS_TOO_LONG`;
  - body > 64 KB → 413 `PAYLOAD_TOO_LARGE`;
  - JSON inválido → 400 `INVALID_JSON`;
  - rate limit: petición 11 → 429 `RATE_LIMIT` con `Retry-After`;
  - método no POST → 405; `OPTIONS` → 204.
- **E2E con `npm run dev`**:
  - `toneId` inválido → `HTTP 400 {"error":{"code":"INVALID_TONE",...}}`.
  - petición real → `HTTP 402 {"error":{"code":"NO_CREDITS","message":"...créditos...ollama.com/plans"}}`.
- Pendiente: repetir el flujo completo cuando la cuenta tenga créditos (item 2.16).

## Resultados de verificación (26/12/2026 — Groq)

- Ollama Cloud sigue sin créditos (`usage credits`); Groq responde correctamente con la key del `.env`.
- `GET /openai/v1/models` → 200; modelos disponibles incluyen `openai/gpt-oss-120b` y `openai/gpt-oss-20b`.
- `npm run build` → OK (104 módulos).
- **16/16 pruebas del handler con mocks** (Groq + Ollama + validación/rate limit).
- **E2E con `npm run dev`**: `POST /api/ollama` → HTTP 200, `content` de 720 caracteres, HTML válido, sin code fences.
- Consumo de la prueba: 1 petición de chat directa + 1 generación real (de 100/día del plan gratuito).

---

## Definition of Done

- [x] Sin errores de build.
- [x] Errores de Ollama/Groq siempre legibles en español (nunca JSON crudo).
- [x] Timeout real y cancelable.
- [x] Cliente no puede elegir modelo ni inyectar mensajes/prompt.
- [x] Límites de entrada y rate limit activos.
- [x] Configuración centralizada y documentada.

## Notas / riesgos

- Netlify corta funciones síncronas antes de 60 s; el timeout de 25 s evita respuestas colgadas. Si se necesita más, evaluar streaming o Background Functions.
- El rate limit en memoria no se comparte entre instancias serverless; para algo estricto habría que usar Netlify Blobs/Upstash.
- `gpt-oss:120b` es un modelo "thinking": añade latencia y costo. Evaluar `gpt-oss:20b` o desactivar thinking si la calidad alcanza.
- **Groq gratis**: 10 peticiones/minuto, 100 al día, 200k tokens/día (por organización y modelo). El rate limit propio de la app es 10/min por IP.
- **Observación de la prueba real**: `gpt-oss-120b` inventó un nombre ("María") y fechas (3 y 4 de enero) que no estaban en el borrador. Mejora recomendada: añadir al prompt una regla de no inventar nombres/fechas/datos y usar marcadores tipo `[nombre]` cuando falten.
- El cambio pendiente en `package-lock.json` debe revisarse antes de commitear.
