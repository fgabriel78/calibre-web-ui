import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  ChevronDown,
  Loader2,
  Server,
  Trash2,
  X,
} from 'lucide-react';
import {
  deleteBooks,
  fetchBookMetadata,
  fetchBooksInit,
  fetchInterfaceInit,
  fetchMoreBooks,
  fetchTagBrowser,
  getSystemStatus,
} from './api/calibreClient';
import { BookDetailsPane } from './components/BookDetailsPane';
import { BookGrid } from './components/BookGrid';
import { BookTable } from './components/BookTable';
import { ConnectionSettingsModal } from './components/ConnectionSettingsModal';
import { ConvertBookModal } from './components/ConvertBookModal';
import { CopyToLibraryModal } from './components/CopyToLibraryModal';
import { DownloadMetadataModal } from './components/DownloadMetadataModal';
import { EditMetadataModal } from './components/EditMetadataModal';
import { HeaderBar } from './components/HeaderBar';
import { ReaderOverlay } from './components/ReaderOverlay';
import { TagBrowser } from './components/TagBrowser';
import { UploadBooksModal } from './components/UploadBooksModal';
import type {
  BookMetadata,
  CalibreSystemStatus,
  FieldMetadata,
  LibraryInitData,
  TagBrowserData,
  UIMode,
  ViewMode,
} from './types/calibre';
import { getPreferredReadFormat } from './utils/format';

const PAGE_SIZE = 60;

interface Toast {
  id: number;
  text: string;
  tone: 'info' | 'success' | 'error';
}

export default function App() {
  // Preferences
  const [uiMode, setUiMode] = useState<UIMode>(() => {
    const saved = localStorage.getItem('cw.uiMode');
    return saved === 'desktop' ? 'desktop' : 'modern';
  });
  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    const saved = localStorage.getItem('cw.viewMode');
    return saved === 'table' ? 'table' : 'grid';
  });
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('cw.dark');
    if (saved !== null) return saved === '1';
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  });
  const [showTagBrowser, setShowTagBrowser] = useState<boolean>(() => uiMode === 'desktop');

  // System / Gateway status
  const [systemStatus, setSystemStatus] = useState<CalibreSystemStatus | null>(null);
  const [showSettings, setShowSettings] = useState(false);

  // Library state
  const [libraryMap, setLibraryMap] = useState<Record<string, string>>({});
  const [writableLibraries, setWritableLibraries] = useState<Set<string>>(new Set());
  const [currentLibraryId, setCurrentLibraryId] = useState<string>('');
  const [virtualLibraries, setVirtualLibraries] = useState<Record<string, string>>({});
  const [currentVl, setCurrentVl] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortValue, setSortValue] = useState<string>('timestamp.desc');
  const [sortableFields, setSortableFields] = useState<[string, string][]>([]);
  const [fieldMetadata, setFieldMetadata] = useState<Record<string, FieldMetadata>>({});

  // Books list & metadata
  const [bookIds, setBookIds] = useState<number[]>([]);
  const [totalBooks, setTotalBooks] = useState<number>(0);
  const [totalWithoutSearch, setTotalWithoutSearch] = useState<number>(0);
  const [metadata, setMetadata] = useState<Record<string, BookMetadata>>({});
  const [coverVersion, setCoverVersion] = useState<Record<number, number>>({});
  const [loadingBooks, setLoadingBooks] = useState<boolean>(true);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Tag Browser
  const [tagBrowserData, setTagBrowserData] = useState<TagBrowserData | null>(null);
  const [tagBrowserSort, setTagBrowserSort] = useState<'name' | 'popularity' | 'rating'>('name');
  const [loadingTags, setLoadingTags] = useState<boolean>(false);

  // Selection
  const [activeBookId, setActiveBookId] = useState<number | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());

  // Modals & Reader
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [editBookId, setEditBookId] = useState<number | null>(null);
  const [downloadMetaState, setDownloadMetaState] = useState<{
    bookId: number;
    draft?: { title?: string; authors?: string[]; identifiers?: Record<string, string>; comments?: string };
  } | null>(null);
  const [convertBookId, setConvertBookId] = useState<number | null>(null);
  const [copyBookIds, setCopyBookIds] = useState<number[] | null>(null);
  const [deleteConfirmIds, setDeleteConfirmIds] = useState<number[] | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [readerState, setReaderState] = useState<{ bookId: number; fmt: string } | null>(null);

  // Toasts
  const [toasts, setToasts] = useState<Toast[]>([]);

  const pushToast = useCallback((text: string, tone: Toast['tone'] = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  // Apply dark class & persist preferences
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('cw.dark', darkMode ? '1' : '0');
  }, [darkMode]);

  const handleUiModeChange = (next: UIMode) => {
    setUiMode(next);
    localStorage.setItem('cw.uiMode', next);
    if (next === 'desktop') {
      setShowTagBrowser(true);
      setViewMode('table');
      localStorage.setItem('cw.viewMode', 'table');
    } else {
      setViewMode('grid');
      localStorage.setItem('cw.viewMode', 'grid');
    }
  };

  const handleViewModeChange = (next: ViewMode) => {
    setViewMode(next);
    localStorage.setItem('cw.viewMode', next);
  };

  const applyInitPayload = useCallback((data: LibraryInitData, preserveSelection = false) => {
    if (data.library_map) setLibraryMap(data.library_map);
    if (data.metadata_writable_library_ids) {
      setWritableLibraries(new Set(data.metadata_writable_library_ids));
    }
    setCurrentLibraryId(data.library_id);
    setVirtualLibraries(data.virtual_libraries || {});
    setSortableFields(data.sortable_fields || []);
    setFieldMetadata(data.field_metadata || {});
    setBookIds(data.search_result.book_ids || []);
    setTotalBooks(data.search_result.total_num || 0);
    setTotalWithoutSearch(data.search_result.num_books_without_search || 0);
    setMetadata(data.metadata || {});
    if (!preserveSelection) {
      setSelectedIds(new Set());
      setActiveBookId((prev) => {
        if (prev && data.search_result.book_ids.includes(prev)) return prev;
        return uiMode === 'desktop' ? (data.search_result.book_ids[0] ?? null) : null;
      });
    }
  }, [uiMode]);

  const loadTagBrowser = useCallback(
    async (libId: string, vl: string, sortBy: 'name' | 'popularity' | 'rating') => {
      if (!libId) return;
      setLoadingTags(true);
      try {
        const tb = await fetchTagBrowser(libId, vl, sortBy);
        setTagBrowserData(tb);
      } catch {
        // Ignore transient errors
      } finally {
        setLoadingTags(false);
      }
    },
    []
  );

  // Initial bootstrap: wait for gateway to be connected to calibre-server, then load /interface-data/init
  const bootstrap = useCallback(async () => {
    setLoadingBooks(true);
    setLoadError(null);
    try {
      let st = await getSystemStatus();
      setSystemStatus(st);

      // If calibre-server is still booting up, poll briefly
      let retries = 0;
      while (st.starting && !st.connected && retries < 25) {
        await new Promise((r) => setTimeout(r, 500));
        st = await getSystemStatus();
        setSystemStatus(st);
        retries++;
      }

      if (!st.connected) {
        setLoadError(st.error || 'calibre-server no está conectado.');
        setLoadingBooks(false);
        return;
      }

      const init = await fetchInterfaceInit({ num: PAGE_SIZE, sort: sortValue });
      applyInitPayload(init);
      void loadTagBrowser(init.library_id, '', tagBrowserSort);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Error cargando Calibre');
    } finally {
      setLoadingBooks(false);
    }
  }, [applyInitPayload, loadTagBrowser, sortValue, tagBrowserSort]);

  useEffect(() => {
    void bootstrap();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const reloadBooks = useCallback(
    async (opts?: {
      libraryId?: string;
      search?: string;
      sort?: string;
      vl?: string;
      refreshTags?: boolean;
    }) => {
      const libId = opts?.libraryId ?? currentLibraryId;
      const q = opts?.search ?? searchQuery;
      const sort = opts?.sort ?? sortValue;
      const vl = opts?.vl ?? currentVl;
      if (!libId) return;

      setLoadingBooks(true);
      setLoadError(null);
      try {
        const res = await fetchBooksInit({
          libraryId: libId,
          search: q,
          sort,
          vl,
          num: PAGE_SIZE,
        });
        applyInitPayload(res);
        if (opts?.refreshTags) {
          void loadTagBrowser(libId, vl, tagBrowserSort);
        }
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : 'Error consultando la biblioteca');
      } finally {
        setLoadingBooks(false);
      }
    },
    [applyInitPayload, currentLibraryId, currentVl, loadTagBrowser, searchQuery, sortValue, tagBrowserSort]
  );

  // Reload Tag Browser when sort changes
  useEffect(() => {
    if (currentLibraryId) {
      void loadTagBrowser(currentLibraryId, currentVl, tagBrowserSort);
    }
  }, [currentLibraryId, currentVl, tagBrowserSort, loadTagBrowser]);

  const handleLoadMore = async () => {
    if (loadingMore || bookIds.length >= totalBooks || !currentLibraryId) return;
    setLoadingMore(true);
    try {
      const [sort, sort_order = 'desc'] = sortValue.split('.');
      const res = await fetchMoreBooks(
        currentLibraryId,
        {
          query: searchQuery,
          offset: bookIds.length,
          sort,
          sort_order,
          vl: currentVl,
        },
        PAGE_SIZE
      );
      setBookIds((prev) => {
        const seen = new Set(prev);
        const next = [...prev];
        for (const id of res.search_result.book_ids) {
          if (!seen.has(id)) next.push(id);
        }
        return next;
      });
      setMetadata((prev) => ({ ...prev, ...res.metadata }));
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Error cargando más libros', 'error');
    } finally {
      setLoadingMore(false);
    }
  };

  const handleSelectBook = (bookId: number, multi: boolean, range = false) => {
    setActiveBookId(bookId);
    if (range && activeBookId !== null) {
      const start = bookIds.indexOf(activeBookId);
      const end = bookIds.indexOf(bookId);
      if (start !== -1 && end !== -1) {
        const [lo, hi] = start < end ? [start, end] : [end, start];
        setSelectedIds(new Set(bookIds.slice(lo, hi + 1)));
        return;
      }
    }
    if (multi) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        if (next.has(bookId)) next.delete(bookId);
        else next.add(bookId);
        return next;
      });
    } else {
      setSelectedIds(new Set([bookId]));
    }
  };

  const handleToggleSelectAll = () => {
    if (bookIds.every((id) => selectedIds.has(id))) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(bookIds));
    }
  };

  const handleTagBrowserSelect = (expr: string, mode: 'replace' | 'and' | 'not') => {
    let nextQuery = expr;
    if (mode === 'not') {
      const neg = `not (${expr})`;
      nextQuery = searchQuery ? `(${searchQuery}) and ${neg}` : neg;
    } else if (mode === 'and' && searchQuery) {
      nextQuery = `(${searchQuery}) and ${expr}`;
    }
    setSearchQuery(nextQuery);
    void reloadBooks({ search: nextQuery });
  };

  const handleReadBook = (bookId: number, fmt?: string) => {
    const book = metadata[String(bookId)];
    if (!book) return;
    const chosen = fmt || getPreferredReadFormat(book);
    if (!chosen) {
      pushToast('Este libro no tiene ningún formato legible adjunto.', 'error');
      return;
    }
    setReaderState({ bookId, fmt: chosen });
  };

  const handleRandomBook = async () => {
    if (!currentLibraryId) return;
    try {
      const randomMeta = await fetchBookMetadata(0, currentLibraryId, currentVl);
      const id = randomMeta.id ?? randomMeta.application_id;
      if (id) {
        setMetadata((prev) => ({ ...prev, [String(id)]: randomMeta }));
        setActiveBookId(id);
        setSelectedIds(new Set([id]));
        pushToast(`Libro aleatorio: ${randomMeta.title}`, 'info');
      }
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'No se pudo obtener un libro aleatorio', 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteConfirmIds || deleteConfirmIds.length === 0 || !currentLibraryId) return;
    setDeleting(true);
    try {
      await deleteBooks(deleteConfirmIds, currentLibraryId);
      const removedSet = new Set(deleteConfirmIds);
      setBookIds((prev) => prev.filter((id) => !removedSet.has(id)));
      setTotalBooks((n) => Math.max(0, n - deleteConfirmIds.length));
      setTotalWithoutSearch((n) => Math.max(0, n - deleteConfirmIds.length));
      setSelectedIds(new Set());
      if (activeBookId && removedSet.has(activeBookId)) setActiveBookId(null);
      pushToast(
        `Eliminado${deleteConfirmIds.length > 1 ? 's' : ''} ${deleteConfirmIds.length} libro${deleteConfirmIds.length > 1 ? 's' : ''}.`,
        'success'
      );
      setDeleteConfirmIds(null);
      void loadTagBrowser(currentLibraryId, currentVl, tagBrowserSort);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Error eliminando libros', 'error');
    } finally {
      setDeleting(false);
    }
  };

  // Keyboard navigation in table/grid
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.key === 'Escape') {
        if (readerState) setReaderState(null);
        return;
      }
      if (
        editBookId ||
        convertBookId ||
        downloadMetaState ||
        showUploadModal ||
        showSettings ||
        readerState
      ) {
        return;
      }
      if (e.key === 'ArrowDown' && bookIds.length > 0) {
        e.preventDefault();
        const idx = activeBookId !== null ? bookIds.indexOf(activeBookId) : -1;
        const nextId = bookIds[Math.min(bookIds.length - 1, idx + 1)];
        if (nextId !== undefined) {
          setActiveBookId(nextId);
          setSelectedIds(new Set([nextId]));
        }
      } else if (e.key === 'ArrowUp' && bookIds.length > 0) {
        e.preventDefault();
        const idx = activeBookId !== null ? bookIds.indexOf(activeBookId) : 1;
        const nextId = bookIds[Math.max(0, idx - 1)];
        if (nextId !== undefined) {
          setActiveBookId(nextId);
          setSelectedIds(new Set([nextId]));
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeBookId,
    bookIds,
    convertBookId,
    downloadMetaState,
    editBookId,
    readerState,
    showSettings,
    showUploadModal,
  ]);

  const activeBook = activeBookId !== null ? metadata[String(activeBookId)] ?? null : null;
  const writable = useMemo(
    () => (currentLibraryId ? writableLibraries.has(currentLibraryId) : false),
    [currentLibraryId, writableLibraries]
  );
  const hasMultipleLibraries = Object.keys(libraryMap).length > 1;
  const targetSelectionIds = useMemo(() => {
    if (selectedIds.size > 0) return Array.from(selectedIds);
    return activeBookId !== null ? [activeBookId] : [];
  }, [activeBookId, selectedIds]);

  const showDetailsPanel = uiMode === 'desktop' || activeBook !== null;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[var(--surface-bg)] text-[var(--ink-primary)]">
      {/* Top Bar + Optional Calibre Desktop Toolbar */}
      <HeaderBar
        uiMode={uiMode}
        onUiModeChange={handleUiModeChange}
        viewMode={viewMode}
        onViewModeChange={handleViewModeChange}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        showTagBrowser={showTagBrowser}
        onToggleTagBrowser={() => setShowTagBrowser((s) => !s)}
        libraryMap={libraryMap}
        currentLibraryId={currentLibraryId}
        onLibraryChange={(nextLib) => {
          setCurrentLibraryId(nextLib);
          setCurrentVl('');
          setSearchQuery('');
          void reloadBooks({ libraryId: nextLib, vl: '', search: '', refreshTags: true });
        }}
        virtualLibraries={virtualLibraries}
        currentVl={currentVl}
        onVlChange={(nextVl) => {
          setCurrentVl(nextVl);
          void reloadBooks({ vl: nextVl, refreshTags: true });
        }}
        searchQuery={searchQuery}
        onSearchSubmit={(q) => {
          setSearchQuery(q);
          void reloadBooks({ search: q });
        }}
        sortValue={sortValue}
        sortableFields={sortableFields}
        onSortChange={(nextSort) => {
          setSortValue(nextSort);
          void reloadBooks({ sort: nextSort });
        }}
        writable={writable}
        selectedCount={selectedIds.size}
        hasActiveBook={activeBook !== null}
        hasMultipleLibraries={hasMultipleLibraries}
        systemStatus={systemStatus}
        onOpenSettings={() => setShowSettings(true)}
        onUploadBooks={() => setShowUploadModal(true)}
        onEditActiveBook={() => activeBookId !== null && setEditBookId(activeBookId)}
        onDownloadMetadataActiveBook={() =>
          activeBookId !== null && setDownloadMetaState({ bookId: activeBookId })
        }
        onConvertActiveBook={() => activeBookId !== null && setConvertBookId(activeBookId)}
        onReadActiveBook={() => activeBookId !== null && handleReadBook(activeBookId)}
        onCopySelected={() => targetSelectionIds.length > 0 && setCopyBookIds(targetSelectionIds)}
        onDeleteSelected={() => targetSelectionIds.length > 0 && setDeleteConfirmIds(targetSelectionIds)}
        onRandomBook={() => void handleRandomBook()}
        onRefresh={() => void reloadBooks({ refreshTags: true })}
      />

      {/* Main 3-Pane Hybrid Workspace */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Pane: Tag Browser */}
        {showTagBrowser && (
          <div className="w-64 shrink-0 overflow-hidden lg:w-72">
            <TagBrowser
              data={tagBrowserData}
              loading={loadingTags}
              sortBy={tagBrowserSort}
              onSortByChange={setTagBrowserSort}
              activeSearch={searchQuery}
              onSelectSearch={handleTagBrowserSelect}
              onClose={uiMode === 'modern' ? () => setShowTagBrowser(false) : undefined}
            />
          </div>
        )}

        {/* Center Pane: Book Grid or Dense Table */}
        <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {/* Active Search / Selection Sub-bar */}
          {(searchQuery || currentVl || (uiMode === 'modern' && selectedIds.size > 1)) && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--surface-border)] bg-[var(--surface-card)]/70 px-4 py-1.5 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                {currentVl && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/15 px-2.5 py-0.5 font-medium text-indigo-700 dark:text-indigo-300">
                    BV: {currentVl}
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentVl('');
                        void reloadBooks({ vl: '', refreshTags: true });
                      }}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
                {searchQuery && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 font-mono text-[11px] font-medium text-amber-800 dark:text-amber-300">
                    {searchQuery}
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        void reloadBooks({ search: '' });
                      }}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
                <span className="text-[var(--ink-secondary)]">
                  {totalBooks} resultado{totalBooks === 1 ? '' : 's'}
                </span>
              </div>

              {selectedIds.size > 1 && writable && (
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{selectedIds.size} seleccionados</span>
                  {hasMultipleLibraries && (
                    <button
                      type="button"
                      onClick={() => setCopyBookIds(Array.from(selectedIds))}
                      className="rounded-md border border-[var(--surface-border)] bg-[var(--surface-subtle)] px-2 py-0.5 font-medium hover:border-amber-600"
                    >
                      Copiar a biblioteca
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDeleteConfirmIds(Array.from(selectedIds))}
                    className="rounded-md bg-rose-600/15 px-2 py-0.5 font-medium text-rose-700 hover:bg-rose-600/25 dark:text-rose-400"
                  >
                    Eliminar ({selectedIds.size})
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Content Area */}
          <div className="min-h-0 flex-1 overflow-y-auto">
            {loadingBooks ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-xs text-[var(--ink-secondary)]">
                <Loader2 className="h-8 w-8 animate-spin text-amber-600" />
                <p className="font-medium text-[var(--ink-primary)]">
                  {systemStatus?.starting
                    ? 'Iniciando calibre-server local…'
                    : 'Cargando biblioteca de Calibre…'}
                </p>
              </div>
            ) : loadError ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
                <AlertTriangle className="h-10 w-10 text-amber-600" />
                <h2 className="text-base font-bold">No se pudo conectar con Calibre</h2>
                <p className="max-w-md text-xs text-[var(--ink-secondary)]">{loadError}</p>
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void bootstrap()}
                    className="rounded-lg bg-amber-700 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-800 dark:bg-amber-500 dark:text-stone-950"
                  >
                    Reintentar
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSettings(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-card)] px-4 py-2 text-xs font-medium hover:border-amber-600"
                  >
                    <Server className="h-3.5 w-3.5" />
                    Configurar conexión
                  </button>
                </div>
              </div>
            ) : bookIds.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 p-8 text-center text-xs text-[var(--ink-secondary)]">
                <BookOpen className="h-10 w-10 opacity-30" />
                <p className="text-sm font-semibold text-[var(--ink-primary)]">
                  No se encontraron libros
                </p>
                <p>Prueba a limpiar la búsqueda o selecciona otra biblioteca.</p>
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      void reloadBooks({ search: '' });
                    }}
                    className="mt-2 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-card)] px-3 py-1.5 font-medium hover:border-amber-600"
                  >
                    Limpiar búsqueda
                  </button>
                )}
              </div>
            ) : viewMode === 'grid' ? (
              <>
                <BookGrid
                  bookIds={bookIds}
                  metadata={metadata}
                  libraryId={currentLibraryId}
                  activeBookId={activeBookId}
                  selectedIds={selectedIds}
                  coverVersion={coverVersion}
                  writable={writable}
                  onSelectBook={handleSelectBook}
                  onReadBook={handleReadBook}
                  onEditBook={(id) => setEditBookId(id)}
                  onConvertBook={(id) => setConvertBookId(id)}
                />
                {bookIds.length < totalBooks && (
                  <div className="flex justify-center pb-6 pt-2">
                    <button
                      type="button"
                      disabled={loadingMore}
                      onClick={() => void handleLoadMore()}
                      className="inline-flex items-center gap-2 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-card)] px-5 py-2 text-xs font-semibold shadow-xs hover:border-amber-600 disabled:opacity-50"
                    >
                      {loadingMore ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                      Cargar más libros ({bookIds.length} de {totalBooks})
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="flex h-full flex-col">
                <div className="min-h-0 flex-1">
                  <BookTable
                    bookIds={bookIds}
                    metadata={metadata}
                    fieldMetadata={fieldMetadata}
                    activeBookId={activeBookId}
                    selectedIds={selectedIds}
                    sortValue={sortValue}
                    writable={writable}
                    dense={uiMode === 'desktop'}
                    onSortChange={(nextSort) => {
                      setSortValue(nextSort);
                      void reloadBooks({ sort: nextSort });
                    }}
                    onSelectBook={handleSelectBook}
                    onToggleSelectAll={handleToggleSelectAll}
                    onReadBook={handleReadBook}
                    onEditBook={(id) => setEditBookId(id)}
                  />
                </div>
                {bookIds.length < totalBooks && (
                  <div className="flex items-center justify-center border-t border-[var(--surface-border)] bg-[var(--surface-card)] py-2">
                    <button
                      type="button"
                      disabled={loadingMore}
                      onClick={() => void handleLoadMore()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--surface-border)] px-4 py-1 text-xs font-semibold hover:border-amber-600 disabled:opacity-50"
                    >
                      {loadingMore ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                      Mostrar más ({bookIds.length} / {totalBooks})
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Calibre-Style Status Footer */}
          <footer className="flex items-center justify-between gap-3 whitespace-nowrap border-t border-[var(--surface-border)] bg-[var(--surface-card)] px-3 py-1 text-[11px] text-[var(--ink-secondary)]">
            <div className="flex min-w-0 items-center gap-2 truncate">
              <span className="truncate">
                <strong className="text-[var(--ink-primary)]">{bookIds.length}</strong> /{' '}
                <strong className="text-[var(--ink-primary)]">{totalBooks}</strong> libros
                {searchQuery ? ` (de ${totalWithoutSearch})` : ''}
              </span>
              {selectedIds.size > 0 && (
                <span className="shrink-0">
                  · <strong className="text-[var(--ink-primary)]">{selectedIds.size}</strong> sel.
                </span>
              )}
            </div>
            <div className="hidden shrink-0 items-center gap-2 sm:flex">
              <span>{libraryMap[currentLibraryId] || currentLibraryId}</span>
              <span className="hidden lg:inline">·</span>
              <span className="hidden lg:inline">API nativa calibre-server</span>
            </div>
          </footer>
        </main>

        {/* Right Pane: Book Details Inspector */}
        {showDetailsPanel && (
          <div className="hidden w-80 shrink-0 overflow-hidden md:block xl:w-96">
            <BookDetailsPane
              book={activeBook}
              bookId={activeBookId}
              libraryId={currentLibraryId}
              fieldMetadata={fieldMetadata}
              coverVersion={activeBookId !== null ? coverVersion[activeBookId] : undefined}
              writable={writable}
              hasMultipleLibraries={hasMultipleLibraries}
              onClose={uiMode === 'modern' ? () => setActiveBookId(null) : undefined}
              onSearchFilter={(q) => {
                setSearchQuery(q);
                void reloadBooks({ search: q });
              }}
              onRead={handleReadBook}
              onEdit={(id) => setEditBookId(id)}
              onDownloadMetadata={(id) => setDownloadMetaState({ bookId: id })}
              onConvert={(id) => setConvertBookId(id)}
              onCopyToLibrary={(id) => setCopyBookIds([id])}
              onDelete={(id) => setDeleteConfirmIds([id])}
            />
          </div>
        )}
      </div>

      {/* Modals */}
      {showUploadModal && currentLibraryId && (
        <UploadBooksModal
          libraryId={currentLibraryId}
          libraryName={libraryMap[currentLibraryId] || currentLibraryId}
          onClose={() => setShowUploadModal(false)}
          onUploaded={(ids) => {
            pushToast(
              `Añadido${ids.length > 1 ? 's' : ''} ${ids.length} libro${ids.length > 1 ? 's' : ''} a la biblioteca.`,
              'success'
            );
            void reloadBooks({ refreshTags: true });
          }}
        />
      )}

      {editBookId !== null && metadata[String(editBookId)] && currentLibraryId && (
        <EditMetadataModal
          bookId={editBookId}
          book={metadata[String(editBookId)]}
          libraryId={currentLibraryId}
          fieldMetadata={fieldMetadata}
          loadedBookIds={bookIds}
          onClose={() => setEditBookId(null)}
          onSaved={(updated, coverChanged) => {
            setMetadata((prev) => ({ ...prev, ...updated }));
            if (coverChanged) {
              setCoverVersion((prev) => ({ ...prev, [editBookId]: Date.now() }));
            }
            pushToast('Metadatos guardados en Calibre.', 'success');
            void loadTagBrowser(currentLibraryId, currentVl, tagBrowserSort);
          }}
          onOpenMetadataDownload={(draft) => {
            const id = editBookId;
            setEditBookId(null);
            setDownloadMetaState({ bookId: id, draft });
          }}
        />
      )}

      {downloadMetaState && metadata[String(downloadMetaState.bookId)] && currentLibraryId && (
        <DownloadMetadataModal
          bookId={downloadMetaState.bookId}
          book={metadata[String(downloadMetaState.bookId)]}
          libraryId={currentLibraryId}
          initialQuery={downloadMetaState.draft}
          loadedBookIds={bookIds}
          onClose={() => setDownloadMetaState(null)}
          onApplied={(updated, coverChanged) => {
            const id = downloadMetaState.bookId;
            setMetadata((prev) => ({ ...prev, ...updated }));
            if (coverChanged) {
              setCoverVersion((prev) => ({ ...prev, [id]: Date.now() }));
            }
            pushToast('Metadatos y/o portada descargados aplicados correctamente.', 'success');
            void loadTagBrowser(currentLibraryId, currentVl, tagBrowserSort);
          }}
        />
      )}

      {convertBookId !== null && currentLibraryId && (
        <ConvertBookModal
          bookId={convertBookId}
          libraryId={currentLibraryId}
          onClose={() => setConvertBookId(null)}
          onConverted={async (id) => {
            try {
              const fresh = await fetchBookMetadata(id, currentLibraryId, currentVl);
              setMetadata((prev) => ({ ...prev, [String(id)]: fresh }));
              pushToast('Libro convertido y añadido a los formatos del libro.', 'success');
              void loadTagBrowser(currentLibraryId, currentVl, tagBrowserSort);
            } catch {
              void reloadBooks({ refreshTags: true });
            }
          }}
        />
      )}

      {copyBookIds && copyBookIds.length > 0 && currentLibraryId && (
        <CopyToLibraryModal
          bookIds={copyBookIds}
          sourceLibraryId={currentLibraryId}
          libraryMap={libraryMap}
          onClose={() => setCopyBookIds(null)}
          onCompleted={(moved) => {
            pushToast(
              moved ? 'Libros movidos a la biblioteca destino.' : 'Libros copiados a la biblioteca destino.',
              'success'
            );
            if (moved) void reloadBooks({ refreshTags: true });
          }}
        />
      )}

      {deleteConfirmIds && deleteConfirmIds.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-5 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-500/15 text-rose-600">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold">
                  ¿Eliminar {deleteConfirmIds.length} libro{deleteConfirmIds.length > 1 ? 's' : ''}?
                </h3>
                <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                  Esta acción elimina el registro y los archivos de la biblioteca activa de Calibre.
                </p>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2 text-xs">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteConfirmIds(null)}
                className="rounded-lg border border-[var(--surface-border)] px-4 py-1.5 font-medium hover:bg-[var(--surface-subtle)]"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-1.5 font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Sí, eliminar
              </button>
            </div>
          </div>
        </div>
      )}

      {showSettings && (
        <ConnectionSettingsModal
          status={systemStatus}
          onClose={() => setShowSettings(false)}
          onUpdated={(st) => {
            setSystemStatus(st);
            if (st.connected) {
              pushToast('Conexión con Calibre actualizada.', 'success');
              void bootstrap();
            }
          }}
        />
      )}

      {/* Official Embedded Calibre Web Reader */}
      {readerState && metadata[String(readerState.bookId)] && currentLibraryId && (
        <ReaderOverlay
          bookId={readerState.bookId}
          book={metadata[String(readerState.bookId)]}
          initialFormat={readerState.fmt}
          libraryId={currentLibraryId}
          readerBaseUrl={systemStatus?.readerBaseUrl || '/calibre'}
          onClose={() => setReaderState(null)}
        />
      )}

      {/* Toast Notifications */}
      <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto rounded-xl border px-3.5 py-2 text-xs font-medium shadow-lg backdrop-blur ${
              t.tone === 'error'
                ? 'border-rose-500/40 bg-rose-950/90 text-rose-100'
                : t.tone === 'success'
                  ? 'border-emerald-500/40 bg-emerald-950/90 text-emerald-100'
                  : 'border-[var(--surface-border)] bg-[var(--surface-card)]/95 text-[var(--ink-primary)]'
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
}
