<script setup>
import { formatDate } from '../utils/format'

defineProps({
  conversations: {
    type: Array,
    required: true,
  },
  activeId: {
    type: String,
    default: null,
  },
  disabled: {
    type: Boolean,
    default: false,
  },
  emptyMessage: {
    type: String,
    default: 'No hay conversaciones que mostrar.',
  },
})

const emit = defineEmits(['open', 'remove'])

function messageCount(conversation) {
  const total = conversation.mensajes.length
  return total === 1 ? '1 mensaje' : `${total} mensajes`
}
</script>

<template>
  <div v-if="conversations.length === 0" class="empty">
    <p>{{ emptyMessage }}</p>
  </div>

  <ul v-else class="list">
    <li
      v-for="conversation in conversations"
      :key="conversation.id"
      class="item"
      :class="{ 'item--active': conversation.id === activeId }"
    >
      <button
        type="button"
        class="item-open"
        :disabled="disabled"
        :aria-current="conversation.id === activeId ? 'true' : undefined"
        @click="emit('open', conversation)"
      >
        <span class="titulo">{{ conversation.titulo }}</span>
        <span class="detalle">
          {{ formatDate(conversation.actualizado) }} · {{ messageCount(conversation) }}
        </span>
        <span v-if="conversation.modelo" class="badge">{{ conversation.modelo }}</span>
      </button>
      <button
        type="button"
        class="btn btn--danger btn--sm"
        :disabled="disabled"
        :aria-label="`Eliminar «${conversation.titulo}»`"
        @click="emit('remove', conversation)"
      >
        Eliminar
      </button>
    </li>
  </ul>
</template>

<style scoped>
.empty {
  padding: 2rem 1rem;
  text-align: center;
  color: var(--text);
  border: 1px dashed var(--border);
  border-radius: 12px;
  background: var(--surface-alt);
  font-size: 0.9rem;
}

.list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  max-height: 60vh;
  overflow-y: auto;
}

.item {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.35rem;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--surface);
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease;
}

.item:hover {
  background: var(--accent-bg);
}

.item--active {
  border-color: var(--accent-border);
  background: var(--accent-bg);
}

.item-open {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.15rem;
  padding: 0.4rem 0.5rem;
  border: none;
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.item-open:disabled {
  cursor: not-allowed;
}

.item-open:focus-visible {
  outline: 3px solid var(--accent-border);
  border-radius: 8px;
}

.titulo {
  max-width: 100%;
  font-weight: 600;
  color: var(--text-h);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.detalle {
  font-size: 0.75rem;
  color: var(--text);
}

.badge {
  display: inline-block;
  max-width: 100%;
  padding: 0.05rem 0.45rem;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 600;
  color: var(--accent);
  background: var(--accent-bg);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
