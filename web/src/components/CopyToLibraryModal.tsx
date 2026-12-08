import { useState } from 'react';
import { FolderOutput, Loader2, X } from 'lucide-react';
import { copyBooksToLibrary } from '../api/calibreClient';

interface CopyToLibraryModalProps {
  bookIds: number[];
  sourceLibraryId: string;
  libraryMap: Record<string, string>;
  onClose: () => void;
  onCompleted: (moved: boolean) => void;
}

export function CopyToLibraryModal({
  bookIds,
  sourceLibraryId,
  libraryMap,
  onClose,
  onCompleted,
}: CopyToLibraryModalProps) {
  const targets = Object.entries(libraryMap).filter(([id]) => id !== sourceLibraryId);
  const [targetLibraryId, setTargetLibraryId] = useState(targets[0]?.[0] || '');
  const [move, setMove] = useState(false);
  const [dupOption, setDupOption] = useState<'add;overwrite' | 'ignore;overwrite' | 'add_formats_to_existing;overwrite'>(
    'add;overwrite'
  );
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetLibraryId) return;
    setWorking(true);
    setError(null);
    try {
      const [duplicate_action, automerge_action] = dupOption.split(';') as [
        'add' | 'add_formats_to_existing' | 'ignore',
        'overwrite' | 'ignore' | 'new record',
      ];
      await copyBooksToLibrary(sourceLibraryId, targetLibraryId, {
        book_ids: bookIds,
        move,
        duplicate_action,
        automerge_action,
      });
      onCompleted(move);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error copiando libros');
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--surface-border)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <FolderOutput className="h-4 w-4 text-amber-600" />
            <h2 className="text-base font-bold">
              Copiar / mover {bookIds.length} libro{bookIds.length > 1 ? 's' : ''}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5 text-xs">
          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1 block font-semibold text-[var(--ink-secondary)]">Biblioteca destino</label>
            <select
              value={targetLibraryId}
              onChange={(e) => setTargetLibraryId(e.target.value)}
              className="w-full rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] px-3 py-2 text-xs focus:border-amber-600 focus:outline-none"
            >
              {targets.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <div className="font-semibold text-[var(--ink-secondary)]">Si ya existe un libro igual</div>
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name="dup"
                checked={dupOption === 'add;overwrite'}
                onChange={() => setDupOption('add;overwrite')}
                className="accent-amber-600"
              />
              <span>Copiar de todos modos</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name="dup"
                checked={dupOption === 'add_formats_to_existing;overwrite'}
                onChange={() => setDupOption('add_formats_to_existing;overwrite')}
                className="accent-amber-600"
              />
              <span>Combinar formatos con el libro existente</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name="dup"
                checked={dupOption === 'ignore;overwrite'}
                onChange={() => setDupOption('ignore;overwrite')}
                className="accent-amber-600"
              />
              <span>Omitir duplicados</span>
            </label>
          </div>

          <label className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5">
            <input
              type="checkbox"
              checked={move}
              onChange={(e) => setMove(e.target.checked)}
              className="accent-amber-600"
            />
            <span>Eliminar de la biblioteca origen después de copiar (Mover)</span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[var(--surface-border)] px-4 py-1.5 font-medium hover:bg-[var(--surface-subtle)]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={working || !targetLibraryId}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-4 py-1.5 font-semibold text-white hover:bg-amber-800 disabled:opacity-45 dark:bg-amber-500 dark:text-stone-950"
            >
              {working && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {move ? 'Mover' : 'Copiar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
