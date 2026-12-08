import { useEffect, useRef, useState } from 'react';
import { Check, DownloadCloud, Image as ImageIcon, Loader2, Search, X } from 'lucide-react';
import {
  getDownloadedCoverUrl,
  pollMetadataDownloadStatus,
  setBookFields,
  startCoverDownload,
  startMetadataDownload,
} from '../api/calibreClient';
import type { BookMetadata, DownloadedMetadataCandidate } from '../types/calibre';

interface DownloadMetadataModalProps {
  bookId: number;
  book: BookMetadata;
  libraryId: string;
  initialQuery?: {
    title?: string;
    authors?: string[];
    identifiers?: Record<string, string>;
    comments?: string;
  };
  loadedBookIds: number[];
  onClose: () => void;
  onApplied: (updated: Record<string, BookMetadata>, coverChanged: boolean) => void;
}

const APPLY_FIELDS: Array<{ key: keyof DownloadedMetadataCandidate; label: string }> = [
  { key: 'title', label: 'Título' },
  { key: 'authors', label: 'Autores' },
  { key: 'publisher', label: 'Editorial' },
  { key: 'pubdate', label: 'Fecha de publicación' },
  { key: 'series', label: 'Serie' },
  { key: 'rating', label: 'Valoración' },
  { key: 'tags', label: 'Etiquetas' },
  { key: 'languages', label: 'Idiomas' },
  { key: 'identifiers', label: 'Identificadores' },
  { key: 'comments', label: 'Sinopsis' },
];

export function DownloadMetadataModal({
  bookId,
  book,
  libraryId,
  initialQuery,
  loadedBookIds,
  onClose,
  onApplied,
}: DownloadMetadataModalProps) {
  const [queryTitle, setQueryTitle] = useState(initialQuery?.title ?? book.title ?? '');
  const [queryAuthors, setQueryAuthors] = useState(
    (initialQuery?.authors ?? book.authors ?? []).join(' & ')
  );
  const [queryIsbn, setQueryIsbn] = useState(
    initialQuery?.identifiers?.isbn ?? book.identifiers?.isbn ?? ''
  );

  const [metaJobId, setMetaJobId] = useState<number | null>(null);
  const [metaRunning, setMetaRunning] = useState(false);
  const [results, setResults] = useState<DownloadedMetadataCandidate[]>([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [checkedFields, setCheckedFields] = useState<Record<string, boolean>>({});
  const [metaLog, setMetaLog] = useState('');

  const [coverJobId, setCoverJobId] = useState<number | null>(null);
  const [coverRunning, setCoverRunning] = useState(false);
  const [covers, setCovers] = useState<Array<{ num: number; source: string; width: number; height: number }>>([]);
  const [selectedCoverNum, setSelectedCoverNum] = useState<number | null>(null);

  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeJobsRef = useRef<{ meta: number | null; cover: number | null }>({ meta: null, cover: null });

  // Clean up any running/open cover jobs on unmount so calibre-server cleans temp files
  useEffect(() => {
    return () => {
      const { meta, cover } = activeJobsRef.current;
      if (meta !== null) void pollMetadataDownloadStatus(meta, libraryId, true).catch(() => undefined);
      if (cover !== null) void pollMetadataDownloadStatus(cover, libraryId, true).catch(() => undefined);
    };
  }, [libraryId]);

  const buildPayload = () => {
    const authors = queryAuthors
      .split(/\s*&\s*|\s*;\s*/)
      .map((s) => s.trim())
      .filter(Boolean);
    const identifiers: Record<string, string> = { ...(initialQuery?.identifiers ?? book.identifiers ?? {}) };
    if (queryIsbn.trim()) identifiers.isbn = queryIsbn.trim();
    return {
      title: queryTitle.trim() || undefined,
      authors: authors.length > 0 ? authors : undefined,
      identifiers,
      comments: initialQuery?.comments ?? book.comments ?? '',
    };
  };

  const handleSearch = async () => {
    setError(null);
    setResults([]);
    setCovers([]);
    setSelectedCoverNum(null);
    setMetaRunning(true);
    setCoverRunning(false);

    try {
      const payload = buildPayload();
      const { job_id } = await startMetadataDownload(bookId, libraryId, payload);
      setMetaJobId(job_id);
      activeJobsRef.current.meta = job_id;

      // Poll until done
      while (true) {
        await new Promise((r) => setTimeout(r, 1200));
        const st = await pollMetadataDownloadStatus(job_id, libraryId);
        if (!st.running) {
          activeJobsRef.current.meta = null;
          setMetaRunning(false);
          setMetaLog(st.log || st.traceback || '');
          if (st.ok && st.results && st.results.length > 0) {
            setResults(st.results);
            setSelectedIdx(0);
            const ignored = new Set(st.ignore_fields || []);
            const first = st.results[0];
            const initialChecked: Record<string, boolean> = {};
            for (const f of APPLY_FIELDS) {
              initialChecked[f.key] = Boolean(first[f.key] !== undefined && !ignored.has(f.key));
            }
            setCheckedFields(initialChecked);

            // Start cover download using metadata_download_id caches!
            void runCoverSearch(job_id);
          } else if (st.ok) {
            setError('No se encontraron coincidencias en las fuentes de metadatos de Calibre.');
          } else {
            setError(st.traceback || 'La descarga de metadatos falló.');
          }
          break;
        }
      }
    } catch (err) {
      setMetaRunning(false);
      setError(err instanceof Error ? err.message : 'Error descargando metadatos');
    }
  };

  const runCoverSearch = async (metadataDownloadId?: number) => {
    setCoverRunning(true);
    try {
      const payload = buildPayload();
      const { job_id } = await startCoverDownload(bookId, libraryId, {
        title: payload.title,
        authors: payload.authors,
        identifiers: payload.identifiers,
        metadata_download_id: metadataDownloadId,
      });
      setCoverJobId(job_id);
      activeJobsRef.current.cover = job_id;

      while (true) {
        await new Promise((r) => setTimeout(r, 1200));
        const st = await pollMetadataDownloadStatus(job_id, libraryId);
        if (st.covers) setCovers(st.covers);
        if (!st.running) {
          setCoverRunning(false);
          break;
        }
      }
    } catch {
      setCoverRunning(false);
    }
  };

  const selectedCandidate = results[selectedIdx] || null;

  const handleApply = async () => {
    if (!selectedCandidate && selectedCoverNum === null) return;
    setApplying(true);
    setError(null);
    try {
      const changes: Record<string, unknown> = {};
      if (selectedCandidate) {
        for (const f of APPLY_FIELDS) {
          if (!checkedFields[f.key]) continue;
          const val = selectedCandidate[f.key];
          if (val === undefined) continue;
          if (f.key === 'pubdate' && typeof val === 'string') {
            changes.pubdate = `${val}T12:00:00+00:00`;
          } else if (f.key === 'series') {
            changes.series = val;
            if (selectedCandidate.series_index !== undefined) {
              changes.series_index = selectedCandidate.series_index;
            }
          } else if (f.key === 'identifiers' && typeof val === 'object' && val !== null) {
            changes.identifiers = { ...(book.identifiers || {}), ...(val as Record<string, string>) };
          } else {
            changes[f.key] = val;
          }
        }
      }

      if (selectedCoverNum !== null && coverJobId !== null) {
        const res = await fetch(getDownloadedCoverUrl(coverJobId, selectedCoverNum, libraryId));
        if (res.ok) {
          const blob = await res.blob();
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const r = new FileReader();
            r.onload = () => resolve(String(r.result));
            r.onerror = () => reject(r.error);
            r.readAsDataURL(blob);
          });
          changes.cover = dataUrl;
        }
      }

      const updated = await setBookFields(bookId, libraryId, changes, loadedBookIds);
      onApplied(updated, selectedCoverNum !== null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error aplicando metadatos');
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--surface-border)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <DownloadCloud className="h-4 w-4 text-amber-600" />
            <div>
              <h2 className="text-base font-bold">Descargar metadatos y portadas</h2>
              <p className="text-xs text-[var(--ink-secondary)]">
                Usa directamente los plugins de fuentes online de Calibre
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Query Bar */}
        <div className="grid grid-cols-1 gap-2 border-b border-[var(--surface-border)] bg-[var(--surface-subtle)]/50 p-4 sm:grid-cols-12">
          <input
            type="text"
            value={queryTitle}
            onChange={(e) => setQueryTitle(e.target.value)}
            placeholder="Título"
            className="rounded-lg border border-[var(--surface-border)] bg-[var(--surface-card)] px-3 py-1.5 text-xs focus:border-amber-600 focus:outline-none sm:col-span-4"
          />
          <input
            type="text"
            value={queryAuthors}
            onChange={(e) => setQueryAuthors(e.target.value)}
            placeholder="Autores"
            className="rounded-lg border border-[var(--surface-border)] bg-[var(--surface-card)] px-3 py-1.5 text-xs focus:border-amber-600 focus:outline-none sm:col-span-3"
          />
          <input
            type="text"
            value={queryIsbn}
            onChange={(e) => setQueryIsbn(e.target.value)}
            placeholder="ISBN (opcional)"
            className="rounded-lg border border-[var(--surface-border)] bg-[var(--surface-card)] px-3 py-1.5 text-xs focus:border-amber-600 focus:outline-none sm:col-span-2"
          />
          <button
            type="button"
            disabled={metaRunning}
            onClick={() => void handleSearch()}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800 disabled:opacity-50 dark:bg-amber-500 dark:text-stone-950 sm:col-span-3"
          >
            {metaRunning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
            {metaRunning ? 'Buscando…' : 'Buscar en Calibre'}
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          {metaRunning && (
            <div className="flex flex-col items-center justify-center py-10 text-center text-xs text-[var(--ink-secondary)]">
              <Loader2 className="mb-3 h-8 w-8 animate-spin text-amber-600" />
              <p className="font-medium text-[var(--ink-primary)]">
                Consultando proveedores de metadatos de Calibre…
              </p>
              <p className="mt-1">Job #{metaJobId} — Esto suele tardar entre 5 y 20 segundos.</p>
            </div>
          )}

          {!metaRunning && results.length === 0 && !error && (
            <div className="flex flex-col items-center justify-center py-10 text-center text-xs text-[var(--ink-secondary)]">
              <DownloadCloud className="mb-2 h-8 w-8 opacity-30" />
              <p>Pulsa &quot;Buscar en Calibre&quot; para consultar fuentes online o solo portadas.</p>
              <button
                type="button"
                onClick={() => void runCoverSearch()}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-subtle)] px-3 py-1.5 text-xs font-medium hover:border-amber-600"
              >
                <ImageIcon className="h-3.5 w-3.5" />
                Buscar solo portadas
              </button>
            </div>
          )}

          {/* Candidate Picker + Diff Table */}
          {results.length > 0 && selectedCandidate && (
            <div className="space-y-3">
              {results.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-semibold text-[var(--ink-secondary)]">Coincidencias:</span>
                  {results.map((cand, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSelectedIdx(idx)}
                      className={`rounded-lg border px-2.5 py-1 text-xs transition ${
                        idx === selectedIdx
                          ? 'border-amber-600 bg-amber-500/15 font-semibold text-amber-800 dark:text-amber-300'
                          : 'border-[var(--surface-border)] bg-[var(--surface-subtle)]'
                      }`}
                    >
                      #{idx + 1}: {cand.title || 'Sin título'}
                    </button>
                  ))}
                </div>
              )}

              <div className="overflow-hidden rounded-xl border border-[var(--surface-border)]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[var(--surface-subtle)] text-[11px] uppercase text-[var(--ink-secondary)]">
                    <tr>
                      <th className="w-8 px-3 py-2">Usar</th>
                      <th className="w-32 px-3 py-2">Campo</th>
                      <th className="px-3 py-2">Valor descargado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--surface-border)]">
                    {APPLY_FIELDS.map(({ key, label }) => {
                      const val = selectedCandidate[key];
                      if (val === undefined) return null;
                      const formatted = Array.isArray(val)
                        ? val.join(', ')
                        : typeof val === 'object' && val !== null
                          ? Object.entries(val)
                              .map(([k, v]) => `${k}:${v}`)
                              .join(', ')
                          : key === 'comments'
                            ? String(val).replace(/<[^>]+>/g, ' ').slice(0, 220) + '…'
                            : String(val);

                      return (
                        <tr key={key} className="hover:bg-[var(--surface-subtle)]/40">
                          <td className="px-3 py-2">
                            <input
                              type="checkbox"
                              checked={Boolean(checkedFields[key])}
                              onChange={() =>
                                setCheckedFields((prev) => ({ ...prev, [key]: !prev[key] }))
                              }
                              className="accent-amber-600"
                            />
                          </td>
                          <td className="px-3 py-2 font-semibold text-[var(--ink-secondary)]">{label}</td>
                          <td className="px-3 py-2 text-[var(--ink-primary)]">{formatted}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Downloaded Covers */}
          {(coverRunning || covers.length > 0) && coverJobId !== null && (
            <div className="space-y-2 border-t border-[var(--surface-border)] pt-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                  Portadas descargadas ({covers.length})
                </h3>
                {coverRunning && (
                  <span className="inline-flex items-center gap-1 text-xs text-amber-700 dark:text-amber-400">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Descargando portadas…
                  </span>
                )}
              </div>

              <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
                {covers.map((c) => {
                  const chosen = selectedCoverNum === c.num;
                  return (
                    <button
                      key={c.num}
                      type="button"
                      onClick={() => setSelectedCoverNum(chosen ? null : c.num)}
                      className={`group relative overflow-hidden rounded-xl border text-left transition ${
                        chosen
                          ? 'border-amber-600 ring-2 ring-amber-600/40'
                          : 'border-[var(--surface-border)] hover:border-amber-600/60'
                      }`}
                    >
                      <img
                        src={getDownloadedCoverUrl(coverJobId, c.num, libraryId)}
                        alt={c.source}
                        className="aspect-[2/3] w-full object-cover"
                      />
                      {chosen && (
                        <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-amber-600 text-white shadow">
                          <Check className="h-3 w-3" />
                        </span>
                      )}
                      <div className="bg-[var(--surface-subtle)] px-2 py-1 text-[10px]">
                        <div className="truncate font-semibold">{c.source}</div>
                        <div className="text-[var(--ink-secondary)]">
                          {c.width} × {c.height}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {metaLog && (
            <details className="rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] p-2.5 text-xs">
              <summary className="cursor-pointer font-medium text-[var(--ink-secondary)]">
                Ver registro de descarga de Calibre
              </summary>
              <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap font-mono text-[11px] text-[var(--ink-secondary)]">
                {metaLog}
              </pre>
            </details>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-[var(--surface-border)] bg-[var(--surface-subtle)]/60 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[var(--surface-border)] px-4 py-1.5 text-xs font-medium hover:bg-[var(--surface-card)]"
          >
            Cerrar
          </button>
          <button
            type="button"
            disabled={applying || (!selectedCandidate && selectedCoverNum === null)}
            onClick={() => void handleApply()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-amber-800 disabled:opacity-45 dark:bg-amber-500 dark:text-stone-950"
          >
            {applying ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
            Aplicar seleccionados
          </button>
        </div>
      </div>
    </div>
  );
}
