[![Netlify Status](https://api.netlify.com/api/v1/badges/f1eced7e-b053-4935-ae0c-8b898f8f58d2/deploy-status)](https://app.netlify.com/projects/lettecraft/deploys)
# ✉ Lettercraft

> Transforma tus ideas en correos impecables con IA.

Lettercraft es una aplicación React que usa IA (Groq, con plan gratuito, u Ollama) para convertir borradores en correos profesionales con el tono que elijas.

---

## 🚀 Instalación y uso

### 1. Clona o descarga el proyecto

```bash
cd lettercraft
```

### 2. Instala las dependencias

```bash
npm install
```

### 3. Configura el proveedor de IA

Copia el archivo de ejemplo y edita `.env`:

```bash
cp .env.example .env
```

#### Opción recomendada: Groq (gratis)

Crea una API key gratuita en https://console.groq.com/keys y añádela:

```env
LLM_PROVIDER=groq
GROQ_API_KEY=tu_api_key_groq
GROQ_MODEL=openai/gpt-oss-120b
```

El plan gratuito de Groq permite **10 peticiones/minuto, 100 al día y 200.000 tokens/día**. La app ya limita a 10 peticiones/minuto por IP.

#### Alternativa: Ollama local (gratis e ilimitado)

No necesita API key:

```env
LLM_PROVIDER=ollama
OLLAMA_HOST=http://localhost:11434
OLLAMA_MODEL=qwen3.5:2b
```

#### Alternativa: Ollama Cloud (de pago)

Ollama Cloud ya no tiene plan gratuito: requiere créditos o suscripción en https://ollama.com/plans.

```env
LLM_PROVIDER=ollama
OLLAMA_API_KEY=tu_api_key_ollama
OLLAMA_MODEL=gpt-oss:120b
```

#### Opciones generales

```env
LLM_TIMEOUT_MS=25000
RATE_LIMIT_PER_MIN=10
```

- Si `LLM_PROVIDER` no se define, se usa Groq cuando existe `GROQ_API_KEY` y Ollama en caso contrario.
- Para Ollama local con modelos en CPU puede hacer falta subir `LLM_TIMEOUT_MS` (máximo 55.000 ms); el cliente espera hasta 60 s.

### 4. Inicia el servidor de desarrollo

```bash
npm run dev
```

También puedes usar Netlify Dev para probar la función serverless real:

```bash
npm run dev:netlify
```

La app estará disponible en **http://localhost:5173** con `npm run dev`, o en **http://localhost:8888** con Netlify Dev.

---

## 📁 Estructura del proyecto

```
lettercraft/
├── public/
│   └── favicon.svg
├── src/
│   ├── components/
│   │   ├── EmailComposer.jsx       # Componente principal
│   │   ├── EmailComposer.module.css
│   │   ├── EmailOutput.jsx         # Panel de resultado
│   │   ├── EmailOutput.module.css
│   │   ├── Header.jsx
│   │   ├── Header.module.css
│   │   ├── icons.jsx               # Iconos SVG accesibles
│   │   ├── RichTextEditor.jsx      # Editor enriquecido y popover de enlace
│   │   ├── RichTextEditor.module.css
│   │   ├── ToneSelector.jsx        # Selector de tonos
│   │   └── ToneSelector.module.css
│   ├── hooks/
│   │   └── useEmailGenerator.js    # Lógica de llamada a la API
│   ├── constants.js                # Tonos y helpers de UI
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
├── netlify/
│   └── functions/
│       ├── ollama.js               # Entry point de la Netlify Function
│       └── _lib/                   # Lógica compartida dev/producción
│           ├── handler.js
│           ├── provider.js         # Selección Groq / Ollama
│           ├── groqClient.js       # Cliente Groq (OpenAI-compatible)
│           ├── ollamaClient.js
│           ├── prompt.js
│           ├── rateLimit.js
│           ├── validate.js
│           └── http.js
├── index.html
├── vite.config.js
├── package.json
├── PLAN.md                         # Plan de mejoras y checklist
├── .env.example
└── .gitignore
```

---

## 🔌 Contrato de la API

`POST /api/ollama` (la ruta se mantiene por compatibilidad; el proveedor se elige en el servidor)

```json
{
  "thoughts": "<p>Ideas del correo</p>",
  "toneId": "formal",
  "replyContext": "Correo original (opcional)"
}
```

Respuesta correcta:

```json
{ "content": "<p>Correo generado...</p>" }
```

Respuesta de error:

```json
{ "error": { "code": "NO_CREDITS", "message": "..." } }
```

El modelo y el prompt viven únicamente en el servidor: el cliente no puede elegirlos ni inyectar mensajes.

---

## 🛠 Scripts disponibles

| Comando         | Descripción                        |
|-----------------|------------------------------------|
| `npm run dev`   | Vite + middleware local de `/api/ollama` |
| `npm run dev:netlify` | Vite + Netlify Functions (requiere Netlify CLI) |
| `npm run build` | Build de producción en `/dist`     |
| `npm run preview` | Preview del build de producción  |

---

## ⚠️ Nota de seguridad

Las API keys (Groq u Ollama) se usan solo en el backend (Netlify Function o middleware de Vite) y no se exponen en el navegador. El endpoint valida la entrada, limita el tamaño de las peticiones y aplica un rate limit básico por IP.

---

## ✨ Funcionalidades

- **6 tonos disponibles**: Formal, Conciso, Cálido, Persuasivo, Diplomático, Asertivo
- **Contexto de respuesta** (opcional): pega el correo original para generar una respuesta adecuada
- **Editor enriquecido**: negrita, cursiva, listas, enlaces seguros mediante popover inline y deshacer/rehacer
- **Borrador local**: guarda ideas, tono y contexto de respuesta en `localStorage` (`lettercraft:draft:v1`); el correo generado no se guarda y el botón **Limpiar** restablece todo
- **Estados completos**: carga, cancelar, error con reintento, regeneración con aviso y correo anterior conservado ante fallos
- **Límites visibles**: contadores de 5.000 caracteres para el borrador y 10.000 para el contexto de respuesta, con bloqueo y aviso al superarlos
- **Copiar al portapapeles** con formato o texto plano, confirmación visual, aviso de error y HTML saneado con DOMPurify
- **Aviso de revisión IA** junto al resultado: la IA puede inventar nombres, fechas o datos
- **Tipografía editorial**: Fraunces (marca y títulos), Plus Jakarta Sans (interfaz y correo) y JetBrains Mono (pasos y contadores)
- **Accesibilidad**: contraste AA, foco visible, navegación por teclado, etiquetas ARIA, regiones en vivo y respeto por `prefers-reduced-motion`
- **Diseño responsivo real**: sin desbordamiento horizontal desde 320 px, tonos en 2 columnas en móvil y cabecera alineada con las tarjetas
