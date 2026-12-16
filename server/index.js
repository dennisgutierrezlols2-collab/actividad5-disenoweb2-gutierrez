import express from 'express'

const HOST = '0.0.0.0'
const PORT = Number(process.env.PORT) || 3001
const OLLAMA_URL = process.env.OLLAMA_URL || 'http://127.0.0.1:11434'
const OLLAMA_TIMEOUT_MS = 120_000
const MAX_MENSAJES = 10 // últimos mensajes que se envían al modelo (memoria)
const MAX_TEXTO = 4000 // caracteres máximos por mensaje

// Reglas que recibe el modelo en cada consulta
const INSTRUCCIONES = [
  'Eres un asistente útil. Responde siempre en español, de forma clara y breve.',
  'Responde solo lo que se pregunta.',
  'Si no sabes algo o no estás seguro, dilo: "No tengo información segura sobre eso".',
  'No inventes datos, nombres, fechas, cifras ni enlaces.',
  'No tienes acceso a internet ni a noticias recientes.',
].join(' ')

// Opciones de Ollama: temperatura baja = respuestas menos inventadas
const OPCIONES = { temperature: 0.2, top_p: 0.8, num_ctx: 4096, num_predict: 700 }

/**
 * Detecta preguntas como "¿qué modelo eres?" o "¿quién te creó?".
 * Un modelo no sabe con certeza quién es, así que eso lo responde el servidor.
 */
function preguntaIdentidad(texto) {
  const limpio = texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
  if (limpio.length > 80) return false

  return (
    /\b(que|cual) (modelo|ia|inteligencia artificial) (de ia |de lenguaje )?(eres|sos|usas|estas usando)\b/.test(limpio) ||
    /\bquien (eres|sos|te creo|te hizo|te desarrollo|te programo)\b/.test(limpio) ||
    /\b(eres|sos) (chatgpt|gpt|claude|gemini|copilot|qwen|llama|deepseek)\b/.test(limpio) ||
    /\bcomo te llamas\b/.test(limpio)
  )
}

const app = express()
app.disable('x-powered-by')
app.use(express.json({ limit: '256kb' }))

/**
 * Convierte bytes a un texto corto en GB (ej. "1.0 GB").
 */
function formatearTamano(bytes) {
  const numero = Number(bytes)
  if (!Number.isFinite(numero) || numero <= 0) return ''
  return `${(numero / 1_000_000_000).toFixed(1)} GB`
}

/**
 * Solo conserva los mensajes válidos: rol "usuario" o "asistente" y texto no vacío.
 */
function normalizarMensajes(mensajes) {
  if (!Array.isArray(mensajes)) return []

  return mensajes
    .filter((m) => m && typeof m === 'object')
    .map((m) => ({
      rol: m.rol === 'asistente' ? 'asistente' : 'usuario',
      texto: String(m.texto ?? '').trim().slice(0, MAX_TEXTO),
    }))
    .filter((m) => m.texto)
    .filter(
      (m) =>
        m.rol === 'usuario' ||
        (!m.texto.startsWith('⚠️') && m.texto !== '(Respuesta detenida)'),
    )
    .slice(-MAX_MENSAJES)
}

/**
 * Título local: las primeras palabras del mensaje.
 */
function tituloLocal(texto) {
  const limpio = String(texto ?? '').replace(/\s+/g, ' ').trim()
  if (!limpio) return 'Nueva conversación'
  return limpio.length > 40 ? `${limpio.slice(0, 40)}…` : limpio
}

/**
 * Lista de modelos instalados en Ollama.
 */
app.get('/api/modelos', async (_req, res) => {
  try {
    const response = await fetch(`${OLLAMA_URL}/api/tags`, {
      signal: AbortSignal.timeout(10_000),
    })
    if (!response.ok) {
      throw new Error(`Ollama respondió con estado ${response.status}.`)
    }

    const data = await response.json()
    const modelos = (Array.isArray(data?.models) ? data.models : []).map((m) => ({
      nombre: String(m.name),
      tamano: formatearTamano(m.size),
      parametros: String(m.details?.parameter_size ?? ''),
    }))

    res.json({ modelos })
  } catch (error) {
    console.warn('No se pudo obtener la lista de modelos:', error.message)
    res.status(503).json({
      modelos: [],
      error: 'No se pudo contactar con Ollama. Verifica que esté encendido (ollama list).',
    })
  }
})

/**
 * Chat: envía la conversación a Ollama y devuelve la respuesta por partes.
 * Cada línea de la respuesta es un JSON: {"texto":"..."} y al final {"fin":true}.
 */
app.post('/api/chat', async (req, res) => {
  const modelo = String(req.body?.modelo ?? '').trim().slice(0, 100)
  const mensajes = normalizarMensajes(req.body?.mensajes)

  if (!modelo) {
    res.status(400).json({ error: 'Debes elegir un modelo.' })
    return
  }
  if (mensajes.length === 0 || mensajes[mensajes.length - 1].rol !== 'usuario') {
    res.status(400).json({ error: 'La conversación debe terminar con un mensaje del usuario.' })
    return
  }

  if (preguntaIdentidad(mensajes[mensajes.length - 1].texto)) {
    const texto = `Soy ${modelo}, un modelo de IA que se ejecuta en este equipo con Ollama, sin usar internet.`
    res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8')
    res.end(`${JSON.stringify({ texto })}\n${JSON.stringify({ fin: true })}\n`)
    return
  }

  // Si el navegador cancela (botón "Detener"), también cancelamos la petición a Ollama
  const cancelar = new AbortController()
  res.on('close', () => {
    if (!res.writableFinished) cancelar.abort()
  })

  let response
  try {
    response = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: modelo,
        stream: true,
        options: OPCIONES,
        messages: [
          {
            role: 'system',
            content: `${INSTRUCCIONES} Tu nombre es ${modelo}.`,
          },
          ...mensajes.map((m) => ({
            role: m.rol === 'asistente' ? 'assistant' : 'user',
            content: m.texto,
          })),
        ],
      }),
      signal: AbortSignal.any([cancelar.signal, AbortSignal.timeout(OLLAMA_TIMEOUT_MS)]),
    })
  } catch (error) {
    console.warn('No se pudo contactar con Ollama:', error.message)
    res.status(503).json({
      error: 'No se pudo contactar con Ollama. Verifica que esté encendido.',
    })
    return
  }

  if (!response.ok) {
    res.status(502).json({ error: `Ollama respondió con estado ${response.status}.` })
    return
  }

  // Reenviamos la respuesta al navegador a medida que llega
  res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8')
  res.setHeader('Cache-Control', 'no-cache')

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let pendiente = ''

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      pendiente += decoder.decode(value, { stream: true })
      const lineas = pendiente.split('\n')
      pendiente = lineas.pop() // la última línea puede estar incompleta

      for (const linea of lineas) {
        if (!linea.trim()) continue
        try {
          const parte = JSON.parse(linea)
          const texto = parte?.message?.content
          if (texto) res.write(`${JSON.stringify({ texto })}\n`)
        } catch {
          // línea inválida: se ignora
        }
      }
    }
    res.end(`${JSON.stringify({ fin: true })}\n`)
  } catch (error) {
    if (cancelar.signal.aborted) return // el usuario detuvo la respuesta
    console.warn('La respuesta de Ollama se interrumpió:', error.message)
    res.end(`${JSON.stringify({ error: 'La respuesta se interrumpió.' })}\n`)
  }
})

/**
 * Título de la conversación: las primeras palabras del mensaje del usuario.
 */
app.post('/api/titulo', (req, res) => {
  res.json({ titulo: tituloLocal(req.body?.texto) })
})

app.use((error, _req, res, _next) => {
  if (error?.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'El cuerpo de la solicitud no es JSON válido.' })
    return
  }

  console.error('Error no controlado:', error)
  res.status(500).json({ error: 'Error interno del servidor.' })
})

app.listen(PORT, HOST, () => {
  console.log(`API del chat: http://${HOST}:${PORT}/api/chat`)
  console.log(`Ollama configurado en ${OLLAMA_URL}`)
})
