# Calibre Web Studio

A modern hybrid web interface for **Calibre** that directly reuses the binaries, **official HTTP APIs of `calibre-server`**, and the **built-in web reader** of a local Calibre installation—without duplicating database, conversion, or metadata-download logic.

## Architecture (Maximum Reuse)

```text
Browser (React + TypeScript + Vite + Tailwind CSS)
        │
        ▼
Lightweight Gateway (server/ — Express + Streaming Proxy)
  ├── /api/system/*   → Auto-discovery via calibre-debug, managed calibre-server or external connection
  └── /calibre/*      → Direct proxy to calibre-server (all 89 native endpoints + built-in web reader)
        │
        ▼
calibre-server (official local Calibre installation)
  ├── /interface-data/*     (catalog, Tag Browser, virtual libraries, custom columns)
  ├── /cdb/*                (add books, edit metadata/covers/formats, copy across libraries, delete)
  ├── /metadata-download/*  (online metadata & cover download using Calibre's official plugins)
  ├── /conversion/*         (Calibre's full ebook format conversion pipeline)
  ├── /get/*                (thumbnails, full covers, and format downloads)
  └── /#mode=read_book      (Calibre's official embedded web ebook reader)
```

### Safe `metadata.db` Concurrency
- If **Calibre Desktop** is already running with its *Content Server* active on `http://127.0.0.1:8080`, the gateway automatically attaches to it in **external mode** to avoid concurrent access conflicts on `metadata.db`.
- If no server is listening on `:8080`, the gateway automatically spawns a managed local `calibre-server` on `127.0.0.1:8081` with `--url-prefix /calibre` and `--enable-local-write`, exposing all libraries registered in Calibre.
- You can switch modes at runtime (managed local server vs. external/remote server) or choose specific libraries directly from the **Local / External** status button in the top bar.

## Features

- **Instant Hybrid UI**:
  - **Modern Mode**: responsive cover grid with hover quick actions and collapsible details panel.
  - **Calibre Desktop Mode**: classic action toolbar + 3-pane workstation layout (left hierarchical *Tag Browser*, center dense sortable table with custom columns, and right Book Details inspector).
- **Full Library Navigation**: multi-library switcher, virtual libraries, hierarchical *Tag Browser* (click to filter, `Ctrl+click` to combine, `Shift+click` to exclude), full Calibre search syntax, sorting, and pagination.
- **Native CRUD (`/cdb/*`)**: drag-and-drop multi-file book uploads, complete metadata editor (including custom columns, covers, and formats), copy/move across libraries, and delete with confirmation.
- **Online Metadata & Cover Download (`/metadata-download/*`)**: invokes Calibre's installed metadata source plugins with field-by-field selection and a cover gallery.
- **Format Conversion (`/conversion/*`)**: input/output format selectors, output device profiles, look-and-feel options, and real-time conversion progress bar.
- **Integrated Reader**: embeds Calibre's official web reader for EPUB/AZW3/MOBI/CBZ/DOCX and native inline PDF viewing, alongside direct downloads for any format.

## Quick Start

### Prerequisites
- A local **Calibre** installation (tested with Calibre 9.x).
- Node.js 20+ (`npm`).

### Install Dependencies
```bash
npm install
npm --prefix server install
npm --prefix web install
```

### Development (Hot Reload)
```bash
npm run dev
```
- Vite frontend: `http://localhost:5173`
- Gateway API + proxy: `http://127.0.0.1:4173`

### Production (Single Port)
```bash
npm run build
npm start
```
Open `http://127.0.0.1:4173` in your browser.

### Optional Environment Variables
| Variable | Description | Default |
| --- | --- | --- |
| `PORT` | Web gateway listening port | `4173` |
| `HOST` | Listening network interface | `127.0.0.1` |
| `CALIBRE_PORT` | Internal port for the managed `calibre-server` | `8081` |
| `CALIBRE_SERVER_URL` | Connect directly to an external `calibre-server` (e.g. `http://127.0.0.1:8080`) | *(auto-detected)* |
| `CALIBRE_LIBRARIES` | Library paths separated by `;` (Windows) or `:` (Linux/macOS) | *(all Calibre libraries)* |
| `CALIBRE_BIN_DIR` | Directory containing `calibre-server` and `calibre-debug` | *(auto-detected)* |
| `CALIBRE_ENABLE_LOCAL_WRITE` | Allow local write operations without authentication (`true`/`false`) | `true` |
