import { useEffect, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  Database,
  Dice5,
  DownloadCloud,
  Filter,
  FolderOutput,
  LayoutGrid,
  Monitor,
  Moon,
  Pencil,
  RefreshCw,
  Search,
  Server,
  Sparkles,
  Sun,
  TableProperties,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { CalibreSystemStatus, UIMode, ViewMode } from '../types/calibre';

interface HeaderBarProps {
  uiMode: UIMode;
  onUiModeChange: (mode: UIMode) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  showTagBrowser: boolean;
  onToggleTagBrowser: () => void;
  libraryMap: Record<string, string>;
  currentLibraryId: string;
  onLibraryChange: (libraryId: string) => void;
  virtualLibraries: Record<string, string>;
  currentVl: string;
  onVlChange: (vl: string) => void;
  searchQuery: string;
  onSearchSubmit: (query: string) => void;
  sortValue: string;
  sortableFields: [string, string][];
  onSortChange: (sort: string) => void;
  writable: boolean;
  selectedCount: number;
  hasActiveBook: boolean;
  hasMultipleLibraries: boolean;
  systemStatus: CalibreSystemStatus | null;
  onOpenSettings: () => void;
  onUploadBooks: () => void;
  onEditActiveBook: () => void;
  onDownloadMetadataActiveBook: () => void;
  onConvertActiveBook: () => void;
  onReadActiveBook: () => void;
  onCopySelected: () => void;
  onDeleteSelected: () => void;
  onRandomBook: () => void;
  onRefresh: () => void;
}

export function HeaderBar({
  uiMode,
  onUiModeChange,
  viewMode,
  onViewModeChange,
  darkMode,
  onToggleDarkMode,
  showTagBrowser,
  onToggleTagBrowser,
  libraryMap,
  currentLibraryId,
  onLibraryChange,
  virtualLibraries,
  currentVl,
  onVlChange,
  searchQuery,
  onSearchSubmit,
  sortValue,
  sortableFields,
  onSortChange,
  writable,
  selectedCount,
  hasActiveBook,
  hasMultipleLibraries,
  systemStatus,
  onOpenSettings,
  onUploadBooks,
  onEditActiveBook,
  onDownloadMetadataActiveBook,
  onConvertActiveBook,
  onReadActiveBook,
  onCopySelected,
  onDeleteSelected,
  onRandomBook,
  onRefresh,
}: HeaderBarProps) {
  const [draftSearch, setDraftSearch] = useState(searchQuery);
  const [showSearchTips, setShowSearchTips] = useState(false);

  useEffect(() => {
    setDraftSearch(searchQuery);
  }, [searchQuery]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchSubmit(draftSearch.trim());
  };

  const libraryEntries = Object.entries(libraryMap);
  const vlEntries = Object.keys(virtualLibraries);
  const [sortField, sortDir] = sortValue.split('.');

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--surface-border)] bg-[var(--surface-card)]/95 backdrop-blur">
      {/* Main Header Row */}
      <div className="flex flex-wrap items-center gap-2.5 px-3 py-2 sm:px-4">
        {/* Brand + Tag Browser Toggle */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleTagBrowser}
            title={showTagBrowser ? 'Ocultar explorador de etiquetas' : 'Mostrar explorador de etiquetas'}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition ${
              showTagBrowser
                ? 'border-amber-600/40 bg-amber-500/12 text-amber-700 dark:text-amber-400'
                : 'border-[var(--surface-border)] text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]'
            }`}
          >
            <Filter className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-2 pr-1">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-700 text-amber-50 shadow-sm dark:bg-amber-500 dark:text-stone-950">
              <BookOpen className="h-4 w-4" />
            </div>
            <div className="hidden leading-tight md:block">
              <div className="text-sm font-semibold tracking-tight">Calibre Web</div>
              <div className="text-[11px] text-[var(--ink-secondary)]">
                {systemStatus?.calibreVersion ? `v${systemStatus.calibreVersion}` : 'Studio'}
              </div>
            </div>
          </div>
        </div>

        {/* Library Switcher */}
        {libraryEntries.length > 0 && (
          <div className="flex items-center gap-1.5">
            <div className="relative flex items-center">
              <Database className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[var(--ink-secondary)]" />
              <select
                value={currentLibraryId}
                onChange={(e) => onLibraryChange(e.target.value)}
                aria-label="Seleccionar biblioteca"
                className="h-9 max-w-[185px] appearance-none truncate rounded-lg border border-[var(--surface-border)] bg-[var(--surface-subtle)] py-0 pl-8 pr-7 text-xs font-medium leading-9 focus:border-amber-600 focus:outline-none"
              >
                {libraryEntries.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-[var(--ink-secondary)]" />
            </div>

            {vlEntries.length > 0 && (
              <div className="relative hidden items-center lg:flex">
                <select
                  value={currentVl}
                  onChange={(e) => onVlChange(e.target.value)}
                  aria-label="Biblioteca virtual"
                  className="h-9 max-w-[155px] appearance-none truncate rounded-lg border border-[var(--surface-border)] bg-[var(--surface-subtle)] py-0 pl-2.5 pr-7 text-xs leading-9 focus:border-amber-600 focus:outline-none"
                >
                  <option value="">Todas (sin BV)</option>
                  {vlEntries.map((vlName) => (
                    <option key={vlName} value={vlName}>
                      BV: {vlName}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-[var(--ink-secondary)]" />
              </div>
            )}
          </div>
        )}

        {/* Search Input */}
        <form onSubmit={handleSubmit} className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-secondary)]" />
          <input
            type="text"
            value={draftSearch}
            onChange={(e) => setDraftSearch(e.target.value)}
            onFocus={() => setShowSearchTips(true)}
            onBlur={() => setTimeout(() => setShowSearchTips(false), 180)}
            placeholder='Buscar en Calibre… (ej. authors:"Tolkien" rating:>=4 formats:epub)'
            className="h-9 w-full rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] pl-9 pr-16 text-sm placeholder:text-[var(--ink-secondary)]/70 focus:border-amber-600 focus:outline-none"
          />
          {draftSearch && (
            <button
              type="button"
              onClick={() => {
                setDraftSearch('');
                onSearchSubmit('');
              }}
              aria-label="Limpiar búsqueda"
              className="absolute right-8 top-1/2 -translate-y-1/2 rounded p-1 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="submit"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md bg-[var(--surface-subtle)] px-2 py-1 text-[11px] font-medium text-[var(--ink-secondary)] hover:bg-amber-600 hover:text-white"
          >
            Ir
          </button>

          {showSearchTips && (
            <div className="absolute left-0 right-0 top-10 z-40 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-3 text-xs shadow-xl">
              <div className="mb-1.5 font-semibold text-[var(--ink-primary)]">Sintaxis de búsqueda de Calibre</div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  'formats:epub',
                  'formats:pdf',
                  'rating:>=4',
                  'tags:false',
                  'series:true',
                  'not formats:epub',
                ].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      const next = draftSearch ? `${draftSearch} and ${chip}` : chip;
                      setDraftSearch(next);
                      onSearchSubmit(next);
                    }}
                    className="rounded-md border border-[var(--surface-border)] bg-[var(--surface-subtle)] px-2 py-0.5 font-mono text-[11px] hover:border-amber-600"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>
          )}
        </form>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5">
          {/* Sort Selector */}
          <div className="hidden items-center overflow-hidden rounded-lg border border-[var(--surface-border)] bg-[var(--surface-subtle)] xl:flex">
            <div className="relative flex items-center">
              <select
                value={sortField}
                onChange={(e) => onSortChange(`${e.target.value}.${sortDir || 'asc'}`)}
                aria-label="Ordenar por"
                className="h-9 appearance-none bg-transparent py-0 pl-2.5 pr-6 text-xs font-medium leading-9 focus:outline-none"
              >
                {sortableFields.map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-1.5 h-3.5 w-3.5 text-[var(--ink-secondary)]" />
            </div>
            <button
              type="button"
              onClick={() => onSortChange(`${sortField}.${sortDir === 'desc' ? 'asc' : 'desc'}`)}
              title={sortDir === 'desc' ? 'Orden descendente' : 'Orden ascendente'}
              className="h-9 border-l border-[var(--surface-border)] px-2 text-xs font-semibold hover:bg-[var(--surface-card)]"
            >
              {sortDir === 'desc' ? '↓' : '↑'}
            </button>
          </div>

          {/* Grid / Table Toggle */}
          <div className="flex items-center rounded-lg border border-[var(--surface-border)] bg-[var(--surface-subtle)] p-0.5">
            <button
              type="button"
              onClick={() => onViewModeChange('grid')}
              title="Vista cuadrícula de portadas"
              className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition ${
                viewMode === 'grid'
                  ? 'bg-[var(--surface-card)] text-amber-700 shadow-xs dark:text-amber-400'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('table')}
              title="Vista tabla detallada"
              className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition ${
                viewMode === 'table'
                  ? 'bg-[var(--surface-card)] text-amber-700 shadow-xs dark:text-amber-400'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <TableProperties className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Hybrid UI Mode Toggle: Modern vs Calibre Desktop */}
          <div
            className="flex items-center rounded-lg border border-[var(--surface-border)] bg-[var(--surface-subtle)] p-0.5"
            role="group"
            aria-label="Modo de interfaz"
          >
            <button
              type="button"
              onClick={() => onUiModeChange('modern')}
              className={`inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium transition ${
                uiMode === 'modern'
                  ? 'bg-[var(--surface-card)] text-amber-700 shadow-xs dark:text-amber-400'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Moderno</span>
            </button>
            <button
              type="button"
              onClick={() => onUiModeChange('desktop')}
              className={`inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium transition ${
                uiMode === 'desktop'
                  ? 'bg-[var(--surface-card)] text-amber-700 shadow-xs dark:text-amber-400'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <Monitor className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Desktop</span>
            </button>
          </div>

          {/* Upload Button (Modern mode quick CTA) */}
          {uiMode === 'modern' && writable && (
            <button
              type="button"
              onClick={onUploadBooks}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-amber-700 px-3 text-xs font-semibold text-white shadow-xs transition hover:bg-amber-800 dark:bg-amber-500 dark:text-stone-950 dark:hover:bg-amber-400"
            >
              <Upload className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Añadir</span>
            </button>
          )}

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={onToggleDarkMode}
            title={darkMode ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--surface-border)] text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {/* Calibre Server Connection Pill */}
          <button
            type="button"
            onClick={onOpenSettings}
            title="Configuración de conexión con calibre-server"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-subtle)] px-2.5 text-xs font-medium hover:border-amber-600"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                systemStatus?.connected
                  ? 'bg-emerald-500'
                  : systemStatus?.starting
                    ? 'animate-pulse bg-amber-500'
                    : 'bg-rose-500'
              }`}
            />
            <Server className="h-3.5 w-3.5 text-[var(--ink-secondary)]" />
            <span className="hidden lg:inline">
              {systemStatus?.mode === 'external' ? 'Externo' : 'Local'}
            </span>
          </button>
        </div>
      </div>

      {/* Calibre Desktop Action Toolbar (shown in Desktop Mode) */}
      {uiMode === 'desktop' && (
        <div className="flex flex-wrap items-center gap-1 border-t border-[var(--surface-border)] bg-[var(--surface-subtle)]/75 px-3 py-1.5 text-xs">
          <ToolbarButton
            icon={<Upload className="h-3.5 w-3.5" />}
            label="Añadir libros"
            disabled={!writable}
            onClick={onUploadBooks}
            accent
          />
          <ToolbarButton
            icon={<Pencil className="h-3.5 w-3.5" />}
            label="Editar metadatos"
            disabled={!writable || !hasActiveBook}
            onClick={onEditActiveBook}
          />
          <ToolbarButton
            icon={<DownloadCloud className="h-3.5 w-3.5" />}
            label="Descargar metadatos"
            disabled={!writable || !hasActiveBook}
            onClick={onDownloadMetadataActiveBook}
          />
          <ToolbarButton
            icon={<RefreshCw className="h-3.5 w-3.5" />}
            label="Convertir libro"
            disabled={!writable || !hasActiveBook}
            onClick={onConvertActiveBook}
          />
          <ToolbarButton
            icon={<BookOpen className="h-3.5 w-3.5" />}
            label="Leer"
            disabled={!hasActiveBook}
            onClick={onReadActiveBook}
          />
          <div className="mx-1 h-4 w-px bg-[var(--surface-border)]" />
          <ToolbarButton
            icon={<FolderOutput className="h-3.5 w-3.5" />}
            label={selectedCount > 1 ? `Copiar (${selectedCount})` : 'Copiar a biblioteca'}
            disabled={!writable || !hasMultipleLibraries || (!hasActiveBook && selectedCount === 0)}
            onClick={onCopySelected}
          />
          <ToolbarButton
            icon={<Trash2 className="h-3.5 w-3.5" />}
            label={selectedCount > 1 ? `Eliminar (${selectedCount})` : 'Eliminar'}
            disabled={!writable || (!hasActiveBook && selectedCount === 0)}
            onClick={onDeleteSelected}
            danger
          />
          <div className="mx-1 h-4 w-px bg-[var(--surface-border)]" />
          <ToolbarButton
            icon={<Dice5 className="h-3.5 w-3.5" />}
            label="Libro aleatorio"
            onClick={onRandomBook}
          />
          <ToolbarButton
            icon={<RefreshCw className="h-3.5 w-3.5" />}
            label="Recargar"
            onClick={onRefresh}
          />

          {!writable && (
            <span className="ml-auto rounded-md bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
              Modo solo lectura (activa escritura local o inicia sesión)
            </span>
          )}
        </div>
      )}
    </header>
  );
}

function ToolbarButton({
  icon,
  label,
  onClick,
  disabled,
  accent,
  danger,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  accent?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
        accent
          ? 'bg-amber-700 text-white hover:bg-amber-800 dark:bg-amber-500 dark:text-stone-950 dark:hover:bg-amber-400'
          : danger
            ? 'text-rose-700 hover:bg-rose-500/10 dark:text-rose-400'
            : 'text-[var(--ink-primary)] hover:bg-[var(--surface-card)]'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
