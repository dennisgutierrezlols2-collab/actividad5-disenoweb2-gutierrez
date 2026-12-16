# Chat con IA local

Chat con modelos de lenguaje que corren en el propio equipo con **Ollama**, hecho con Vue 3 + Vite.
El navegador nunca habla directamente con Ollama: todas las consultas pasan por un backend local
con Express. Las conversaciones se guardan en `localStorage`.

## Funcionalidad

- Conversar con cualquier modelo instalado en Ollama; la respuesta aparece a medida que se genera.
- La IA recuerda la conversación (se le envían los últimos mensajes).
- Botón **Detener** para cortar una respuesta.
- Historial de conversaciones: buscar, abrir, continuar y eliminar con confirmación.
- Título automático para cada conversación (las primeras palabras del mensaje).
- Medidas contra las alucinaciones: temperatura baja, instrucciones para no inventar datos, memoria
  limitada, respuesta fija sobre qué modelo es y aviso visible de que la IA puede equivocarse.
- Bloques de código con botón **Copiar** (funciona también al entrar por IP desde otra PC).
- Resumen de conversaciones, mensajes y modelos disponibles.
- Botón de **modo claro / oscuro** y selector de **color** (morado, azul, verde, naranja y rosa); la elección queda guardada.

## Requisitos

- Node.js 20.19 o superior (Vite 8).
- Ollama instalado y en ejecución, con al menos un modelo.

## Inicio

En tres terminales:

```bash
# 1. Ollama (si no está corriendo ya como servicio)
ollama serve

# 2. Backend en 0.0.0.0:3001
npm run server

# 3. Vue con Vite en http://localhost:5173 (--host para entrar desde otra PC)
npm run dev -- --host
```

El modelo debe existir en Ollama:

```bash
ollama pull qwen2.5-coder:1.5b
ollama list
```

Después de descomprimir o clonar el proyecto, instala las dependencias (no copies `node_modules`
de otra máquina):

```bash
npm install
```

## Backend

`server/index.js` escucha en el puerto `3001` y Vite redirige `/api` hacia él.

| Ruta | Qué hace |
|---|---|
| `GET /api/modelos` | Lista los modelos instalados en Ollama (nombre, tamaño, parámetros). |
| `POST /api/chat` | Recibe `{ modelo, mensajes: [{ rol, texto }] }` y devuelve la respuesta por partes: una línea JSON `{"texto": "..."}` por parte y al final `{"fin": true}`. |
| `POST /api/titulo` | Recibe `{ texto }` y devuelve `{ titulo }` con las primeras palabras del mensaje. |

El backend valida y limita lo que recibe (últimos 10 mensajes, 4000 caracteres por mensaje) y,
si el navegador detiene la respuesta, también cancela la petición a Ollama.

Verificación rápida:

```bash
curl http://127.0.0.1:3001/api/modelos

curl -N -X POST http://127.0.0.1:3001/api/chat \
  -H 'Content-Type: application/json' \
  -d '{"modelo":"qwen2.5-coder:1.5b","mensajes":[{"rol":"usuario","texto":"Hola"}]}'
```

## Publicar con nginx (Docker)

```bash
npm run build
\rm -r ~/proyectos/web/*
cp -r dist/. ~/proyectos/web/
cd ~/proyectos
docker compose up -d
```

nginx debe redirigir `/api` al backend (que tiene que seguir encendido con `npm run server`):

```nginx
location /api/ {
    proxy_pass http://host.docker.internal:3001;
    proxy_http_version 1.1;
    proxy_buffering off;        # para que la respuesta llegue por partes
    proxy_read_timeout 300s;
}
```

## Comprobación

```bash
npm run build
```
