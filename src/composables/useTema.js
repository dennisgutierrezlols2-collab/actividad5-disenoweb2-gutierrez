import { ref, watch } from 'vue'

const COLORES = [
  { id: 'morado', nombre: 'Morado', muestra: '#7c3aed' },
  { id: 'azul', nombre: 'Azul', muestra: '#2563eb' },
  { id: 'verde', nombre: 'Verde', muestra: '#15803d' },
  { id: 'naranja', nombre: 'Naranja', muestra: '#c2410c' },
  { id: 'rosa', nombre: 'Rosa', muestra: '#be185d' },
]

// Lee un valor guardado; si el navegador no lo permite, devuelve vacío
function leer(clave) {
  try {
    return localStorage.getItem(clave) || ''
  } catch {
    return ''
  }
}

function guardar(clave, valor) {
  try {
    localStorage.setItem(clave, valor)
  } catch (error) {
    console.warn('No se pudo guardar el tema.', error)
  }
}

// Modo inicial: el guardado o, la primera vez, el del sistema
function modoInicial() {
  const guardado = leer('chat-ia-local:modo')
  if (guardado === 'claro' || guardado === 'oscuro') return guardado
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'oscuro' : 'claro'
}

function colorInicial() {
  const guardado = leer('chat-ia-local:color')
  return COLORES.some((c) => c.id === guardado) ? guardado : 'morado'
}

const modo = ref(modoInicial())
const color = ref(colorInicial())

// Cada cambio se escribe en <html data-modo data-color>; temas.css hace el resto
watch(
  [modo, color],
  () => {
    document.documentElement.dataset.modo = modo.value
    document.documentElement.dataset.color = color.value
    guardar('chat-ia-local:modo', modo.value)
    guardar('chat-ia-local:color', color.value)
  },
  { immediate: true },
)

function cambiarModo() {
  modo.value = modo.value === 'oscuro' ? 'claro' : 'oscuro'
}

export { COLORES, cambiarModo, color, modo }
