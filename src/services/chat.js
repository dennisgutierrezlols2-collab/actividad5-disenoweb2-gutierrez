/**
 * Llamadas al backend local (npm run server). El navegador nunca habla
 * directamente con Ollama: todo pasa por /api.
 */

const AVISO_BACKEND =
  'No se pudo contactar con el backend local. Inicia el servidor con «npm run server».'

/**
 * Mensaje para una respuesta con error. Si no trae explicación (502 del proxy),
 * significa que el backend está apagado.
 */
function mensajeDeError(response, data) {
  if (data?.error) return data.error
  if (response.status >= 500) return AVISO_BACKEND
  return `El backend respondió con estado ${response.status}.`
}

async function leerJSON(response) {
  try {
    return await response.json()
  } catch {
    return null
  }
}

async function obtenerModelos() {
  let response

  try {
    response = await fetch('/api/modelos')
  } catch {
    throw new Error(AVISO_BACKEND)
  }

  const data = await leerJSON(response)
  if (!response.ok) {
    throw new Error(mensajeDeError(response, data))
  }

  return Array.isArray(data?.modelos) ? data.modelos : []
}

/**
 * Envía la conversación y va entregando el texto a medida que llega.
 * - alRecibir(texto): se llama con cada parte nueva de la respuesta.
 * - senal: permite detener la respuesta (AbortController).
 */
async function enviarMensaje({ modelo, mensajes, alRecibir, senal }) {
  let response

  try {
    response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        modelo,
        mensajes: mensajes.map(({ rol, texto }) => ({ rol, texto })),
      }),
      signal: senal,
    })
  } catch (error) {
    if (error?.name === 'AbortError') return
    throw new Error(AVISO_BACKEND)
  }

  if (!response.ok) {
    const data = await leerJSON(response)
    throw new Error(mensajeDeError(response, data))
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let pendiente = ''

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      pendiente += decoder.decode(value, { stream: true })
      const lineas = pendiente.split('\n')
      pendiente = lineas.pop() // la última puede estar incompleta

      for (const linea of lineas) {
        if (!linea.trim()) continue
        let parte
        try {
          parte = JSON.parse(linea)
        } catch {
          continue
        }
        if (parte.error) throw new Error(parte.error)
        if (parte.texto) alRecibir(parte.texto)
      }
    }
  } catch (error) {
    if (error?.name === 'AbortError') return
    throw error
  }
}

async function generarTitulo(modelo, texto) {
  try {
    const response = await fetch('/api/titulo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ modelo, texto }),
    })
    const data = await leerJSON(response)
    return data?.titulo || ''
  } catch {
    return ''
  }
}

export { enviarMensaje, generarTitulo, obtenerModelos }
