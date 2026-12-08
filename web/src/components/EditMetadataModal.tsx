import { useEffect, useMemo, useState } from 'react';
import {
  DownloadCloud,
  ImagePlus,
  Loader2,
  Plus,
  Save,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { fetchFieldNames, getCoverUrl, setBookFields } from '../api/calibreClient';
import type { BookMetadata, FieldMetadata } from '../types/calibre';
import {
  fileToDataUrl,
  getBookFormats,
  isCalibreDateUndefined,
  ratingToStars,
  sanitizeHtml,
} from '../utils/format';

interface EditMetadataModalProps {
  bookId: number;
  book: BookMetadata;
  libraryId: string;
  fieldMetadata: Record<string, FieldMetadata>;
  loadedBookIds: number[];
  onClose: () => void;
  onSaved: (updated: Record<string, BookMetadata>, coverChanged: boolean) => void;
  onOpenMetadataDownload: (draft: {
    title: string;
    authors: string[];
    identifiers: Record<string, string>;
    comments: string;
  }) => void;
}

export function EditMetadataModal({
  bookId,
  book,
  libraryId,
  fieldMetadata,
  loadedBookIds,
  onClose,
  onSaved,
  onOpenMetadataDownload,
}: EditMetadataModalProps) {
  const [title, setTitle] = useState(book.title || '');
  const [titleSort, setTitleSort] = useState(book.title_sort || '');
  const [authorsText, setAuthorsText] = useState((book.authors || []).join(' & '));
  const [authorSort, setAuthorSort] = useState(book.author_sort || '');
  const [series, setSeries] = useState(book.series || '');
  const [seriesIndex, setSeriesIndex] = useState(
    book.series_index !== null && book.series_index !== undefined ? String(book.series_index) : '1'
  );
  const [ratingStars, setRatingStars] = useState<number>(Math.round(ratingToStars(book.rating)));
  const [publisher, setPublisher] = useState(book.publisher || '');
  const [pubdate, setPubdate] = useState(
    book.pubdate && !isCalibreDateUndefined(book.pubdate) ? book.pubdate.slice(0, 10) : ''
  );
  const [languagesText, setLanguagesText] = useState((book.languages || []).join(', '));
  const [tags, setTags] = useState<string[]>(book.tags || []);
  const [tagInput, setTagInput] = useState('');
  const [identifiers, setIdentifiers] = useState<Array<{ key: string; value: string }>>(
    Object.entries(book.identifiers || {}).map(([key, value]) => ({ key, value }))
  );
  const [comments, setComments] = useState(book.comments || '');
  const [commentsTab, setCommentsTab] = useState<'edit' | 'preview'>('edit');

  // Cover changes: undefined = untouched, null = remove cover, string = dataUrl
  const [coverChange, setCoverChange] = useState<string | null | undefined>(undefined);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string | null>(getCoverUrl(bookId, libraryId, Date.now()));

  // Format changes
  const existingFormats = useMemo(() => getBookFormats(book), [book]);
  const [removedFormats, setRemovedFormats] = useState<string[]>([]);
  const [addedFormats, setAddedFormats] = useState<Array<{ name: string; ext: string; data_url: string }>>([]);

  // Custom columns
  const editableCustomFields = useMemo(() => {
    return Object.entries(fieldMetadata).filter(
      ([, fm]) => fm.is_custom && fm.datatype !== 'composite' && fm.is_editable !== false
    );
  }, [fieldMetadata]);

  const [customValues, setCustomValues] = useState<Record<string, unknown>>(() => {
    const init: Record<string, unknown> = {};
    for (const [key] of editableCustomFields) {
      init[key] = book.user_metadata?.[key]?.['#value#'] ?? null;
    }
    return init;
  });

  // Autocomplete suggestions
  const [tagSuggestions, setTagSuggestions] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetchFieldNames('tags', libraryId)
      .then(setTagSuggestions)
      .catch(() => undefined);
  }, [libraryId]);

  const addTag = (raw: string) => {
    const cleaned = raw.trim();
    if (!cleaned) return;
    if (!tags.includes(cleaned)) {
      setTags((prev) => [...prev, cleaned]);
    }
    setTagInput('');
  };

  const handleCoverFile = async (file: File) => {
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      setError('La portada debe ser una imagen JPEG o PNG.');
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      setCoverChange(dataUrl);
      setCoverPreviewUrl(dataUrl);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error leyendo la portada');
    }
  };

  const handleAddFormatFile = async (file: File) => {
    const ext = file.name.split('.').pop()?.toUpperCase() || '';
    if (!ext) {
      setError('El archivo debe tener extensión.');
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      setAddedFormats((prev) => [...prev, { name: file.name, ext, data_url: dataUrl }]);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error leyendo el formato');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const authors = authorsText
        .split(/\s*&\s*|\s*;\s*/)
        .map((s) => s.trim())
        .filter(Boolean);

      const idObj: Record<string, string> = {};
      for (const item of identifiers) {
        const k = item.key.trim().toLowerCase();
        const v = item.value.trim();
        if (k && v) idObj[k] = v;
      }

      const languages = languagesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const changes: Record<string, unknown> = {
        title: title.trim() || 'Sin título',
        authors: authors.length > 0 ? authors : ['Desconocido'],
        series: series.trim() || null,
        series_index: series.trim() ? Number(seriesIndex) || 1 : 1,
        rating: ratingStars > 0 ? ratingStars * 2 : 0,
        publisher: publisher.trim() || null,
        tags,
        languages,
        identifiers: idObj,
        comments: comments || null,
      };

      if (titleSort.trim() && titleSort.trim() !== (book.title_sort || '')) {
        changes.sort = titleSort.trim();
      }
      if (authorSort.trim() && authorSort.trim() !== (book.author_sort || '')) {
        changes.author_sort = authorSort.trim();
      }
      if (pubdate) {
        changes.pubdate = `${pubdate}T12:00:00+00:00`;
      } else if (book.pubdate && !isCalibreDateUndefined(book.pubdate)) {
        changes.pubdate = null;
      }

      if (coverChange !== undefined) {
        changes.cover = coverChange;
      }
      if (removedFormats.length > 0) {
        changes.removed_formats = removedFormats;
      }
      if (addedFormats.length > 0) {
        changes.added_formats = addedFormats.map(({ ext, data_url }) => ({ ext, data_url }));
      }

      // Include changed custom columns
      for (const [key] of editableCustomFields) {
        const orig = book.user_metadata?.[key]?.['#value#'] ?? null;
        const curr = customValues[key] ?? null;
        if (JSON.stringify(orig) !== JSON.stringify(curr)) {
          changes[key] = curr;
        }
      }

      const updated = await setBookFields(bookId, libraryId, changes, loadedBookIds);
      onSaved(updated, coverChange !== undefined);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error guardando metadatos');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--surface-border)] px-5 py-3.5">
          <div>
            <h2 className="text-base font-bold">Editar metadatos</h2>
            <p className="text-xs text-[var(--ink-secondary)]">Libro #{bookId}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const authors = authorsText
                  .split(/\s*&\s*|\s*;\s*/)
                  .map((s) => s.trim())
                  .filter(Boolean);
                const idObj: Record<string, string> = {};
                identifiers.forEach(({ key, value }) => {
                  if (key.trim() && value.trim()) idObj[key.trim().toLowerCase()] = value.trim();
                });
                onOpenMetadataDownload({
                  title: title.trim(),
                  authors,
                  identifiers: idObj,
                  comments,
                });
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-600/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-500/20 dark:text-amber-300"
            >
              <DownloadCloud className="h-3.5 w-3.5" />
              Descargar metadatos
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSave} className="flex flex-1 flex-col overflow-hidden">
          <div className="grid flex-1 grid-cols-1 gap-5 overflow-y-auto p-5 md:grid-cols-[1fr_230px]">
            {/* Left Fields */}
            <div className="space-y-4">
              {error && (
                <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Título">
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                    className="input-base"
                  />
                </Field>
                <Field label="Orden del título">
                  <input
                    type="text"
                    value={titleSort}
                    onChange={(e) => setTitleSort(e.target.value)}
                    placeholder="Automático si se deja igual"
                    className="input-base"
                  />
                </Field>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Autores (separar varios con &)">
                  <input
                    type="text"
                    value={authorsText}
                    onChange={(e) => setAuthorsText(e.target.value)}
                    className="input-base"
                  />
                </Field>
                <Field label="Orden de autores">
                  <input
                    type="text"
                    value={authorSort}
                    onChange={(e) => setAuthorSort(e.target.value)}
                    className="input-base"
                  />
                </Field>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Field label="Serie" className="sm:col-span-2">
                  <input
                    type="text"
                    value={series}
                    onChange={(e) => setSeries(e.target.value)}
                    className="input-base"
                  />
                </Field>
                <Field label="Número">
                  <input
                    type="number"
                    step="0.1"
                    value={seriesIndex}
                    disabled={!series.trim()}
                    onChange={(e) => setSeriesIndex(e.target.value)}
                    className="input-base disabled:opacity-50"
                  />
                </Field>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Field label="Editorial">
                  <input
                    type="text"
                    value={publisher}
                    onChange={(e) => setPublisher(e.target.value)}
                    className="input-base"
                  />
                </Field>
                <Field label="Fecha de publicación">
                  <input
                    type="date"
                    value={pubdate}
                    onChange={(e) => setPubdate(e.target.value)}
                    className="input-base"
                  />
                </Field>
                <Field label="Idiomas (ej. spa, eng)">
                  <input
                    type="text"
                    value={languagesText}
                    onChange={(e) => setLanguagesText(e.target.value)}
                    className="input-base"
                  />
                </Field>
              </div>

              {/* Star Rating */}
              <Field label="Valoración">
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRatingStars(ratingStars === star ? 0 : star)}
                      className="rounded p-1 transition hover:scale-110"
                    >
                      <Star
                        className={`h-5 w-5 ${
                          star <= ratingStars
                            ? 'fill-amber-500 text-amber-500'
                            : 'text-[var(--ink-secondary)]/40'
                        }`}
                      />
                    </button>
                  ))}
                  {ratingStars > 0 && (
                    <button
                      type="button"
                      onClick={() => setRatingStars(0)}
                      className="ml-2 text-xs text-[var(--ink-secondary)] hover:underline"
                    >
                      Quitar
                    </button>
                  )}
                </div>
              </Field>

              {/* Tags */}
              <Field label="Etiquetas">
                <div className="flex flex-wrap gap-1.5 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] p-2">
                  {tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 rounded-full bg-amber-600/15 px-2.5 py-0.5 text-xs font-medium text-amber-900 dark:text-amber-300"
                    >
                      {tag}
                      <button
                        type="button"
                        onClick={() => setTags((prev) => prev.filter((t) => t !== tag))}
                        className="hover:text-rose-600"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                  <input
                    type="text"
                    list="calibre-tag-suggestions"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ',') {
                        e.preventDefault();
                        addTag(tagInput);
                      }
                    }}
                    placeholder="Añadir etiqueta y Enter…"
                    className="min-w-[140px] flex-1 bg-transparent text-xs focus:outline-none"
                  />
                  <datalist id="calibre-tag-suggestions">
                    {tagSuggestions.slice(0, 300).map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </div>
              </Field>

              {/* Identifiers */}
              <Field label="Identificadores (ISBN, Goodreads, Amazon, DOI…)">
                <div className="space-y-1.5">
                  {identifiers.map((row, idx) => (
                    <div key={idx} className="flex gap-2">
                      <input
                        type="text"
                        value={row.key}
                        placeholder="isbn"
                        onChange={(e) =>
                          setIdentifiers((prev) =>
                            prev.map((it, i) => (i === idx ? { ...it, key: e.target.value } : it))
                          )
                        }
                        className="w-28 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] px-2.5 py-1.5 text-xs focus:border-amber-600 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={row.value}
                        placeholder="978..."
                        onChange={(e) =>
                          setIdentifiers((prev) =>
                            prev.map((it, i) => (i === idx ? { ...it, value: e.target.value } : it))
                          )
                        }
                        className="flex-1 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] px-2.5 py-1.5 text-xs focus:border-amber-600 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setIdentifiers((prev) => prev.filter((_, i) => i !== idx))}
                        className="rounded-lg p-1.5 text-[var(--ink-secondary)] hover:bg-rose-500/10 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => setIdentifiers((prev) => [...prev, { key: 'isbn', value: '' }])}
                    className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:underline dark:text-amber-400"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Añadir identificador
                  </button>
                </div>
              </Field>

              {/* Comments */}
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-semibold text-[var(--ink-secondary)]">
                    Sinopsis / Comentarios (HTML)
                  </label>
                  <div className="flex rounded-md border border-[var(--surface-border)] text-[11px]">
                    <button
                      type="button"
                      onClick={() => setCommentsTab('edit')}
                      className={`px-2 py-0.5 ${commentsTab === 'edit' ? 'bg-[var(--surface-subtle)] font-semibold' : ''}`}
                    >
                      HTML
                    </button>
                    <button
                      type="button"
                      onClick={() => setCommentsTab('preview')}
                      className={`px-2 py-0.5 ${commentsTab === 'preview' ? 'bg-[var(--surface-subtle)] font-semibold' : ''}`}
                    >
                      Vista previa
                    </button>
                  </div>
                </div>
                {commentsTab === 'edit' ? (
                  <textarea
                    rows={5}
                    value={comments}
                    onChange={(e) => setComments(e.target.value)}
                    className="w-full rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] p-2.5 font-mono text-xs focus:border-amber-600 focus:outline-none"
                  />
                ) : (
                  <div
                    className="calibre-comments min-h-[110px] rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] p-3"
                    dangerouslySetInnerHTML={{ __html: sanitizeHtml(comments) || '<p>Sin comentarios</p>' }}
                  />
                )}
              </div>

              {/* Custom Columns */}
              {editableCustomFields.length > 0 && (
                <div className="space-y-3 border-t border-[var(--surface-border)] pt-3">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                    Columnas personalizadas
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {editableCustomFields.map(([key, fm]) => {
                      const val = customValues[key];
                      if (fm.datatype === 'bool') {
                        return (
                          <Field key={key} label={fm.name}>
                            <select
                              value={val === true ? 'true' : val === false ? 'false' : ''}
                              onChange={(e) =>
                                setCustomValues((prev) => ({
                                  ...prev,
                                  [key]: e.target.value === '' ? null : e.target.value === 'true',
                                }))
                              }
                              className="input-base"
                            >
                              <option value="">Indefinido</option>
                              <option value="true">Sí</option>
                              <option value="false">No</option>
                            </select>
                          </Field>
                        );
                      }
                      if (fm.datatype === 'enumeration' && fm.display?.enum_values) {
                        return (
                          <Field key={key} label={fm.name}>
                            <select
                              value={typeof val === 'string' ? val : ''}
                              onChange={(e) =>
                                setCustomValues((prev) => ({ ...prev, [key]: e.target.value || null }))
                              }
                              className="input-base"
                            >
                              <option value="">—</option>
                              {fm.display.enum_values.map((ev) => (
                                <option key={ev} value={ev}>
                                  {ev}
                                </option>
                              ))}
                            </select>
                          </Field>
                        );
                      }
                      if (fm.datatype === 'int' || fm.datatype === 'float') {
                        return (
                          <Field key={key} label={fm.name}>
                            <input
                              type="number"
                              step={fm.datatype === 'float' ? '0.1' : '1'}
                              value={val !== null && val !== undefined ? String(val) : ''}
                              onChange={(e) =>
                                setCustomValues((prev) => ({
                                  ...prev,
                                  [key]: e.target.value === '' ? null : Number(e.target.value),
                                }))
                              }
                              className="input-base"
                            />
                          </Field>
                        );
                      }
                      return (
                        <Field key={key} label={fm.name}>
                          <input
                            type="text"
                            value={Array.isArray(val) ? val.join(', ') : val ? String(val) : ''}
                            onChange={(e) =>
                              setCustomValues((prev) => ({
                                ...prev,
                                [key]: fm.is_multiple
                                  ? e.target.value
                                      .split(',')
                                      .map((s) => s.trim())
                                      .filter(Boolean)
                                  : e.target.value || null,
                              }))
                            }
                            className="input-base"
                          />
                        </Field>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Right Column: Cover & Formats */}
            <div className="space-y-4">
              <div>
                <div className="mb-1.5 text-xs font-semibold text-[var(--ink-secondary)]">Portada</div>
                <div className="overflow-hidden rounded-xl border border-[var(--surface-border)] bg-[var(--surface-subtle)]">
                  {coverPreviewUrl ? (
                    <img src={coverPreviewUrl} alt="Portada" className="aspect-[2/3] w-full object-cover" />
                  ) : (
                    <div className="flex aspect-[2/3] items-center justify-center text-xs text-[var(--ink-secondary)]">
                      Sin portada
                    </div>
                  )}
                </div>
                <div className="mt-2 flex gap-1.5">
                  <label className="flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-subtle)] px-2 py-1.5 text-xs font-medium hover:border-amber-600">
                    <ImagePlus className="h-3.5 w-3.5" />
                    Cambiar
                    <input
                      type="file"
                      accept="image/jpeg,image/png"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleCoverFile(f);
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setCoverChange(null);
                      setCoverPreviewUrl(null);
                    }}
                    className="rounded-lg border border-[var(--surface-border)] px-2.5 py-1.5 text-xs text-rose-600 hover:bg-rose-500/10"
                  >
                    Quitar
                  </button>
                </div>
              </div>

              {/* Formats Management */}
              <div className="border-t border-[var(--surface-border)] pt-3">
                <div className="mb-1.5 text-xs font-semibold text-[var(--ink-secondary)]">Formatos</div>
                <div className="space-y-1.5">
                  {existingFormats.map((fmt) => {
                    const marked = removedFormats.includes(fmt);
                    return (
                      <div
                        key={fmt}
                        className={`flex items-center justify-between rounded-lg border px-2.5 py-1 text-xs ${
                          marked
                            ? 'border-rose-500/40 bg-rose-500/10 line-through opacity-60'
                            : 'border-[var(--surface-border)] bg-[var(--surface-bg)]'
                        }`}
                      >
                        <span className="font-mono font-semibold">{fmt}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setRemovedFormats((prev) =>
                              prev.includes(fmt) ? prev.filter((x) => x !== fmt) : [...prev, fmt]
                            )
                          }
                          className="text-[11px] text-rose-600 hover:underline"
                        >
                          {marked ? 'Restaurar' : 'Quitar'}
                        </button>
                      </div>
                    );
                  })}
                  {addedFormats.map((af, idx) => (
                    <div
                      key={`${af.ext}-${idx}`}
                      className="flex items-center justify-between rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-xs"
                    >
                      <span className="truncate font-mono font-semibold">+{af.ext}</span>
                      <button
                        type="button"
                        onClick={() => setAddedFormats((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-xs text-[var(--ink-secondary)] hover:text-rose-600"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                  <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-[var(--surface-border)] px-2.5 py-2 text-xs font-medium text-[var(--ink-secondary)] hover:border-amber-600 hover:text-[var(--ink-primary)]">
                    <Upload className="h-3.5 w-3.5" />
                    Añadir formato
                    <input
                      type="file"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleAddFormatFile(f);
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 border-t border-[var(--surface-border)] bg-[var(--surface-subtle)]/60 px-5 py-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[var(--surface-border)] px-4 py-1.5 text-xs font-medium hover:bg-[var(--surface-card)]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-4 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-amber-800 disabled:opacity-50 dark:bg-amber-500 dark:text-stone-950"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              Guardar cambios
            </button>
          </div>
        </form>
      </div>

      <style>{`
        .input-base {
          width: 100%;
          border-radius: 0.5rem;
          border: 1px solid var(--surface-border);
          background-color: var(--surface-bg);
          padding: 0.45rem 0.65rem;
          font-size: 0.75rem;
          color: var(--ink-primary);
        }
        .input-base:focus {
          outline: none;
          border-color: #d97706;
        }
      `}</style>
    </div>
  );
}

function Field({
  label,
  children,
  className = '',
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label className="mb-1 block text-xs font-semibold text-[var(--ink-secondary)]">{label}</label>
      {children}
    </div>
  );
}
