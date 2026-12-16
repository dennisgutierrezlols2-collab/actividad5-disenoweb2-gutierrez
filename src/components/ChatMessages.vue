<script setup>
import { nextTick, ref, watch } from 'vue'
import { splitBlocks } from '../utils/format'

const props = defineProps({
  messages: {
    type: Array,
    required: true,
  },
  waiting: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['suggest'])

const container = ref(null)
const copiedKey = ref('')

const suggestions = [
  'Explica qué es Vue.js con un ejemplo sencillo',
  'Escribe una consulta SQL que liste los productos con stock bajo',
  '¿Qué diferencia hay entre una librería y un framework?',
]

// Baja hasta el último mensaje cuando llega texto nuevo
watch(
  () => props.messages.map((m) => m.texto.length).join(','),
  async () => {
    await nextTick()
    if (container.value) container.value.scrollTop = container.value.scrollHeight
  },
)

/**
 * Copia un bloque de código. navigator.clipboard solo funciona en localhost
 * o con HTTPS; al entrar por IP se usa el método alternativo.
 */
async function copyCode(texto, key) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(texto)
    } else {
      const temporal = document.createElement('textarea')
      temporal.value = texto
      temporal.style.position = 'fixed'
      temporal.style.opacity = '0'
      document.body.appendChild(temporal)
      temporal.select()
      document.execCommand('copy')
      document.body.removeChild(temporal)
    }
    copiedKey.value = key
    setTimeout(() => {
      if (copiedKey.value === key) copiedKey.value = ''
    }, 2000)
  } catch (error) {
    console.warn('No se pudo copiar el código.', error)
  }
}
</script>

<template>
  <div ref="container" class="messages" aria-live="polite">
    <div v-if="messages.length === 0" class="welcome">
      <p class="welcome-title">¿En qué te ayudo hoy?</p>
      <p class="card-hint">Elige un modelo, escribe tu consulta o empieza con una idea:</p>
      <div class="ideas">
        <button
          v-for="idea in suggestions"
          :key="idea"
          type="button"
          class="btn btn--ghost btn--sm"
          @click="emit('suggest', idea)"
        >
          {{ idea }}
        </button>
      </div>
    </div>

    <div
      v-for="(message, index) in messages"
      :key="index"
      class="message"
      :class="message.rol === 'usuario' ? 'message--user' : 'message--ai'"
    >
      <span class="author">{{ message.rol === 'usuario' ? 'Tú' : 'IA' }}</span>

      <div class="bubble">
        <p v-if="!message.texto && waiting && index === messages.length - 1" class="typing">
          Escribiendo…
        </p>
        <template v-for="(block, b) in splitBlocks(message.texto)" :key="b">
          <p v-if="block.tipo === 'texto'" class="text">{{ block.contenido }}</p>
          <div v-else class="code">
            <div class="code-head">
              <span>{{ block.lenguaje || 'código' }}</span>
              <button
                type="button"
                class="btn btn--ghost btn--sm"
                @click="copyCode(block.contenido, `${index}-${b}`)"
              >
                {{ copiedKey === `${index}-${b}` ? '¡Copiado!' : 'Copiar' }}
              </button>
            </div>
            <pre><code>{{ block.contenido }}</code></pre>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.messages {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  min-height: 320px;
  max-height: 58vh;
  overflow-y: auto;
  padding: 0.25rem 0.25rem 0.5rem;
}

.welcome {
  margin: auto 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  text-align: center;
}

.welcome-title {
  font-size: 1.15rem;
  font-weight: 650;
  color: var(--text-h);
}

.ideas {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.5rem;
  margin-top: 0.35rem;
}

.message {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  max-width: 85%;
}

.message--user {
  align-self: flex-end;
  align-items: flex-end;
}

.message--ai {
  align-self: flex-start;
}

.author {
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--text);
}

.bubble {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  padding: 0.65rem 0.9rem;
  border-radius: 14px;
  font-size: 0.93rem;
}

.message--user .bubble {
  background: var(--accent);
  color: var(--accent-contrast);
  border-bottom-right-radius: 4px;
}

.message--ai .bubble {
  background: var(--surface-alt);
  color: var(--text-h);
  border: 1px solid var(--border);
  border-bottom-left-radius: 4px;
}

.text {
  white-space: pre-wrap;
  word-break: break-word;
}

.typing {
  color: var(--text);
  font-style: italic;
}

.code {
  border: 1px solid var(--border);
  border-radius: 10px;
  overflow: hidden;
  background: var(--surface);
}

.code-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.25rem 0.35rem 0.25rem 0.7rem;
  font-size: 0.72rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text);
  background: var(--surface-alt);
  border-bottom: 1px solid var(--border);
}

pre {
  margin: 0;
  padding: 0.7rem;
  overflow-x: auto;
  font-size: 0.82rem;
  line-height: 1.45;
}

code {
  font-family: ui-monospace, 'Cascadia Code', 'Fira Code', monospace;
  color: var(--text-h);
}
</style>
