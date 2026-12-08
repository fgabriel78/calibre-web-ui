import type { BookMetadata } from '../types/calibre';

export function formatBytes(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB'];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx++;
  }
  return `${val >= 10 || idx === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[idx]}`;
}

export function isCalibreDateUndefined(iso?: string | null): boolean {
  if (!iso) return true;
  // Calibre uses year 0101-01-01 as sentinel undefined date
  return iso.startsWith('0101-') || iso.startsWith('0100-') || iso.startsWith('0001-');
}

export function formatCalibreDate(iso?: string | null, includeMonth = true): string {
  if (!iso || isCalibreDateUndefined(iso)) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString('es-ES', {
    year: 'numeric',
    month: includeMonth ? 'short' : undefined,
    day: includeMonth ? 'numeric' : undefined,
  });
}

export function formatPubYear(iso?: string | null): string {
  if (!iso || isCalibreDateUndefined(iso)) return '—';
  const match = iso.match(/^(\d{4})/);
  return match ? match[1] : '—';
}

export function formatSeriesIndex(idx?: number | null): string {
  if (idx === null || idx === undefined || Number.isNaN(idx)) return '';
  return Number.isInteger(idx) ? String(idx) : idx.toFixed(2).replace(/\.?0+$/, '');
}

/**
 * Calibre stores ratings as 0-10 integers in `/interface-data/*` (where 10 = 5 stars),
 * or occasionally 0-5 floats in `/ajax/*`. Normalize to 0-5 stars.
 */
export function ratingToStars(rating?: number | null): number {
  if (!rating || rating <= 0) return 0;
  return Math.min(5, rating / 2);
}

export function escapeCalibreSearchValue(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

export function buildFieldSearch(field: string, value: string, exact = true): string {
  const escaped = escapeCalibreSearchValue(value);
  return exact ? `${field}:"=${escaped}"` : `${field}:"${escaped}"`;
}

export function getBookFormats(book: BookMetadata): string[] {
  const raw = book.formats || Object.keys(book.format_sizes || {}) || Object.keys(book.format_metadata || {});
  return raw.map((f) => f.toUpperCase());
}

export function getBookFormatSize(book: BookMetadata, fmt: string): number | undefined {
  const upper = fmt.toUpperCase();
  const lower = fmt.toLowerCase();
  return (
    book.format_sizes?.[upper] ??
    book.format_sizes?.[lower] ??
    book.format_metadata?.[upper]?.size ??
    book.format_metadata?.[lower]?.size
  );
}

export function getTotalBookSize(book: BookMetadata): number {
  const fmts = getBookFormats(book);
  return fmts.reduce((acc, f) => acc + (getBookFormatSize(book, f) || 0), 0);
}

const FORMAT_READ_PRIORITY = ['EPUB', 'AZW3', 'KEPUB', 'MOBI', 'FB2', 'DOCX', 'CBZ', 'CBR', 'PDF', 'TXT', 'RTF'];

export function getPreferredReadFormat(book: BookMetadata): string | null {
  const fmts = getBookFormats(book);
  if (fmts.length === 0) return null;
  for (const pref of FORMAT_READ_PRIORITY) {
    if (fmts.includes(pref)) return pref;
  }
  return fmts[0];
}

export function sanitizeHtml(html?: string | null): string {
  if (!html) return '';
  // Lightweight safe sanitization for Calibre comments HTML
  const doc = new DOMParser().parseFromString(html, 'text/html');
  for (const el of doc.querySelectorAll('script, style, iframe, object, embed, form, input, button')) {
    el.remove();
  }
  for (const el of doc.querySelectorAll('*')) {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      if (name.startsWith('on') || (name === 'href' && attr.value.trim().toLowerCase().startsWith('javascript:'))) {
        el.removeAttribute(attr.name);
      }
    }
    if (el.tagName === 'A') {
      el.setAttribute('target', '_blank');
      el.setAttribute('rel', 'noopener noreferrer');
    }
  }
  return doc.body.innerHTML;
}

export function identifierUrl(scheme: string, value: string): string | null {
  const key = scheme.toLowerCase();
  const v = encodeURIComponent(value.trim());
  switch (key) {
    case 'isbn':
      return `https://www.worldcat.org/isbn/${v}`;
    case 'goodreads':
      return `https://www.goodreads.com/book/show/${v}`;
    case 'amazon':
      return `https://www.amazon.com/dp/${v}`;
    case 'amazon_es':
      return `https://www.amazon.es/dp/${v}`;
    case 'google':
      return `https://books.google.com/books?id=${v}`;
    case 'doi':
      return `https://doi.org/${value.trim()}`;
    case 'arxiv':
      return `https://arxiv.org/abs/${v}`;
    case 'uri':
    case 'url':
      return /^https?:\/\//i.test(value) ? value : null;
    default:
      return null;
  }
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('No se pudo leer el archivo'));
    reader.readAsDataURL(file);
  });
}
