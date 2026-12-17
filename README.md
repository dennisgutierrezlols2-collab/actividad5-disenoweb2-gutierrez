# Actividad 5 — Chat con IA local (Vue 3 + Ollama)

**Materia:** Diseño Web II — UPDS
**Docente:** Ing. Jared López L.
**Estudiante:** Dennis Gutierrez Tolares

Chat que conversa con modelos de inteligencia artificial instalados en el propio equipo con **Ollama**,
sin servicios en la nube.

## 1. Proyecto base

El chat toma como base la estructura de **`inventario-computacion`**, el proyecto de ejemplo compartido en
la materia como archivo ZIP (Vue 3 + Vite, backend Express y Ollama). De él se tomó la organización en
`components`, `composables`, `services` y `utils`, y el estilo visual inicial. La funcionalidad es la de un
chat para Ollama, del mismo tipo que la Opción B de la consigna.

## 2. Modelo de Ollama utilizado

- **Modelo:** `qwen2.5-coder:1.5b` (1.5B parámetros, 986 MB)
- **Versión de Ollama:** 0.24.0

```bash
ollama pull qwen2.5-coder:1.5b
ollama list
```

La página permite elegir cualquier otro modelo instalado.

## 3. Instrucciones de ejecución

Requisitos: Node.js 20.19 o superior y Ollama instalado.

```bash
# Instalar dependencias (una sola vez)
npm install

# Terminal 1: Ollama (si no está corriendo ya como servicio)
ollama serve

# Terminal 2: backend en el puerto 3001
npm run server

# Terminal 3: página en http://localhost:5173
npm run dev
```

El backend y la página deben estar encendidos a la vez. Para entrar desde otra PC de la red:
`npm run dev -- --host`.

### Versión compilada con nginx

```bash
npm run build
```

El contenido de `dist/` se copia a la carpeta que sirve nginx (puerto 8080). Como el proxy de Vite no existe
en la versión compilada, nginx reenvía `/api` al backend:

```nginx
location /api/ {
    proxy_pass http://host.docker.internal:3001;
    proxy_http_version 1.1;
    proxy_buffering off;
    proxy_read_timeout 300s;
}
```

## 4. Descripción de la integración

```
Página Vue → fetch /api/chat → backend Express (3001) → fetch http://127.0.0.1:11434/api/chat → Ollama
```

| Archivo | Función |
|---|---|
| `src/App.vue` | Pantalla principal: modelo, envío de mensajes y estados |
| `src/components/ChatMessages.vue` | Muestra los mensajes y los bloques de código |
| `src/components/ConversationList.vue` | Lista de conversaciones guardadas |
| `src/components/SelectorTema.vue` | Botones de color y modo claro/oscuro |
| `src/services/chat.js` | Llamadas con `fetch` desde Vue |
| `server/index.js` | Llama a la API nativa de Ollama (`/api/chat`) |

**Estados que se manejan:**

- **Carga:** «Cargando…» en la lista de modelos y «Escribiendo…» mientras llega la respuesta, que aparece por partes.
- **Error:** si Ollama o el backend están apagados, se muestra un mensaje en español con la solución y, en la lista de modelos, un botón «Reintentar».
- **Detención:** el botón «Detener» corta la respuesta y también cancela la petición a Ollama.

### Evidencia de una consulta real

Consulta hecha desde la página al modelo `qwen2.5-coder:1.5b` el 16/12/2026:

> **Usuario:** escribe una consulta SQL de productos con stock menor a 5
>
> **Modelo:**
> ```sql
> SELECT *
> FROM productos
> WHERE stock < 5;
> ```

Captura de otra consulta, hecha entrando por la IP del equipo (versión compilada con nginx, puerto 8080).
Pregunta: «Escribe una consulta SQL que liste los productos con stock bajo».

![Consulta respondida por el modelo local](docs/evidencia.webp)

En la captura el modelo se equivocó: interpretó «stock bajo» como `stock < 0`, es decir, stock negativo. Al
indicarle el número («menor a 5») respondió bien, como se ve en la primera consulta. Es una limitación de los
modelos locales pequeños, y por eso la página avisa que la IA puede equivocarse.

## 5. Modificaciones visuales y de uso

- Selector de **color**: morado, azul, verde, naranja y rosa. Cambian los botones, los bordes y el **fondo**.
- Botón de **modo claro / oscuro**. La elección queda guardada en el navegador.
- Interfaz completamente en español y adaptable a celular.
- Historial de conversaciones: buscar, abrir, continuar y eliminar con confirmación.
- Botón «Copiar» en los bloques de código.
- Aviso visible de que la IA puede equivocarse.

Los colores son variables CSS (`src/temas.css`). `useTema.js` guarda la elección con `ref` y `watch`, y la
escribe en la etiqueta `<html>`.

## 6. Dificultades encontradas y solución

| Dificultad | Solución |
|---|---|
| El puerto 8080 estaba ocupado por Adminer, otro contenedor de Docker | Se detuvo ese contenedor antes de levantar nginx |
| La página compilada abría, pero el chat no respondía: el proxy de Vite solo existe en desarrollo | Se configuró nginx para reenviar `/api` al backend |
| El modelo dijo haber sido creado por otra empresa. La instrucción de sistema del chat reemplazaba la que Qwen trae de fábrica | El backend pide a Ollama la presentación original del modelo (`/api/show`) y la envía junto con las instrucciones del chat |
| Respuestas inventadas | Temperatura de 0.5, memoria de 10 mensajes e instrucción de no inventar datos. No las elimina por completo: es un límite de los modelos pequeños |
| Un modelo de 30B agotó la memoria de la máquina virtual | Se usa un modelo de 1.5B, elegido por defecto |

## 7. Relación con el ODS 8: Trabajo decente y crecimiento económico

Esta integración funciona con un modelo gratuito que se ejecuta en el propio equipo, sin pagar por cada
consulta ni depender de un servicio en la nube. Así, un emprendimiento o un negocio pequeño puede ofrecer un
asistente propio con los recursos que ya tiene y mantener sus datos dentro de su red, lo que favorece la
soberanía tecnológica y un crecimiento económico más inclusivo. Además, desarrollar el proyecto permitió
practicar una habilidad con demanda laboral: conectar modelos de lenguaje con aplicaciones web.
