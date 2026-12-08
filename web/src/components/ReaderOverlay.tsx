import { useState } from 'react';
import { ArrowLeft, BookOpen, Download, ExternalLink } from 'lucide-react';
import { getCalibreReaderUrl, getFormatDownloadUrl } from '../api/calibreClient';
import type { BookMetadata } from '../types/calibre';
import { getBookFormats } from '../utils/format';

interface ReaderOverlayProps {
  bookId: number;
  book: BookMetadata;
  initialFormat: string;
  libraryId: string;
  readerBaseUrl: string;
  onClose: () => void;
}

export function ReaderOverlay({
  bookId,
  book,
  initialFormat,
  libraryId,
  readerBaseUrl,
  onClose,
}: ReaderOverlayProps) {
  const formats = getBookFormats(book);
  const [fmt, setFmt] = useState(initialFormat.toUpperCase());

  const isPdf = fmt === 'PDF';
  const iframeSrc = isPdf
    ? getFormatDownloadUrl(bookId, fmt, libraryId, true)
    : getCalibreReaderUrl(readerBaseUrl, bookId, fmt, libraryId);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-stone-950 text-stone-100">
      {/* Slim Reader Header */}
      <div className="flex items-center justify-between gap-3 border-b border-stone-800 bg-stone-900/95 px-3 py-2 text-xs">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-lg bg-stone-800 px-2.5 py-1.5 font-medium text-stone-100 hover:bg-stone-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Biblioteca
          </button>
          <BookOpen className="hidden h-4 w-4 shrink-0 text-amber-400 sm:block" />
          <div className="min-w-0">
            <div className="truncate font-semibold">{book.title}</div>
            <div className="truncate text-[11px] text-stone-400">
              {(book.authors || []).join(', ')}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {formats.length > 1 ? (
            <select
              value={fmt}
              onChange={(e) => setFmt(e.target.value)}
              aria-label="Formato de lectura"
              className="rounded-lg border border-stone-700 bg-stone-800 px-2 py-1 font-mono text-xs font-semibold text-amber-300 focus:outline-none"
            >
              {formats.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          ) : (
            <span className="rounded bg-stone-800 px-2 py-1 font-mono text-[11px] font-semibold text-amber-300">
              {fmt}
            </span>
          )}

          <a
            href={getFormatDownloadUrl(bookId, fmt, libraryId)}
            download
            className="inline-flex items-center gap-1 rounded-lg border border-stone-700 bg-stone-800 px-2.5 py-1.5 font-medium hover:bg-stone-700"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Descargar</span>
          </a>

          <a
            href={iframeSrc}
            target="_blank"
            rel="noopener noreferrer"
            title="Abrir visor en una pestaña nueva"
            className="inline-flex items-center gap-1 rounded-lg border border-stone-700 bg-stone-800 px-2.5 py-1.5 font-medium hover:bg-stone-700"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Pestaña nueva</span>
          </a>
        </div>
      </div>

      {/* Calibre Official Web Reader (or inline PDF) */}
      <div className="relative flex-1 bg-white">
        <iframe
          key={`${bookId}-${fmt}-${iframeSrc}`}
          src={iframeSrc}
          title={`Lector Calibre - ${book.title}`}
          className="h-full w-full border-0"
          allow="fullscreen"
        />
      </div>
    </div>
  );
}
