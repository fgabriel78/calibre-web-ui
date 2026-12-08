import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, BookOpen, Columns3, Pencil, Star } from 'lucide-react';
import type { BookMetadata, FieldMetadata } from '../types/calibre';
import {
  formatBytes,
  formatCalibreDate,
  formatPubYear,
  formatSeriesIndex,
  getBookFormats,
  getPreferredReadFormat,
  getTotalBookSize,
  ratingToStars,
} from '../utils/format';

interface BookTableProps {
  bookIds: number[];
  metadata: Record<string, BookMetadata>;
  fieldMetadata: Record<string, FieldMetadata>;
  activeBookId: number | null;
  selectedIds: Set<number>;
  sortValue: string;
  writable: boolean;
  dense?: boolean;
  onSortChange: (sort: string) => void;
  onSelectBook: (bookId: number, multi: boolean, range?: boolean) => void;
  onToggleSelectAll: () => void;
  onReadBook: (bookId: number, fmt?: string) => void;
  onEditBook: (bookId: number) => void;
}

const DEFAULT_COLUMNS = ['title', 'authors', 'series', 'rating', 'tags', 'formats', 'size', 'pubdate', 'timestamp'];

export function BookTable({
  bookIds,
  metadata,
  fieldMetadata,
  activeBookId,
  selectedIds,
  sortValue,
  writable,
  dense = false,
  onSortChange,
  onSelectBook,
  onToggleSelectAll,
  onReadBook,
  onEditBook,
}: BookTableProps) {
  const [visibleCols, setVisibleCols] = useState<string[]>(DEFAULT_COLUMNS);
  const [showColPicker, setShowColPicker] = useState(false);

  const [sortField, sortDir] = sortValue.split('.');

  const customColumns = useMemo(() => {
    return Object.entries(fieldMetadata)
      .filter(([, fm]) => fm.is_custom && fm.datatype !== 'comments')
      .map(([key, fm]) => ({ key, label: fm.name || key }));
  }, [fieldMetadata]);

  const allColumnOptions = useMemo(() => {
    const standard = [
      { key: 'title', label: 'Título', sortable: true },
      { key: 'authors', label: 'Autores', sortable: true },
      { key: 'series', label: 'Serie', sortable: true },
      { key: 'rating', label: 'Valoración', sortable: true },
      { key: 'tags', label: 'Etiquetas', sortable: true },
      { key: 'publisher', label: 'Editorial', sortable: true },
      { key: 'formats', label: 'Formatos', sortable: false },
      { key: 'size', label: 'Tamaño', sortable: true },
      { key: 'languages', label: 'Idioma', sortable: true },
      { key: 'pubdate', label: 'Publicado', sortable: true },
      { key: 'timestamp', label: 'Añadido', sortable: true },
    ];
    return [
      ...standard,
      ...customColumns.map((c) => ({ key: c.key, label: c.label, sortable: true })),
    ];
  }, [customColumns]);

  const activeColumns = useMemo(
    () => allColumnOptions.filter((c) => visibleCols.includes(c.key)),
    [allColumnOptions, visibleCols]
  );

  const handleHeaderSort = (colKey: string, sortable: boolean) => {
    if (!sortable) return;
    // Calibre uses _customname for custom columns in sort query param
    const apiKey = colKey.startsWith('#') ? `_${colKey.slice(1)}` : colKey;
    const isSame = sortField === apiKey || sortField === colKey;
    const nextDir = isSame && sortDir === 'asc' ? 'desc' : 'asc';
    onSortChange(`${apiKey}.${nextDir}`);
  };

  const toggleColumn = (key: string) => {
    setVisibleCols((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const renderCell = (book: BookMetadata, colKey: string) => {
    if (colKey.startsWith('#')) {
      const val = book.user_metadata?.[colKey]?.['#value#'];
      if (val === null || val === undefined || val === '') return <span className="text-[var(--ink-secondary)]/50">—</span>;
      if (typeof val === 'boolean') return val ? 'Sí' : 'No';
      if (Array.isArray(val)) return val.join(', ');
      return String(val);
    }

    switch (colKey) {
      case 'title':
        return <span className="font-medium text-[var(--ink-primary)]">{book.title}</span>;
      case 'authors':
        return <span className="text-[var(--ink-secondary)]">{(book.authors || []).join(', ') || '—'}</span>;
      case 'series':
        return book.series ? (
          <span className="text-[var(--ink-secondary)]">
            {book.series}
            {book.series_index != null ? ` [${formatSeriesIndex(book.series_index)}]` : ''}
          </span>
        ) : (
          <span className="text-[var(--ink-secondary)]/40">—</span>
        );
      case 'rating': {
        const stars = ratingToStars(book.rating);
        if (!stars) return <span className="text-[var(--ink-secondary)]/40">—</span>;
        return (
          <span className="inline-flex items-center gap-0.5 text-amber-500">
            {Array.from({ length: Math.round(stars) }).map((_, i) => (
              <Star key={i} className="h-3 w-3 fill-current" />
            ))}
          </span>
        );
      }
      case 'tags':
        return book.tags && book.tags.length > 0 ? (
          <div className="flex max-w-[220px] flex-wrap gap-1">
            {book.tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="rounded bg-[var(--surface-subtle)] px-1.5 py-0.5 text-[10px] text-[var(--ink-secondary)]"
              >
                {tag}
              </span>
            ))}
            {book.tags.length > 3 && (
              <span className="text-[10px] text-[var(--ink-secondary)]">+{book.tags.length - 3}</span>
            )}
          </div>
        ) : (
          <span className="text-[var(--ink-secondary)]/40">—</span>
        );
      case 'publisher':
        return <span className="text-[var(--ink-secondary)]">{book.publisher || '—'}</span>;
      case 'formats': {
        const fmts = getBookFormats(book);
        return (
          <div className="flex flex-wrap gap-1">
            {fmts.map((f) => (
              <span
                key={f}
                className="rounded border border-[var(--surface-border)] bg-[var(--surface-bg)] px-1.5 py-0.5 font-mono text-[10px] font-medium"
              >
                {f}
              </span>
            ))}
          </div>
        );
      }
      case 'size':
        return <span className="tabular-nums text-[var(--ink-secondary)]">{formatBytes(getTotalBookSize(book))}</span>;
      case 'languages':
        return (
          <span className="uppercase text-[var(--ink-secondary)]">
            {(book.languages || []).join(', ') || '—'}
          </span>
        );
      case 'pubdate':
        return <span className="tabular-nums text-[var(--ink-secondary)]">{formatPubYear(book.pubdate)}</span>;
      case 'timestamp':
        return <span className="tabular-nums text-[var(--ink-secondary)]">{formatCalibreDate(book.timestamp)}</span>;
      default:
        return '—';
    }
  };

  const allSelected = bookIds.length > 0 && bookIds.every((id) => selectedIds.has(id));
  const rowPad = dense ? 'py-1.5' : 'py-2.5';

  return (
    <div className="relative flex h-full flex-col">
      {/* Column Picker Floating Button */}
      <div className="flex items-center justify-end border-b border-[var(--surface-border)] bg-[var(--surface-subtle)]/40 px-3 py-1">
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowColPicker((s) => !s)}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--surface-border)] bg-[var(--surface-card)] px-2 py-1 text-[11px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          >
            <Columns3 className="h-3.5 w-3.5" />
            Columnas ({activeColumns.length})
          </button>

          {showColPicker && (
            <div className="absolute right-0 top-8 z-30 w-56 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-2 shadow-xl">
              <div className="mb-1.5 px-1 text-[11px] font-semibold text-[var(--ink-secondary)]">
                Columnas visibles
              </div>
              <div className="max-h-64 space-y-1 overflow-y-auto">
                {allColumnOptions.map((col) => (
                  <label
                    key={col.key}
                    className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-xs hover:bg-[var(--surface-subtle)]"
                  >
                    <input
                      type="checkbox"
                      checked={visibleCols.includes(col.key)}
                      onChange={() => toggleColumn(col.key)}
                      className="accent-amber-600"
                    />
                    <span className="truncate">{col.label}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead className="sticky top-0 z-10 border-b border-[var(--surface-border)] bg-[var(--surface-subtle)] text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-secondary)]">
            <tr>
              <th className="w-9 px-3 py-2">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={onToggleSelectAll}
                  aria-label="Seleccionar todos los libros visibles"
                  className="accent-amber-600"
                />
              </th>
              {activeColumns.map((col) => {
                const apiKey = col.key.startsWith('#') ? `_${col.key.slice(1)}` : col.key;
                const isSorted = sortField === apiKey || sortField === col.key;
                return (
                  <th
                    key={col.key}
                    onClick={() => handleHeaderSort(col.key, col.sortable)}
                    className={`whitespace-nowrap px-3 py-2 ${
                      col.sortable ? 'cursor-pointer select-none hover:text-[var(--ink-primary)]' : ''
                    }`}
                  >
                    <span className="inline-flex items-center gap-1">
                      {col.label}
                      {isSorted &&
                        (sortDir === 'desc' ? (
                          <ArrowDown className="h-3 w-3 text-amber-600" />
                        ) : (
                          <ArrowUp className="h-3 w-3 text-amber-600" />
                        ))}
                    </span>
                  </th>
                );
              })}
              <th className="w-20 px-3 py-2 text-right">Acciones</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[var(--surface-border)]/70">
            {bookIds.map((bookId) => {
              const book = metadata[String(bookId)];
              if (!book) return null;
              const isActive = activeBookId === bookId;
              const isSelected = selectedIds.has(bookId);
              const preferredFmt = getPreferredReadFormat(book);

              return (
                <tr
                  key={bookId}
                  onClick={(e) => onSelectBook(bookId, e.ctrlKey || e.metaKey, e.shiftKey)}
                  onDoubleClick={() => {
                    if (preferredFmt) onReadBook(bookId, preferredFmt);
                  }}
                  className={`cursor-pointer transition ${
                    isActive
                      ? 'bg-amber-500/15'
                      : isSelected
                        ? 'bg-amber-500/8'
                        : 'hover:bg-[var(--surface-subtle)]/70'
                  }`}
                >
                  <td
                    className={`px-3 ${rowPad}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectBook(bookId, true);
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => undefined}
                      aria-label={`Seleccionar ${book.title}`}
                      className="accent-amber-600"
                    />
                  </td>
                  {activeColumns.map((col) => (
                    <td key={col.key} className={`max-w-[280px] truncate px-3 ${rowPad}`}>
                      {renderCell(book, col.key)}
                    </td>
                  ))}
                  <td className={`px-3 ${rowPad} text-right`}>
                    <div className="inline-flex items-center gap-1">
                      {preferredFmt && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onReadBook(bookId, preferredFmt);
                          }}
                          title={`Leer (${preferredFmt})`}
                          className="rounded p-1 text-amber-700 hover:bg-amber-500/15 dark:text-amber-400"
                        >
                          <BookOpen className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {writable && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditBook(bookId);
                          }}
                          title="Editar metadatos"
                          className="rounded p-1 text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
