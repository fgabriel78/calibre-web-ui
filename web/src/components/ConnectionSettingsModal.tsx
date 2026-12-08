import { useState } from 'react';
import { CheckCircle2, Loader2, RefreshCw, Server, Terminal, X } from 'lucide-react';
import { connectCalibre, restartCalibreServer } from '../api/calibreClient';
import type { CalibreSystemStatus, ConnectionMode } from '../types/calibre';

interface ConnectionSettingsModalProps {
  status: CalibreSystemStatus | null;
  onClose: () => void;
  onUpdated: (status: CalibreSystemStatus) => void;
}

export function ConnectionSettingsModal({
  status,
  onClose,
  onUpdated,
}: ConnectionSettingsModalProps) {
  const [mode, setMode] = useState<ConnectionMode>(status?.mode || 'managed');
  const [externalUrl, setExternalUrl] = useState(
    status?.mode === 'external' ? status.targetBaseUrl : 'http://127.0.0.1:8080'
  );
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [enableLocalWrite, setEnableLocalWrite] = useState(status?.enableLocalWrite ?? true);
  const [selectedLibs, setSelectedLibs] = useState<string[]>(status?.selectedLibraries || []);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const discovered = status?.discoveredLibraries || [];

  const toggleLib = (libPath: string) => {
    setSelectedLibs((prev) =>
      prev.includes(libPath) ? prev.filter((p) => p !== libPath) : [...prev, libPath]
    );
  };

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    setWorking(true);
    setError(null);
    try {
      const next = await connectCalibre({
        mode,
        externalUrl: mode === 'external' ? externalUrl : undefined,
        libraries: mode === 'managed' ? selectedLibs : undefined,
        enableLocalWrite,
        username: username.trim() || undefined,
        password: password || undefined,
      });
      onUpdated(next);
      if (next.connected) onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error aplicando configuración');
    } finally {
      setWorking(false);
    }
  };

  const handleRestart = async () => {
    setWorking(true);
    setError(null);
    try {
      const next = await restartCalibreServer();
      onUpdated(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error reiniciando servidor');
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--surface-border)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Server className="h-4 w-4 text-amber-600" />
            <div>
              <h2 className="text-base font-bold">Conexión con Calibre</h2>
              <p className="text-xs text-[var(--ink-secondary)]">
                {status?.calibreVersion
                  ? `Instalación detectada: Calibre ${status.calibreVersion}`
                  : 'Configuración de calibre-server'}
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

        <form onSubmit={handleApply} className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          {/* Status Summary */}
          {status && (
            <div
              className={`flex items-center justify-between rounded-xl border p-3 ${
                status.connected
                  ? 'border-emerald-500/30 bg-emerald-500/10'
                  : 'border-rose-500/30 bg-rose-500/10'
              }`}
            >
              <div className="flex items-center gap-2">
                <CheckCircle2
                  className={`h-4 w-4 ${status.connected ? 'text-emerald-600' : 'text-rose-600'}`}
                />
                <div>
                  <div className="font-semibold">
                    {status.connected ? 'Conectado a calibre-server' : 'Sin conexión'}
                  </div>
                  <div className="text-[11px] text-[var(--ink-secondary)]">
                    {status.targetBaseUrl} ({status.mode === 'managed' ? 'Gestionado local' : 'Servidor externo'})
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={working}
                onClick={() => void handleRestart()}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-card)] px-2.5 py-1 text-[11px] font-medium hover:border-amber-600"
              >
                <RefreshCw className={`h-3 w-3 ${working ? 'animate-spin' : ''}`} />
                Reconectar
              </button>
            </div>
          )}

          {(error || status?.error) && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-rose-700 dark:text-rose-300">
              {error || status?.error}
            </div>
          )}

          {/* Mode Selector */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setMode('managed')}
              className={`rounded-xl border p-3 text-left transition ${
                mode === 'managed'
                  ? 'border-amber-600 bg-amber-500/10'
                  : 'border-[var(--surface-border)] bg-[var(--surface-bg)]'
              }`}
            >
              <div className="font-semibold">calibre-server local gestionado</div>
              <p className="mt-1 text-[11px] text-[var(--ink-secondary)]">
                Lanza automáticamente el binario local de Calibre con sus bibliotecas y visor integrado en el mismo origen.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setMode('external')}
              className={`rounded-xl border p-3 text-left transition ${
                mode === 'external'
                  ? 'border-amber-600 bg-amber-500/10'
                  : 'border-[var(--surface-border)] bg-[var(--surface-bg)]'
              }`}
            >
              <div className="font-semibold">Servidor externo / Calibre Desktop</div>
              <p className="mt-1 text-[11px] text-[var(--ink-secondary)]">
                Conecta a un servidor ya abierto (ideal si tienes Calibre Desktop abierto con el Servidor de Contenidos activo).
              </p>
            </button>
          </div>

          {mode === 'managed' ? (
            <div className="space-y-3 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-bg)] p-3.5">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={enableLocalWrite}
                  onChange={(e) => setEnableLocalWrite(e.target.checked)}
                  className="accent-amber-600"
                />
                <span className="font-medium">
                  Habilitar escritura local (<code className="font-mono">--enable-local-write</code>)
                </span>
              </label>

              {discovered.length > 0 && (
                <div>
                  <div className="mb-1.5 font-semibold text-[var(--ink-secondary)]">
                    Bibliotecas locales detectadas (sin marcar = servir todas)
                  </div>
                  <div className="space-y-1">
                    {discovered.map((lib) => (
                      <label
                        key={lib.path}
                        className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-card)] px-2.5 py-1.5"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <input
                            type="checkbox"
                            checked={selectedLibs.includes(lib.path)}
                            onChange={() => toggleLib(lib.path)}
                            className="accent-amber-600"
                          />
                          <div className="min-w-0">
                            <div className="truncate font-semibold">{lib.name}</div>
                            <div className="truncate font-mono text-[10px] text-[var(--ink-secondary)]">
                              {lib.path}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] ${
                            lib.exists
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-rose-500/15 text-rose-700'
                          }`}
                        >
                          {lib.exists ? 'metadata.db OK' : 'No encontrada'}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-bg)] p-3.5">
              <div>
                <label className="mb-1 block font-semibold text-[var(--ink-secondary)]">
                  URL del servidor Calibre
                </label>
                <input
                  type="url"
                  required
                  value={externalUrl}
                  onChange={(e) => setExternalUrl(e.target.value)}
                  placeholder="http://127.0.0.1:8080"
                  className="w-full rounded-lg border border-[var(--surface-border)] bg-[var(--surface-card)] px-3 py-2 font-mono text-xs focus:border-amber-600 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-[var(--ink-secondary)]">
                    Usuario (opcional)
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full rounded-lg border border-[var(--surface-border)] bg-[var(--surface-card)] px-3 py-1.5 text-xs focus:border-amber-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[var(--ink-secondary)]">
                    Contraseña (opcional)
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-lg border border-[var(--surface-border)] bg-[var(--surface-card)] px-3 py-1.5 text-xs focus:border-amber-600 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Logs */}
          {status && status.logs.length > 0 && (
            <details className="rounded-xl border border-[var(--surface-border)] bg-[var(--surface-bg)] p-3">
              <summary className="flex cursor-pointer items-center gap-1.5 font-semibold text-[var(--ink-secondary)]">
                <Terminal className="h-3.5 w-3.5" />
                Logs del puente y calibre-server ({status.logs.length})
              </summary>
              <pre className="mt-2 max-h-44 overflow-auto whitespace-pre-wrap font-mono text-[10px] text-[var(--ink-secondary)]">
                {status.logs.slice(-40).join('\n')}
              </pre>
            </details>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[var(--surface-border)] px-4 py-1.5 font-medium hover:bg-[var(--surface-subtle)]"
            >
              Cerrar
            </button>
            <button
              type="submit"
              disabled={working}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-4 py-1.5 font-semibold text-white hover:bg-amber-800 disabled:opacity-50 dark:bg-amber-500 dark:text-stone-950"
            >
              {working && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Aplicar conexión
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
