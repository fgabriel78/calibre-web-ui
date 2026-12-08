import { useState } from 'react';
import { AlertTriangle, CheckCircle2, FileUp, Loader2, Upload, X } from 'lucide-react';
import { addBookFile } from '../api/calibreClient';
import { formatBytes } from '../utils/format';

interface UploadBooksModalProps {
  libraryId: string;
  libraryName: string;
  onClose: () => void;
  onUploaded: (addedBookIds: number[]) => void;
}

interface UploadItem {
  id: string;
  file: File;
  status: 'pending' | 'uploading' | 'done' | 'duplicate' | 'error';
  bookId?: number;
  message?: string;
}

export function UploadBooksModal({
  libraryId,
  libraryName,
  onClose,
  onUploaded,
}: UploadBooksModalProps) {
  const [items, setItems] = useState<UploadItem[]>([]);
  const [allowDuplicates, setAllowDuplicates] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);

  const enqueueFiles = (files: FileList | File[]) => {
    const arr = Array.from(files).map((file, idx) => ({
      id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
      file,
      status: 'pending' as const,
    }));
    setItems((prev) => [...prev, ...arr]);
  };

  const handleUploadAll = async () => {
    const pending = items.filter((i) => i.status === 'pending' || i.status === 'error');
    if (pending.length === 0) return;

    setUploading(true);
    const addedIds: number[] = [];

    for (const item of pending) {
      setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, status: 'uploading', message: undefined } : x)));
      try {
        const res = await addBookFile(item.file, libraryId, allowDuplicates, item.id);
        if (res.book_id) {
          addedIds.push(res.book_id);
          setItems((prev) =>
            prev.map((x) =>
              x.id === item.id
                ? { ...x, status: 'done', bookId: res.book_id, message: `${res.title || item.file.name} (#${res.book_id})` }
                : x
            )
          );
        } else if (res.duplicates && res.duplicates.length > 0) {
          setItems((prev) =>
            prev.map((x) =>
              x.id === item.id
                ? {
                    ...x,
                    status: 'duplicate',
                    message: `Duplicado detectado: ${res.duplicates!.map((d) => d.title).join(', ')}`,
                  }
                : x
            )
          );
        }
      } catch (err) {
        setItems((prev) =>
          prev.map((x) =>
            x.id === item.id
              ? { ...x, status: 'error', message: err instanceof Error ? err.message : 'Error subiendo archivo' }
              : x
          )
        );
      }
    }

    setUploading(false);
    if (addedIds.length > 0) {
      onUploaded(addedIds);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--surface-border)] px-5 py-3.5">
          <div>
            <h2 className="text-base font-bold">Añadir libros</h2>
            <p className="text-xs text-[var(--ink-secondary)]">Biblioteca destino: {libraryName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          {/* Dropzone */}
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              if (e.dataTransfer.files.length > 0) enqueueFiles(e.dataTransfer.files);
            }}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition ${
              dragging
                ? 'border-amber-600 bg-amber-500/10'
                : 'border-[var(--surface-border)] bg-[var(--surface-bg)] hover:border-amber-600/60'
            }`}
          >
            <FileUp className="mb-2 h-8 w-8 text-amber-600" />
            <p className="font-semibold text-[var(--ink-primary)]">
              Arrastra tus ebooks aquí o haz clic para seleccionarlos
            </p>
            <p className="mt-1 text-[11px] text-[var(--ink-secondary)]">
              EPUB, PDF, AZW3, MOBI, CBZ, CBR, DOCX, FB2, TXT… Calibre extraerá metadatos y portada automáticamente.
            </p>
            <input
              type="file"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) enqueueFiles(e.target.files);
              }}
            />
          </label>

          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={allowDuplicates}
              onChange={(e) => setAllowDuplicates(e.target.checked)}
              className="accent-amber-600"
            />
            <span>Permitir añadir duplicados si ya existe un libro con el mismo título y autor</span>
          </label>

          {items.length > 0 && (
            <div className="space-y-1.5">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{item.file.name}</div>
                    <div className="text-[11px] text-[var(--ink-secondary)]">
                      {formatBytes(item.file.size)}
                      {item.message ? ` · ${item.message}` : ''}
                    </div>
                  </div>
                  <div className="shrink-0">
                    {item.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => setItems((prev) => prev.filter((x) => x.id !== item.id))}
                        className="text-[var(--ink-secondary)] hover:text-rose-600"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {item.status === 'uploading' && <Loader2 className="h-4 w-4 animate-spin text-amber-600" />}
                    {item.status === 'done' && <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
                    {item.status === 'duplicate' && <AlertTriangle className="h-4 w-4 text-amber-500" />}
                    {item.status === 'error' && <AlertTriangle className="h-4 w-4 text-rose-500" />}
                  </div>
                </div>
              ))}
            </div>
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
            disabled={uploading || !items.some((i) => i.status === 'pending' || i.status === 'error')}
            onClick={() => void handleUploadAll()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-amber-800 disabled:opacity-45 dark:bg-amber-500 dark:text-stone-950"
          >
            {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
            Subir a Calibre
          </button>
        </div>
      </div>
    </div>
  );
}
