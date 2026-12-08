import {
  BookOpen,
  Download,
  DownloadCloud,
  ExternalLink,
  FolderOutput,
  Pencil,
  RefreshCw,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { getCoverUrl, getFormatDownloadUrl } from '../api/calibreClient';
import type { BookMetadata, FieldMetadata } from '../types/calibre';
import {
  buildFieldSearch,
  formatBytes,
  formatCalibreDate,
  formatSeriesIndex,
  getBookFormats,
  getBookFormatSize,
  getPreferredReadFormat,
  identifierUrl,
  ratingToStars,
  sanitizeHtml,
} from '../utils/format';

interface BookDetailsPaneProps {
  book: BookMetadata | null;
  bookId: number | null;
  libraryId: string;
  fieldMetadata: Record<string, FieldMetadata>;
  coverVersion?: number;
  writable: boolean;
  hasMultipleLibraries: boolean;
  onClose?: () => void;
  onSearchFilter: (query: string) => void;
  onRead: (bookId: number, fmt: string) => void;
  onEdit: (bookId: number) => void;
  onDownloadMetadata: (bookId: number) => void;
  onConvert: (bookId: number) => void;
  onCopyToLibrary: (bookId: number) => void;
  onDelete: (bookId: number) => void;
}

export function BookDetailsPane({
  book,
  bookId,
  libraryId,
  fieldMetadata,
  coverVersion,
  writable,
  hasMultipleLibraries,
  onClose,
  onSearchFilter,
  onRead,
  onEdit,
  onDownloadMetadata,
  onConvert,
  onCopyToLibrary,
  onDelete,
}: BookDetailsPaneProps) {
  if (!book || bookId === null) {
    return (
      <aside className="flex h-full w-full flex-col items-center justify-center border-l border-[var(--surface-border)] bg-[var(--surface-card)] p-6 text-center text-xs text-[var(--ink-secondary)]">
        <BookOpen className="mb-2 h-8 w-8 opacity-30" />
        <p className="font-medium text-[var(--ink-primary)]">Detalles del libro</p>
        <p className="mt-1">Selecciona un libro para ver su ficha, formatos y acciones.</p>
      </aside>
    );
  }

  const formats = getBookFormats(book);
  const preferredFmt = getPreferredReadFormat(book);
  const stars = ratingToStars(book.rating);
  const safeComments = sanitizeHtml(book.comments);
  const identifiers = Object.entries(book.identifiers || {});
  const customEntries = Object.entries(book.user_metadata || {}).filter(([, entry]) => {
    const val = entry['#value#'];
    return val !== null && val !== undefined && val !== '' && !(Array.isArray(val) && val.length === 0);
  });

  return (
    <aside className="flex h-full w-full flex-col border-l border-[var(--surface-border)] bg-[var(--surface-card)]">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--surface-border)] px-4 py-2.5">
        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
          Detalles #{bookId}
        </span>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar panel de detalles"
            className="rounded-md p-1 text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {/* Cover + Primary CTA */}
        <div className="flex flex-col items-center text-center">
          <div className="relative mb-3 w-44 overflow-hidden rounded-xl border border-[var(--surface-border)] bg-[var(--surface-subtle)] shadow-md">
            <img
              src={getCoverUrl(bookId, libraryId, coverVersion)}
              alt={book.title}
              className="aspect-[2/3] w-full object-cover"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
          </div>

          <h2 className="text-base font-bold leading-snug text-[var(--ink-primary)]">{book.title}</h2>

          {/* Authors */}
          <div className="mt-1 flex flex-wrap justify-center gap-1 text-xs">
            {(book.authors || []).map((author) => (
              <button
                key={author}
                type="button"
                onClick={() => onSearchFilter(buildFieldSearch('authors', author))}
                className="font-medium text-amber-700 hover:underline dark:text-amber-400"
              >
                {author}
              </button>
            ))}
          </div>

          {/* Series */}
          {book.series && (
            <button
              type="button"
              onClick={() => onSearchFilter(buildFieldSearch('series', book.series!))}
              className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--ink-secondary)] hover:text-amber-700"
            >
              <span>{book.series}</span>
              {book.series_index != null && (
                <span className="font-semibold text-[var(--ink-primary)]">
                  #{formatSeriesIndex(book.series_index)}
                </span>
              )}
            </button>
          )}

          {/* Rating */}
          {stars > 0 && (
            <div className="mt-2 flex items-center gap-0.5 text-amber-500">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star
                  key={i}
                  className={`h-3.5 w-3.5 ${i < Math.round(stars) ? 'fill-current' : 'opacity-25'}`}
                />
              ))}
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-2 gap-2">
          {preferredFmt && (
            <button
              type="button"
              onClick={() => onRead(bookId, preferredFmt)}
              className="col-span-2 inline-flex items-center justify-center gap-2 rounded-lg bg-amber-700 px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-amber-800 dark:bg-amber-500 dark:text-stone-950 dark:hover:bg-amber-400"
            >
              <BookOpen className="h-4 w-4" />
              Leer ahora ({preferredFmt})
            </button>
          )}

          {writable && (
            <>
              <button
                type="button"
                onClick={() => onEdit(bookId)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-subtle)] px-2.5 py-1.5 text-xs font-medium hover:border-amber-600"
              >
                <Pencil className="h-3.5 w-3.5" />
                Editar
              </button>
              <button
                type="button"
                onClick={() => onDownloadMetadata(bookId)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-subtle)] px-2.5 py-1.5 text-xs font-medium hover:border-amber-600"
              >
                <DownloadCloud className="h-3.5 w-3.5" />
                Metadatos
              </button>
              <button
                type="button"
                onClick={() => onConvert(bookId)}
                disabled={formats.length === 0}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-subtle)] px-2.5 py-1.5 text-xs font-medium hover:border-amber-600 disabled:opacity-40"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Convertir
              </button>
              {hasMultipleLibraries ? (
                <button
                  type="button"
                  onClick={() => onCopyToLibrary(bookId)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-subtle)] px-2.5 py-1.5 text-xs font-medium hover:border-amber-600"
                >
                  <FolderOutput className="h-3.5 w-3.5" />
                  Copiar
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onDelete(bookId)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-500/20 dark:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Eliminar
                </button>
              )}
              {hasMultipleLibraries && (
                <button
                  type="button"
                  onClick={() => onDelete(bookId)}
                  className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-500/25 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-500/10 dark:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Eliminar de esta biblioteca
                </button>
              )}
            </>
          )}
        </div>

        {/* Formats List */}
        <div>
          <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
            Formatos ({formats.length})
          </h3>
          {formats.length === 0 ? (
            <p className="text-xs text-[var(--ink-secondary)]">Sin archivos de libro adjuntos.</p>
          ) : (
            <div className="space-y-1.5">
              {formats.map((fmt) => {
                const sz = getBookFormatSize(book, fmt);
                return (
                  <div
                    key={fmt}
                    className="flex items-center justify-between rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] px-2.5 py-1.5 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-amber-600/15 px-1.5 py-0.5 font-mono text-[11px] font-bold text-amber-800 dark:text-amber-300">
                        {fmt}
                      </span>
                      <span className="text-[11px] text-[var(--ink-secondary)]">{formatBytes(sz)}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onRead(bookId, fmt)}
                        className="rounded px-2 py-0.5 text-[11px] font-medium text-amber-700 hover:bg-amber-500/15 dark:text-amber-400"
                      >
                        Leer
                      </button>
                      <a
                        href={getFormatDownloadUrl(bookId, fmt, libraryId)}
                        download
                        title={`Descargar ${fmt}`}
                        className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
                      >
                        <Download className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Metadata Table */}
        <div className="space-y-2 border-t border-[var(--surface-border)] pt-3 text-xs">
          {book.publisher && (
            <MetaRow label="Editorial">
              <button
                type="button"
                onClick={() => onSearchFilter(buildFieldSearch('publisher', book.publisher!))}
                className="text-amber-700 hover:underline dark:text-amber-400"
              >
                {book.publisher}
              </button>
            </MetaRow>
          )}
          <MetaRow label="Publicado">{formatCalibreDate(book.pubdate)}</MetaRow>
          <MetaRow label="Añadido">{formatCalibreDate(book.timestamp)}</MetaRow>
          {book.languages && book.languages.length > 0 && (
            <MetaRow label="Idiomas">
              {book.languages
                .map((lc) => book.lang_names?.[lc] || lc.toUpperCase())
                .join(', ')}
            </MetaRow>
          )}

          {/* Identifiers */}
          {identifiers.length > 0 && (
            <MetaRow label="IDs">
              <div className="flex flex-wrap gap-1.5">
                {identifiers.map(([k, v]) => {
                  const href = identifierUrl(k, v);
                  return href ? (
                    <a
                      key={k}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 rounded bg-[var(--surface-subtle)] px-1.5 py-0.5 text-[11px] text-amber-700 hover:underline dark:text-amber-400"
                    >
                      {k}:{v}
                      <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  ) : (
                    <span
                      key={k}
                      className="rounded bg-[var(--surface-subtle)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--ink-secondary)]"
                    >
                      {k}:{v}
                    </span>
                  );
                })}
              </div>
            </MetaRow>
          )}

          {/* Tags */}
          {book.tags && book.tags.length > 0 && (
            <div>
              <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                Etiquetas
              </div>
              <div className="flex flex-wrap gap-1">
                {book.tags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => onSearchFilter(buildFieldSearch('tags', tag))}
                    className="rounded-full border border-[var(--surface-border)] bg-[var(--surface-subtle)] px-2 py-0.5 text-[11px] transition hover:border-amber-600 hover:text-amber-700"
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Custom Columns */}
          {customEntries.length > 0 && (
            <div className="space-y-1.5 border-t border-[var(--surface-border)] pt-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                Columnas personalizadas
              </div>
              {customEntries.map(([key, entry]) => {
                const label = fieldMetadata[key]?.name || entry.name || key;
                const val = entry['#value#'];
                const display =
                  typeof val === 'boolean'
                    ? val
                      ? 'Sí'
                      : 'No'
                    : Array.isArray(val)
                      ? val.join(', ')
                      : String(val);
                return (
                  <MetaRow key={key} label={label}>
                    <span>{display}</span>
                  </MetaRow>
                );
              })}
            </div>
          )}
        </div>

        {/* Comments / Synopsis */}
        {safeComments && (
          <div className="border-t border-[var(--surface-border)] pt-3">
            <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
              Sinopsis
            </h3>
            <div
              className="calibre-comments"
              dangerouslySetInnerHTML={{ __html: safeComments }}
            />
          </div>
        )}
      </div>
    </aside>
  );
}

function MetaRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="shrink-0 font-medium text-[var(--ink-secondary)]">{label}</span>
      <div className="text-right text-[var(--ink-primary)]">{children}</div>
    </div>
  );
}
