<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import ChatMessages from './components/ChatMessages.vue'
import ConversationList from './components/ConversationList.vue'
import SelectorTema from './components/SelectorTema.vue'
import {
  addConversation,
  conversations,
  findConversation,
  removeConversation,
  updateConversation,
} from './composables/useConversations'
import { enviarMensaje, generarTitulo, obtenerModelos } from './services/chat'

const models = ref([])
const modelsLoading = ref(true)
const modelsError = ref('')
const selectedModel = ref('')

const activeId = ref(null)
const draft = ref('')
const search = ref('')
const sending = ref(false)
const notification = ref(null)

let controller = null
let notificationTimer = null

const activeConversation = computed(() =>
  activeId.value ? findConversation(activeId.value) : null,
)

const activeMessages = computed(() => activeConversation.value?.mensajes ?? [])

// Más recientes primero y filtradas por la búsqueda
const filteredConversations = computed(() => {
  const term = search.value.trim().toLowerCase()

  return [...conversations.value]
    .sort((a, b) => b.actualizado - a.actualizado)
    .filter((conversation) => {
      if (!term) return true
      return [conversation.titulo, conversation.modelo].some((value) =>
        String(value ?? '').toLowerCase().includes(term),
      )
    })
})

const totalMensajes = computed(() =>
  conversations.value.reduce((total, conversation) => total + conversation.mensajes.length, 0),
)

const emptyMessage = computed(() =>
  conversations.value.length === 0
    ? 'Aún no hay conversaciones. Escribe tu primer mensaje.'
    : 'Ninguna conversación coincide con la búsqueda.',
)

const canSend = computed(
  () => !sending.value && Boolean(selectedModel.value) && Boolean(draft.value.trim()),
)

function notify(message, type = 'success') {
  notification.value = { message, type }
  clearTimeout(notificationTimer)
  notificationTimer = setTimeout(() => {
    notification.value = null
  }, 4000)
}

async function loadModels() {
  modelsLoading.value = true
  modelsError.value = ''

  try {
    models.value = await obtenerModelos()
    if (!selectedModel.value && models.value.length > 0) {
      const preferido = models.value.find((model) => model.nombre === 'qwen2.5-coder:1.5b')
      selectedModel.value = (preferido || models.value[0]).nombre
    }
    if (models.value.length === 0) {
      modelsError.value = 'Ollama no tiene modelos. Descarga uno con «ollama pull qwen2.5-coder:1.5b».'
    }
  } catch (error) {
    models.value = []
    modelsError.value = error?.message || 'No se pudo obtener la lista de modelos.'
  } finally {
    modelsLoading.value = false
  }
}

function handleNew() {
  activeId.value = null
  draft.value = ''
}

function handleOpen(conversation) {
  activeId.value = conversation.id
  // Si el modelo de esa conversación sigue instalado, lo elegimos
  if (models.value.some((model) => model.nombre === conversation.modelo)) {
    selectedModel.value = conversation.modelo
  }
}

function handleRemove(conversation) {
  const confirmed = window.confirm(
    `¿Eliminar «${conversation.titulo}»? Esta acción no se puede deshacer.`,
  )
  if (!confirmed) return

  removeConversation(conversation.id)
  if (activeId.value === conversation.id) {
    activeId.value = null
  }
  notify(`«${conversation.titulo}» se eliminó.`, 'danger')
}

function handleSuggest(idea) {
  draft.value = idea
}

function handleKeydown(event) {
  // Enter envía; Shift + Enter hace un salto de línea
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault()
    if (canSend.value) handleSend()
  }
}

async function handleSend() {
  const texto = draft.value.trim()
  if (!texto || !selectedModel.value || sending.value) return

  // Si no hay conversación abierta, creamos una nueva
  let conversation = activeConversation.value
  if (!conversation) {
    conversation = addConversation(selectedModel.value)
    activeId.value = conversation.id
    conversation = findConversation(conversation.id)
  }

  const esPrimerMensaje = conversation.mensajes.length === 0
  const historial = [...conversation.mensajes, { rol: 'usuario', texto }]

  conversation.mensajes.push({ rol: 'usuario', texto })
  conversation.mensajes.push({ rol: 'asistente', texto: '' })
  const respuesta = conversation.mensajes[conversation.mensajes.length - 1]
  updateConversation(conversation.id, { modelo: selectedModel.value })
  draft.value = ''

  // El título se pide aparte, sin esperar la respuesta
  if (esPrimerMensaje) {
    generarTitulo(selectedModel.value, texto).then((titulo) => {
      if (titulo) updateConversation(conversation.id, { titulo })
    })
  }

  sending.value = true
  controller = new AbortController()

  try {
    await enviarMensaje({
      modelo: selectedModel.value,
      mensajes: historial,
      senal: controller.signal,
      alRecibir: (parte) => {
        respuesta.texto += parte
      },
    })
    if (controller.signal.aborted && !respuesta.texto) {
      respuesta.texto = '(Respuesta detenida)'
    }
  } catch (error) {
    respuesta.texto = `⚠️ ${error?.message || 'No se pudo obtener la respuesta.'}`
    notify(error?.message || 'No se pudo obtener la respuesta.', 'danger')
  } finally {
    sending.value = false
    controller = null
    updateConversation(conversation.id, {})
  }
}

function handleStop() {
  if (controller) controller.abort()
}

onMounted(loadModels)

onBeforeUnmount(() => {
  clearTimeout(notificationTimer)
  if (controller) controller.abort()
})
</script>

<template>
  <div class="app-shell">
    <SelectorTema />

    <header class="app-header">
      <div class="app-heading">
        <p class="eyebrow">Asistente</p>
        <h1>Chat con IA local</h1>
        <p class="subtitle">
          Modelos de Ollama en este equipo, sin internet. Las conversaciones se guardan
          automáticamente en este navegador.
        </p>
      </div>

      <dl class="stats">
        <div>
          <dt>Conversaciones</dt>
          <dd>{{ conversations.length }}</dd>
        </div>
        <div>
          <dt>Mensajes</dt>
          <dd>{{ totalMensajes }}</dd>
        </div>
        <div>
          <dt>Modelos</dt>
          <dd>{{ models.length }}</dd>
        </div>
      </dl>
    </header>

    <p
      v-if="notification"
      class="notification"
      :class="`notification--${notification.type}`"
      role="status"
      aria-live="polite"
    >
      {{ notification.message }}
    </p>

    <main class="layout">
      <section class="card list-card" aria-labelledby="list-title">
        <div class="list-header">
          <h2 id="list-title">
            Conversaciones
            <span class="count">{{ filteredConversations.length }}</span>
          </h2>
          <button type="button" class="btn btn--sm" :disabled="sending" @click="handleNew">
            Nueva
          </button>
        </div>

        <div class="field">
          <label for="buscar">Buscar</label>
          <input id="buscar" v-model="search" type="search" placeholder="Título o modelo" />
        </div>

        <ConversationList
          :conversations="filteredConversations"
          :active-id="activeId"
          :disabled="sending"
          :empty-message="emptyMessage"
          @open="handleOpen"
          @remove="handleRemove"
        />
      </section>

      <section class="card chat-card" aria-labelledby="chat-title">
        <div class="chat-header">
          <h2 id="chat-title">{{ activeConversation?.titulo || 'Nueva conversación' }}</h2>

          <div class="field model-field">
            <label for="modelo">Modelo</label>
            <select id="modelo" v-model="selectedModel" :disabled="sending || modelsLoading">
              <option v-if="modelsLoading" value="">Cargando…</option>
              <option v-else-if="models.length === 0" value="">Sin modelos</option>
              <option v-for="model in models" :key="model.nombre" :value="model.nombre">
                {{ model.nombre }}{{ model.parametros ? ` · ${model.parametros}` : '' }}
              </option>
            </select>
          </div>
        </div>

        <div v-if="modelsError" class="notification notification--info" role="alert">
          {{ modelsError }}
          <button type="button" class="btn btn--ghost btn--sm retry" @click="loadModels">
            Reintentar
          </button>
        </div>

        <ChatMessages :messages="activeMessages" :waiting="sending" @suggest="handleSuggest" />

        <form class="composer" @submit.prevent="handleSend">
          <div class="field">
            <label for="mensaje" class="sr-only">Mensaje</label>
            <textarea
              id="mensaje"
              v-model="draft"
              rows="3"
              placeholder="Escribe tu mensaje… (Enter para enviar, Shift + Enter para nueva línea)"
              :disabled="sending"
              @keydown="handleKeydown"
            ></textarea>
          </div>
          <div class="composer-actions">
            <p class="card-hint">Respuestas generadas en este equipo con Ollama. La IA puede equivocarse: verifica los datos.</p>
            <button v-if="sending" type="button" class="btn btn--ghost" @click="handleStop">
              Detener
            </button>
            <button v-else type="submit" class="btn" :disabled="!canSend">Enviar</button>
          </div>
        </form>
      </section>
    </main>
  </div>
</template>

<style scoped>
.app-shell {
  width: 100%;
  max-width: 1080px;
  margin: 0 auto;
  padding: 2rem 1.25rem 3rem;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.app-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1.5rem;
}

.app-heading {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  max-width: 560px;
}

.eyebrow {
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--accent);
}

.subtitle {
  font-size: 0.95rem;
}

.stats {
  display: flex;
  gap: 1.5rem;
  margin: 0;
  padding: 0.75rem 1.1rem;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--surface);
}

.stats div {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
}

.stats dt {
  font-size: 0.72rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.stats dd {
  margin: 0;
  font-size: 1.1rem;
  font-weight: 700;
  color: var(--text-h);
  font-variant-numeric: tabular-nums;
}

.notification {
  padding: 0.7rem 1rem;
  border-radius: 10px;
  border: 1px solid transparent;
  font-size: 0.9rem;
  font-weight: 600;
}

.notification--success {
  color: var(--success);
  background: var(--success-bg);
  border-color: var(--success);
}

.notification--danger {
  color: var(--danger);
  background: var(--danger-bg);
  border-color: var(--danger);
}

.notification--info {
  color: var(--warning);
  background: var(--warning-bg);
  border-color: var(--warning);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.layout {
  display: grid;
  grid-template-columns: minmax(260px, 320px) minmax(0, 1fr);
  gap: 1.25rem;
  align-items: start;
}

.card {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  padding: 1.25rem;
  border: 1px solid var(--border);
  border-radius: 16px;
  background: var(--surface);
  box-shadow: var(--shadow);
}

.card-hint {
  font-size: 0.85rem;
}

.list-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.count {
  display: inline-block;
  margin-left: 0.35rem;
  padding: 0.05rem 0.5rem;
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--accent);
  background: var(--accent-bg);
}

.chat-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 0.75rem;
}

.chat-header h2 {
  flex: 1 1 200px;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.model-field {
  flex: 0 1 260px;
}

.retry {
  flex: 0 0 auto;
}

.composer {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  padding-top: 0.9rem;
  border-top: 1px solid var(--border);
}

.composer-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

/* El aviso ocupa el espacio libre y el botón queda siempre a la derecha */
.composer-actions .card-hint {
  flex: 1 1 0;
  min-width: 0;
}

@media (max-width: 900px) {
  .layout {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 560px) {
  .app-shell {
    padding: 1.25rem 0.85rem 2rem;
  }

  .stats {
    width: 100%;
    justify-content: space-between;
    gap: 0.75rem;
  }
}
</style>
