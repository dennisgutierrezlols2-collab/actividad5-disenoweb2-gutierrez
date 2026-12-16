<script setup>
import { COLORES, cambiarModo, color, modo } from '../composables/useTema'
</script>

<template>
  <div class="tema">
    <div class="colores" role="group" aria-label="Color de la página">
      <span class="etiqueta">Color</span>
      <button
        v-for="opcion in COLORES"
        :key="opcion.id"
        type="button"
        class="color"
        :class="{ 'color--activo': color === opcion.id }"
        :style="{ background: opcion.muestra }"
        :title="opcion.nombre"
        :aria-label="opcion.nombre"
        :aria-pressed="color === opcion.id"
        @click="color = opcion.id"
      ></button>
    </div>

    <button type="button" class="btn btn--ghost btn--sm modo" @click="cambiarModo">
      {{ modo === 'oscuro' ? '☀ Modo claro' : '☾ Modo oscuro' }}
    </button>
  </div>
</template>

<style scoped>
.tema {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 0.6rem 1rem;
}

.colores {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.etiqueta {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--text-h);
}

.color {
  width: 1.6rem;
  height: 1.6rem;
  padding: 0;
  border: 3px solid var(--surface);
  border-radius: 50%;
  box-shadow: 0 0 0 1px var(--border);
  cursor: pointer;
}

.color--activo {
  box-shadow: 0 0 0 2px var(--text-h);
}

.color:focus-visible {
  outline: 3px solid var(--accent-border);
  outline-offset: 3px;
}

.modo {
  background: var(--surface);
}
</style>
