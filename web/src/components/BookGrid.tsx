import { BookOpen, Check, Pencil, RefreshCw, Star } from 'lucide-react';
import { getThumbUrl } from '../api/calibreClient';
import type { BookMetadata } from '../types/calibre';
import { formatSeriesIndex, getBookFormats, getPreferredReadFormat, ratingToStars } from '../utils/format';

interface BookGridProps {
  bookIds: number[];
  metadata: Record<string, BookMetadata>;
  libraryId: string;
  activeBookId: number | null;
  selectedIds: Set<number>;
  coverVersion: Record<number, number>;
  writable: boolean;
  onSelectBook: (bookId: number, multi: boolean) => void;
  onReadBook: (bookId: number, fmt?: string) => void;
  onEditBook: (bookId: number) => void;
  onConvertBook: (bookId: number) => void;
}

export function BookGrid({
  bookIds,
  metadata,
  libraryId,
  activeBookId,
  selectedIds,
  coverVersion,
  writable,
  onSelectBook,
  onReadBook,
  onEditBook,
  onConvertBook,
}: BookGridProps) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(168px,1fr))] gap-4 p-4">
      {bookIds.map((bookId) => {
        const book = metadata[String(bookId)];
        if (!book) return null;
        const isActive = activeBookId === bookId;
        const isSelected = selectedIds.has(bookId);
        const formats = getBookFormats(book);
        const preferredFmt = getPreferredReadFormat(book);
        const stars = ratingToStars(book.rating);

        return (
          <div
            key={bookId}
            onClick={(e) => onSelectBook(bookId, e.ctrlKey || e.metaKey)}
            onDoubleClick={() => {
              if (preferredFmt) onReadBook(bookId, preferredFmt);
            }}
            className={`group relative flex cursor-pointer flex-col overflow-hidden rounded-xl border bg-[var(--surface-card)] transition-all duration-150 ${
              isActive
                ? 'border-amber-600 ring-2 ring-amber-600/25 shadow-md'
                : isSelected
                  ? 'border-amber-500/70 bg-amber-500/5'
                  : 'border-[var(--surface-border)] hover:-translate-y-0.5 hover:border-amber-600/50 hover:shadow-md'
            }`}
          >
            {/* Cover */}
            <div className="relative aspect-[2/3] w-full overflow-hidden bg-[var(--surface-subtle)]">
              {/* Fallback title behind cover (only visible if cover fails to load) */}
              <div className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center p-4 text-center text-xs font-medium text-[var(--ink-secondary)]">
                {book.title}
              </div>

              <img
                src={getThumbUrl(bookId, libraryId, '340x510', coverVersion[bookId])}
                alt={book.title}
                loading="lazy"
                className="relative z-[1] h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                }}
              />

              {/* Selection Checkbox */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectBook(bookId, true);
                }}
                aria-label={`Seleccionar ${book.title}`}
                className={`absolute left-2 top-2 z-10 flex h-6 w-6 items-center justify-center rounded-md border transition ${
                  isSelected
                    ? 'border-amber-600 bg-amber-600 text-white opacity-100'
                    : 'border-white/70 bg-black/45 text-white opacity-0 backdrop-blur-xs group-hover:opacity-100'
                }`}
              >
                {isSelected && <Check className="h-3.5 w-3.5" />}
              </button>

              {/* Format Pill */}
              {formats.length > 0 && (
                <div className="absolute right-2 top-2 z-10 flex gap-1">
                  <span className="rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-white backdrop-blur-xs">
                    {formats[0]}
                    {formats.length > 1 ? ` +${formats.length - 1}` : ''}
                  </span>
                </div>
              )}

              {/* Hover Quick Actions */}
              <div className="absolute inset-x-0 bottom-0 z-10 flex items-center justify-center gap-1.5 bg-gradient-to-t from-black/85 via-black/50 to-transparent px-2 pb-2.5 pt-8 opacity-0 transition group-hover:opacity-100">
                {preferredFmt && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onReadBook(bookId, preferredFmt);
                    }}
                    className="inline-flex items-center gap-1 rounded-md bg-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white shadow hover:bg-amber-500"
                  >
                    <BookOpen className="h-3 w-3" />
                    Leer
                  </button>
                )}
                {writable && (
                  <>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditBook(bookId);
                      }}
                      title="Editar metadatos"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-white/90 text-stone-900 shadow hover:bg-white"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    {formats.length > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onConvertBook(bookId);
                        }}
                        title="Convertir formato"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-white/90 text-stone-900 shadow hover:bg-white"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Info Footer */}
            <div className="flex flex-1 flex-col justify-between gap-1 p-2.5">
              <div>
                <h3 className="line-clamp-2 text-xs font-semibold leading-snug text-[var(--ink-primary)]">
                  {book.title}
                </h3>
                <p className="mt-0.5 truncate text-[11px] text-[var(--ink-secondary)]">
                  {(book.authors || []).join(', ') || 'Autor desconocido'}
                </p>
              </div>

              <div className="mt-1 flex items-center justify-between gap-1 text-[10px] text-[var(--ink-secondary)]">
                {book.series ? (
                  <span className="truncate rounded bg-[var(--surface-subtle)] px-1.5 py-0.5 font-medium">
                    {book.series}
                    {book.series_index != null ? ` #${formatSeriesIndex(book.series_index)}` : ''}
                  </span>
                ) : (
                  <span />
                )}

                {stars > 0 && (
                  <span className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-amber-600 dark:text-amber-400">
                    <Star className="h-3 w-3 fill-current" />
                    {stars % 1 === 0 ? stars : stars.toFixed(1)}
                  </span>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
