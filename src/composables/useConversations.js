import { ref, watch } from 'vue'

const STORAGE_KEY = 'chat-ia-local:conversaciones'

function createId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `chat-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`
}

function normalizeMessage(entry = {}) {
  return {
    rol: entry.rol === 'asistente' ? 'asistente' : 'usuario',
    texto: String(entry.texto ?? ''),
  }
}

function normalizeConversation(entry = {}) {
  const actualizado = Number(entry.actualizado)

  return {
    id: typeof entry.id === 'string' && entry.id ? entry.id : createId(),
    titulo: String(entry.titulo ?? '').trim() || 'Nueva conversación',
    modelo: String(entry.modelo ?? '').trim(),
    mensajes: Array.isArray(entry.mensajes) ? entry.mensajes.map(normalizeMessage) : [],
    actualizado: Number.isFinite(actualizado) ? actualizado : Date.now(),
  }
}

function loadConversations() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []

    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []

    return parsed.filter((entry) => entry && typeof entry === 'object').map(normalizeConversation)
  } catch (error) {
    console.warn('No se pudieron leer las conversaciones guardadas.', error)
    return []
  }
}

function saveConversations(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
  } catch (error) {
    console.warn('No se pudieron guardar las conversaciones en localStorage.', error)
  }
}

const conversations = ref(loadConversations())

watch(
  conversations,
  (value) => {
    saveConversations(value)
  },
  { deep: true },
)

function addConversation(modelo) {
  const conversation = normalizeConversation({ id: createId(), modelo, mensajes: [] })
  conversations.value = [conversation, ...conversations.value]
  return conversation
}

function findConversation(id) {
  return conversations.value.find((conversation) => conversation.id === id) ?? null
}

function updateConversation(id, changes) {
  const current = findConversation(id)
  if (!current) return null

  Object.assign(current, changes, { actualizado: Date.now() })
  return current
}

function removeConversation(id) {
  const exists = conversations.value.some((conversation) => conversation.id === id)
  if (!exists) return false

  conversations.value = conversations.value.filter((conversation) => conversation.id !== id)
  return true
}

export { addConversation, conversations, findConversation, removeConversation, updateConversation }
