import type {
  AddBookResponse,
  BookMetadata,
  CalibreSystemStatus,
  ConnectRequest,
  ConversionBookData,
  ConversionJobStatus,
  CopyToLibraryResponse,
  LibraryInitData,
  MetadataDownloadStatus,
  MoreBooksResponse,
  TagBrowserData,
} from '../types/calibre';

const CALIBRE_BASE = '/calibre';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    let message = text || `Error HTTP ${res.status}`;
    try {
      const parsed = JSON.parse(text) as { error?: string; detail?: string };
      if (parsed.error) message = parsed.detail ? `${parsed.error}: ${parsed.detail}` : parsed.error;
    } catch {
      // plain text error from calibre-server
    }
    throw new Error(message);
  }
  const ct = res.headers.get('content-type') || '';
  if (ct.includes('application/json')) {
    return (await res.json()) as T;
  }
  const text = await res.text();
  if (!text) return {} as T;
  return JSON.parse(text) as T;
}

// --- Gateway System Endpoints ---

export function getSystemStatus(): Promise<CalibreSystemStatus> {
  return requestJson<CalibreSystemStatus>('/api/system/status');
}

export function discoverCalibreInstallation(): Promise<CalibreSystemStatus> {
  return requestJson<CalibreSystemStatus>('/api/system/discover', { method: 'POST' });
}

export function connectCalibre(payload: ConnectRequest): Promise<CalibreSystemStatus> {
  return requestJson<CalibreSystemStatus>('/api/system/connect', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function restartCalibreServer(): Promise<CalibreSystemStatus> {
  return requestJson<CalibreSystemStatus>('/api/system/restart', { method: 'POST' });
}

// --- Native Calibre Content Server Endpoints ---

export interface BooksQueryParams {
  libraryId?: string;
  search?: string;
  sort?: string; // e.g. "timestamp.desc"
  vl?: string;
  num?: number;
}

function buildQuery(params: BooksQueryParams): string {
  const qs = new URLSearchParams();
  if (params.libraryId) qs.set('library_id', params.libraryId);
  if (params.search !== undefined) qs.set('search', params.search);
  if (params.sort) qs.set('sort', params.sort);
  if (params.vl !== undefined) qs.set('vl', params.vl);
  if (params.num) qs.set('num', String(params.num));
  return qs.toString();
}

export function fetchInterfaceInit(params: BooksQueryParams = {}): Promise<LibraryInitData> {
  const qs = buildQuery({ num: 60, ...params });
  return requestJson<LibraryInitData>(`${CALIBRE_BASE}/interface-data/init?${qs}`);
}

export function fetchBooksInit(params: BooksQueryParams = {}): Promise<LibraryInitData> {
  const qs = buildQuery({ num: 60, ...params });
  return requestJson<LibraryInitData>(`${CALIBRE_BASE}/interface-data/books-init?${qs}`);
}

export function fetchMoreBooks(
  libraryId: string,
  payload: { query: string; offset: number; sort: string; sort_order: string; vl: string },
  num = 60
): Promise<MoreBooksResponse> {
  const qs = new URLSearchParams({ library_id: libraryId, num: String(num) });
  return requestJson<MoreBooksResponse>(`${CALIBRE_BASE}/interface-data/more-books?${qs}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function fetchBookMetadata(bookId: number, libraryId: string, vl = ''): Promise<BookMetadata> {
  const qs = new URLSearchParams({ library_id: libraryId });
  if (vl) qs.set('vl', vl);
  return requestJson<BookMetadata>(`${CALIBRE_BASE}/interface-data/book-metadata/${bookId}?${qs}`);
}

export function fetchTagBrowser(
  libraryId: string,
  vl = '',
  sortBy: 'name' | 'popularity' | 'rating' = 'name'
): Promise<TagBrowserData> {
  const qs = new URLSearchParams({
    library_id: libraryId,
    vl,
    sort_tags_by: sortBy,
    partition_method: 'first letter',
    collapse_at: '35',
  });
  return requestJson<TagBrowserData>(`${CALIBRE_BASE}/interface-data/tag-browser?${qs}`);
}

export function fetchFieldNames(field: string, libraryId: string): Promise<string[]> {
  const qs = new URLSearchParams({ library_id: libraryId });
  return requestJson<string[]>(`${CALIBRE_BASE}/interface-data/field-names/${encodeURIComponent(field)}?${qs}`);
}

// --- URLs for Covers, Downloads & Built-in Reader ---

export function getThumbUrl(bookId: number, libraryId: string, size = '320x460', version?: string | number): string {
  const v = version ? `&v=${encodeURIComponent(String(version))}` : '';
  return `${CALIBRE_BASE}/get/thumb/${bookId}/${encodeURIComponent(libraryId)}?sz=${encodeURIComponent(size)}${v}`;
}

export function getCoverUrl(bookId: number, libraryId: string, version?: string | number): string {
  const v = version ? `?v=${encodeURIComponent(String(version))}` : '';
  return `${CALIBRE_BASE}/get/cover/${bookId}/${encodeURIComponent(libraryId)}${v}`;
}

export function getFormatDownloadUrl(bookId: number, fmt: string, libraryId: string, inline = false): string {
  const base = `${CALIBRE_BASE}/get/${encodeURIComponent(fmt.toLowerCase())}/${bookId}/${encodeURIComponent(libraryId)}`;
  return inline ? `${base}?content_disposition=inline` : base;
}

export function getCalibreReaderUrl(
  readerBaseUrl: string,
  bookId: number,
  fmt: string,
  libraryId: string
): string {
  const cleanBase = readerBaseUrl.replace(/\/+$/, '');
  const hash = new URLSearchParams({
    book_id: String(bookId),
    fmt: fmt.toUpperCase(),
    library_id: libraryId,
    mode: 'read_book',
  }).toString();
  return `${cleanBase}/#${hash}`;
}

// --- CRUD Operations (/cdb/*) ---

export function setBookFields(
  bookId: number,
  libraryId: string,
  changes: Record<string, unknown>,
  loadedBookIds: number[] = []
): Promise<Record<string, BookMetadata>> {
  return requestJson<Record<string, BookMetadata>>(
    `${CALIBRE_BASE}/cdb/set-fields/${bookId}/${encodeURIComponent(libraryId)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        changes,
        loaded_book_ids: loadedBookIds,
      }),
    }
  );
}

export function addBookFile(
  file: File,
  libraryId: string,
  allowDuplicates: boolean,
  jobId: string
): Promise<AddBookResponse> {
  const dup = allowDuplicates ? 'y' : 'n';
  const url = `${CALIBRE_BASE}/cdb/add-book/${encodeURIComponent(jobId)}/${dup}/${encodeURIComponent(file.name)}/${encodeURIComponent(libraryId)}`;
  return requestJson<AddBookResponse>(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: file,
  });
}

export function deleteBooks(bookIds: number[], libraryId: string): Promise<Record<string, never>> {
  const idsStr = bookIds.join(',');
  return requestJson<Record<string, never>>(
    `${CALIBRE_BASE}/cdb/delete-books/${encodeURIComponent(idsStr)}/${encodeURIComponent(libraryId)}`,
    {
      method: 'POST',
    }
  );
}

export function copyBooksToLibrary(
  sourceLibraryId: string,
  targetLibraryId: string,
  payload: {
    book_ids: number[];
    move: boolean;
    duplicate_action: 'add' | 'add_formats_to_existing' | 'ignore';
    automerge_action: 'overwrite' | 'ignore' | 'new record';
  }
): Promise<CopyToLibraryResponse> {
  return requestJson<CopyToLibraryResponse>(
    `${CALIBRE_BASE}/cdb/copy-to-library/${encodeURIComponent(targetLibraryId)}/${encodeURIComponent(sourceLibraryId)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }
  );
}

// --- Online Metadata & Cover Download (/metadata-download/*) ---

export function startMetadataDownload(
  bookId: number,
  libraryId: string,
  payload: { title?: string; authors?: string[]; identifiers?: Record<string, string>; comments?: string }
): Promise<{ job_id: number }> {
  return requestJson<{ job_id: number }>(
    `${CALIBRE_BASE}/metadata-download/start/${bookId}/${encodeURIComponent(libraryId)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }
  );
}

export function startCoverDownload(
  bookId: number,
  libraryId: string,
  payload: {
    title?: string;
    authors?: string[];
    identifiers?: Record<string, string>;
    metadata_download_id?: number;
  }
): Promise<{ job_id: number }> {
  return requestJson<{ job_id: number }>(
    `${CALIBRE_BASE}/metadata-download/start-covers/${bookId}/${encodeURIComponent(libraryId)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }
  );
}

export function pollMetadataDownloadStatus(
  jobId: number,
  libraryId: string,
  abort = false
): Promise<MetadataDownloadStatus> {
  const qs = abort ? '?abort=1' : '';
  return requestJson<MetadataDownloadStatus>(
    `${CALIBRE_BASE}/metadata-download/status/${jobId}/${encodeURIComponent(libraryId)}${qs}`,
    {
      method: 'POST',
    }
  );
}

export function getDownloadedCoverUrl(jobId: number, num: number, libraryId: string): string {
  return `${CALIBRE_BASE}/metadata-download/cover/${jobId}/${num}/${encodeURIComponent(libraryId)}`;
}

// --- Format Conversion (/conversion/*) ---

export function fetchConversionBookData(
  bookId: number,
  libraryId: string,
  inputFmt?: string,
  outputFmt?: string
): Promise<ConversionBookData> {
  const qs = new URLSearchParams({ library_id: libraryId });
  if (inputFmt) qs.set('input_fmt', inputFmt);
  if (outputFmt) qs.set('output_fmt', outputFmt);
  return requestJson<ConversionBookData>(`${CALIBRE_BASE}/conversion/book-data/${bookId}?${qs}`);
}

export function startBookConversion(
  bookId: number,
  libraryId: string,
  payload: { input_fmt: string; output_fmt: string; options: Record<string, unknown> }
): Promise<number> {
  const qs = new URLSearchParams({ library_id: libraryId });
  return requestJson<number>(`${CALIBRE_BASE}/conversion/start/${bookId}?${qs}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function pollConversionStatus(
  jobId: number,
  libraryId: string,
  abort = false
): Promise<ConversionJobStatus> {
  const qs = new URLSearchParams({ library_id: libraryId });
  if (abort) qs.set('abort_job', '1');
  return requestJson<ConversionJobStatus>(`${CALIBRE_BASE}/conversion/status/${jobId}?${qs}`, {
    method: 'POST',
  });
}
