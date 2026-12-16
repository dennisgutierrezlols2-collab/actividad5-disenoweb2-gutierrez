const dateFormatter = new Intl.DateTimeFormat('es-BO', {
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
})

/**
 * Fecha corta para la lista de conversaciones: "15/12, 22:40".
 */
function formatDate(value) {
  const fecha = new Date(value)
  if (Number.isNaN(fecha.getTime())) return ''
  return dateFormatter.format(fecha)
}

/**
 * Separa un texto en bloques de texto normal y bloques de código (```).
 * Así se muestran sin usar v-html (más seguro) y sin librerías extra.
 * Devuelve: [{ tipo: 'texto' | 'codigo', contenido, lenguaje }]
 */
function splitBlocks(texto) {
  const bloques = []
  const partes = String(texto ?? '').split('```')

  partes.forEach((parte, indice) => {
    // Las partes impares están dentro de ``` ... ```
    if (indice % 2 === 1) {
      const saltoDeLinea = parte.indexOf('\n')
      const lenguaje = saltoDeLinea > -1 ? parte.slice(0, saltoDeLinea).trim() : ''
      const contenido = saltoDeLinea > -1 ? parte.slice(saltoDeLinea + 1) : parte
      bloques.push({ tipo: 'codigo', contenido: contenido.replace(/\n$/, ''), lenguaje })
    } else if (parte.trim()) {
      bloques.push({ tipo: 'texto', contenido: parte.trim(), lenguaje: '' })
    }
  })

  return bloques
}

export { formatDate, splitBlocks }
