import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, RefreshCw, Square, X } from 'lucide-react';
import {
  fetchConversionBookData,
  pollConversionStatus,
  startBookConversion,
} from '../api/calibreClient';
import type { ConversionBookData } from '../types/calibre';
import { formatBytes } from '../utils/format';

interface ConvertBookModalProps {
  bookId: number;
  libraryId: string;
  onClose: () => void;
  onConverted: (bookId: number) => void;
}

export function ConvertBookModal({ bookId, libraryId, onClose, onConverted }: ConvertBookModalProps) {
  const [data, setData] = useState<ConversionBookData | null>(null);
  const [loading, setLoading] = useState(true);
  const [inputFmt, setInputFmt] = useState('');
  const [outputFmt, setOutputFmt] = useState('epub');
  const [outputProfile, setOutputProfile] = useState('default');
  const [baseFontSize, setBaseFontSize] = useState<number>(0);
  const [changeJustification, setChangeJustification] = useState<string>('original');
  const [removeParagraphSpacing, setRemoveParagraphSpacing] = useState(false);
  const [insertBlankLine, setInsertBlankLine] = useState(false);
  const [smartenPunctuation, setSmartenPunctuation] = useState(false);

  const [running, setRunning] = useState(false);
  const [jobId, setJobId] = useState<number | null>(null);
  const [percent, setPercent] = useState(0);
  const [statusMsg, setStatusMsg] = useState('');
  const [doneResult, setDoneResult] = useState<{
    ok: boolean;
    fmt?: string;
    size?: number;
    log?: string;
    traceback?: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cancelledRef = useRef(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    void fetchConversionBookData(bookId, libraryId)
      .then((res) => {
        if (!active) return;
        setData(res);
        setInputFmt(res.input_formats[0] || '');
        const defaultOut = res.output_formats[0] || 'epub';
        setOutputFmt(defaultOut);
        const opts = res.conversion_options.options;
        if (typeof opts.output_profile === 'string') setOutputProfile(opts.output_profile);
        if (typeof opts.base_font_size === 'number') setBaseFontSize(opts.base_font_size);
        if (typeof opts.change_justification === 'string') setChangeJustification(opts.change_justification);
        setRemoveParagraphSpacing(Boolean(opts.remove_paragraph_spacing));
        setInsertBlankLine(Boolean(opts.insert_blank_line));
        setSmartenPunctuation(Boolean(opts.smarten_punctuation));
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'No se pudieron cargar las opciones de conversión');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [bookId, libraryId]);

  const handleStart = async () => {
    if (!inputFmt || !outputFmt) return;
    setRunning(true);
    setDoneResult(null);
    setError(null);
    setPercent(0);
    setStatusMsg('Iniciando motor de conversión de Calibre…');
    cancelledRef.current = false;

    try {
      const options: Record<string, unknown> = {
        output_profile: outputProfile,
        base_font_size: baseFontSize,
        change_justification: changeJustification,
        remove_paragraph_spacing: removeParagraphSpacing,
        insert_blank_line: insertBlankLine,
        smarten_punctuation: smartenPunctuation,
      };
      const id = await startBookConversion(bookId, libraryId, {
        input_fmt: inputFmt,
        output_fmt: outputFmt,
        options,
      });
      setJobId(id);

      while (true) {
        await new Promise((r) => setTimeout(r, 900));
        const st = await pollConversionStatus(id, libraryId, cancelledRef.current);
        if (st.running) {
          setPercent(Math.round((st.percent || 0) * 100));
          if (st.msg) setStatusMsg(st.msg);
        } else {
          setRunning(false);
          setJobId(null);
          setPercent(st.ok ? 100 : percent);
          setDoneResult({
            ok: Boolean(st.ok),
            fmt: st.fmt,
            size: st.size,
            log: st.log,
            traceback: st.traceback,
          });
          if (st.ok) {
            onConverted(bookId);
          }
          break;
        }
      }
    } catch (err) {
      setRunning(false);
      setJobId(null);
      setError(err instanceof Error ? err.message : 'Error durante la conversión');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--surface-border)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <RefreshCw className="h-4 w-4 text-amber-600" />
            <div>
              <h2 className="text-base font-bold">Convertir libro</h2>
              {data && <p className="truncate text-xs text-[var(--ink-secondary)]">{data.title}</p>}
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

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          {loading && (
            <div className="flex items-center justify-center py-10 text-[var(--ink-secondary)]">
              <Loader2 className="mr-2 h-5 w-5 animate-spin text-amber-600" />
              Cargando pipeline de conversión de Calibre…
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          {data && !loading && (
            <>
              {/* Formats */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-[var(--ink-secondary)]">
                    Formato de entrada
                  </label>
                  <select
                    value={inputFmt}
                    disabled={running}
                    onChange={(e) => setInputFmt(e.target.value)}
                    className="w-full rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] px-3 py-2 text-xs font-semibold focus:border-amber-600 focus:outline-none"
                  >
                    {data.input_formats.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-[var(--ink-secondary)]">
                    Formato de salida
                  </label>
                  <select
                    value={outputFmt}
                    disabled={running}
                    onChange={(e) => setOutputFmt(e.target.value)}
                    className="w-full rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] px-3 py-2 text-xs font-semibold uppercase focus:border-amber-600 focus:outline-none"
                  >
                    {data.output_formats.map((f) => (
                      <option key={f} value={f}>
                        {f.toUpperCase()}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Device Profile & Look and Feel */}
              <div className="space-y-3 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-bg)] p-3.5">
                <div className="font-semibold text-[var(--ink-primary)]">Apariencia y dispositivo</div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-[var(--ink-secondary)]">
                      Perfil de salida (dispositivo)
                    </label>
                    <select
                      value={outputProfile}
                      disabled={running}
                      onChange={(e) => setOutputProfile(e.target.value)}
                      className="w-full rounded-lg border border-[var(--surface-border)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs focus:border-amber-600 focus:outline-none"
                    >
                      {Object.entries(data.profiles.output).map(([k, p]) => (
                        <option key={k} value={k}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-[var(--ink-secondary)]">
                      Justificación de texto
                    </label>
                    <select
                      value={changeJustification}
                      disabled={running}
                      onChange={(e) => setChangeJustification(e.target.value)}
                      className="w-full rounded-lg border border-[var(--surface-border)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs focus:border-amber-600 focus:outline-none"
                    >
                      <option value="original">Original</option>
                      <option value="left">Alinear a la izquierda</option>
                      <option value="justify">Justificar texto</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-[var(--ink-secondary)]">
                      Tamaño base de fuente (pt, 0 = automático)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={36}
                      step={0.5}
                      disabled={running}
                      value={baseFontSize}
                      onChange={(e) => setBaseFontSize(Number(e.target.value))}
                      className="w-full rounded-lg border border-[var(--surface-border)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs focus:border-amber-600 focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-col justify-center gap-1.5 pt-2">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={removeParagraphSpacing}
                        disabled={running}
                        onChange={(e) => setRemoveParagraphSpacing(e.target.checked)}
                        className="accent-amber-600"
                      />
                      <span>Eliminar espaciado entre párrafos</span>
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={insertBlankLine}
                        disabled={running}
                        onChange={(e) => setInsertBlankLine(e.target.checked)}
                        className="accent-amber-600"
                      />
                      <span>Insertar línea en blanco entre párrafos</span>
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={smartenPunctuation}
                        disabled={running}
                        onChange={(e) => setSmartenPunctuation(e.target.checked)}
                        className="accent-amber-600"
                      />
                      <span>Puntuación tipográfica inteligente</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Running Progress */}
              {running && (
                <div className="space-y-2 rounded-xl border border-amber-600/30 bg-amber-500/10 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-amber-800 dark:text-amber-300">
                      Convirtiendo a {outputFmt.toUpperCase()}… ({percent}%)
                    </span>
                    {jobId !== null && (
                      <button
                        type="button"
                        onClick={() => {
                          cancelledRef.current = true;
                        }}
                        className="inline-flex items-center gap-1 rounded bg-rose-600 px-2 py-0.5 text-[11px] font-medium text-white hover:bg-rose-700"
                      >
                        <Square className="h-3 w-3" />
                        Abortar
                      </button>
                    )}
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-black/15">
                    <div
                      className="h-full rounded-full bg-amber-600 transition-all duration-300"
                      style={{ width: `${Math.max(5, percent)}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-[var(--ink-secondary)]">{statusMsg}</p>
                </div>
              )}

              {/* Result Banner */}
              {doneResult && (
                <div
                  className={`rounded-xl border p-3.5 ${
                    doneResult.ok
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                      : 'border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-300'
                  }`}
                >
                  <div className="flex items-center gap-2 font-semibold">
                    {doneResult.ok ? (
                      <>
                        <CheckCircle2 className="h-4 w-4" />
                        Conversión completada: {doneResult.fmt?.toUpperCase()} ({formatBytes(doneResult.size)})
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="h-4 w-4" />
                        La conversión no pudo completarse
                      </>
                    )}
                  </div>
                  {(doneResult.traceback || doneResult.log) && (
                    <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap rounded bg-black/10 p-2 font-mono text-[11px]">
                      {doneResult.traceback || doneResult.log}
                    </pre>
                  )}
                </div>
              )}
            </>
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
            disabled={loading || running || !inputFmt || !outputFmt}
            onClick={() => void handleStart()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-amber-800 disabled:opacity-45 dark:bg-amber-500 dark:text-stone-950"
          >
            {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            Iniciar conversión
          </button>
        </div>
      </div>
    </div>
  );
}
