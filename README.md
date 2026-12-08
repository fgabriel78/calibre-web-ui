# Calibre Web Studio

Interfaz web moderna e híbrida para **Calibre** que reutiliza directamente los binarios, las **APIs HTTP oficiales de `calibre-server`** y el **lector web integrado** de una instalación local de Calibre, sin duplicar la lógica de base de datos, conversión ni descarga de metadatos.

## Arquitectura (máxima reutilización)

```
Navegador (React + TypeScript + Vite + Tailwind CSS)
        │
        ▼
Gateway ligero (server/ — Express + Proxy streaming)
  ├── /api/system/*   → Autodetección vía calibre-debug, gestión de calibre-server o conexión externa
  └── /calibre/*      → Proxy directo hacia calibre-server (los 89 endpoints nativos + visor web)
        │
        ▼
calibre-server (instalación local oficial de Calibre)
  ├── /interface-data/*     (catálogo, Tag Browser, bibliotecas virtuales, columnas personalizadas)
  ├── /cdb/*                (añadir, editar metadatos/portadas/formatos, copiar entre bibliotecas, borrar)
  ├── /metadata-download/*  (descarga online de metadatos y portadas usando los plugins oficiales)
  ├── /conversion/*         (motor completo de conversión de formatos de Calibre)
  ├── /get/*                (miniaturas, portadas y descarga de formatos)
  └── /#mode=read_book      (lector web oficial de Calibre embebido)
```

### Protección frente a conflictos de `metadata.db`
- Si ya tienes **Calibre Desktop** abierto con su *Servidor de Contenidos* activo en `http://127.0.0.1:8080`, el gateway se conecta automáticamente a él en **modo externo** para evitar accesos concurrentes sobre `metadata.db`.
- Si no hay ningún servidor escuchando en `:8080`, el gateway lanza automáticamente un `calibre-server` local gestionado en `127.0.0.1:8081` con `--url-prefix /calibre` y `--enable-local-write`, exponiendo todas tus bibliotecas registradas en Calibre.
- Puedes cambiar de modo (gestionado local vs servidor externo/remoto) o elegir bibliotecas concretas en caliente desde el botón **Local / Externo** de la barra superior.

## Funcionalidades incluidas

- **Interfaz híbrida instantánea**:
  - **Modo Moderno**: cuadrícula de portadas con acciones rápidas y panel de detalles desplegable.
  - **Modo Calibre Desktop**: barra de herramientas clásica + diseño en 3 paneles (*Explorador de etiquetas* izquierdo, tabla densa ordenable con columnas personalizadas en el centro y panel de detalles a la derecha).
- **Navegación completa**: cambio entre múltiples bibliotecas locales, bibliotecas virtuales, *Tag Browser* jerárquico (clic para filtrar, `Ctrl+clic` para combinar, `Shift+clic` para excluir), sintaxis de búsqueda completa de Calibre, ordenación y paginación.
- **Gestión CRUD (`/cdb/*`)**: subir libros por arrastrar y soltar, editar todos los metadatos (incluyendo columnas personalizadas, portadas y formatos), copiar/mover entre bibliotecas y eliminar libros.
- **Descarga de metadatos y portadas (`/metadata-download/*`)**: usa directamente los plugins de fuentes online instalados en tu Calibre con selección campo a campo y galería de portadas.
- **Conversión de formatos (`/conversion/*`)**: selector de formato de entrada/salida, perfil de dispositivo, opciones de apariencia y barra de progreso en tiempo real.
- **Lector integrado**: embebe el visor web oficial de Calibre para EPUB/AZW3/MOBI/CBZ/DOCX y visor PDF nativo inline, además de descarga directa de cualquier formato.

## Arranque rápido

### Requisitos
- Tener **Calibre** instalado en la máquina (probado con Calibre 9.x).
- Node.js 20+ (`npm`).

### Desarrollo (recarga en caliente)
```bash
npm run dev
```
- Frontend Vite: `http://localhost:5173`
- Gateway API + proxy: `http://127.0.0.1:4173`

### Producción (un único puerto)
```bash
npm run build
npm start
```
Abre `http://127.0.0.1:4173`.

### Variables de entorno opcionales
| Variable | Descripción | Valor por defecto |
| --- | --- | --- |
| `PORT` | Puerto del gateway web | `4173` |
| `HOST` | Interfaz de escucha | `127.0.0.1` |
| `CALIBRE_PORT` | Puerto interno para `calibre-server` gestionado | `8081` |
| `CALIBRE_SERVER_URL` | Conectar directamente a un `calibre-server` externo (ej. `http://127.0.0.1:8080`) | *(autodetección)* |
| `CALIBRE_LIBRARIES` | Rutas de bibliotecas separadas por `;` (Windows) o `:` (Linux/macOS) | *(todas las de Calibre)* |
| `CALIBRE_BIN_DIR` | Carpeta con `calibre-server` y `calibre-debug` | *(autodetección)* |
| `CALIBRE_ENABLE_LOCAL_WRITE` | Permitir escritura local sin autenticación (`true`/`false`) | `true` |
