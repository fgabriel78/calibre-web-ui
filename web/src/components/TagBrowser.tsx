import { useMemo, useState } from 'react';
import {
  BookMarked,
  Building2,
  ChevronDown,
  ChevronRight,
  FileType,
  Globe,
  Hash,
  MinusCircle,
  Search,
  Star,
  Tag,
  User,
  X,
} from 'lucide-react';
import type { TagBrowserData, TagBrowserItem, TagBrowserNode } from '../types/calibre';
import { escapeCalibreSearchValue } from '../utils/format';

interface TagBrowserProps {
  data: TagBrowserData | null;
  loading: boolean;
  sortBy: 'name' | 'popularity' | 'rating';
  onSortByChange: (sortBy: 'name' | 'popularity' | 'rating') => void;
  activeSearch: string;
  onSelectSearch: (expr: string, mode: 'replace' | 'and' | 'not') => void;
  onClose?: () => void;
}

function categoryIcon(cat: string) {
  switch (cat) {
    case 'authors':
      return <User className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />;
    case 'series':
      return <BookMarked className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />;
    case 'tags':
      return <Tag className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />;
    case 'formats':
      return <FileType className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />;
    case 'publisher':
      return <Building2 className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />;
    case 'rating':
      return <Star className="h-3.5 w-3.5 text-amber-500" />;
    case 'languages':
      return <Globe className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />;
    default:
      return <Hash className="h-3.5 w-3.5 text-[var(--ink-secondary)]" />;
  }
}

function buildItemSearchExpression(item: TagBrowserItem): string | null {
  if (item.search_expression) return item.search_expression;
  if (item.is_category || item.is_first_letter) return null;
  const field = item.category;
  const raw = item.original_name || item.name || '';
  if (!field || !raw) return null;
  if (field === 'rating') {
    const stars = (raw.match(/★/g) || []).length;
    if (stars >= 1 && stars <= 5) return `rating:${stars}`;
    if (raw.toLowerCase().includes('unrated') || raw.toLowerCase().includes('sin')) return 'rating:false';
  }
  if (item.is_hierarchical) {
    return `${field}:"=.${escapeCalibreSearchValue(raw)}"`;
  }
  return `${field}:"=${escapeCalibreSearchValue(raw)}"`;
}

export function TagBrowser({
  data,
  loading,
  sortBy,
  onSortByChange,
  activeSearch,
  onSelectSearch,
  onClose,
}: TagBrowserProps) {
  const [filterText, setFilterText] = useState('');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const toggleNode = (id: string) => {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const normalizedFilter = filterText.trim().toLowerCase();

  const visibleRootChildren = useMemo(() => {
    if (!data?.root?.children) return [];
    if (!normalizedFilter) return data.root.children;

    const filterNode = (node: TagBrowserNode): TagBrowserNode | null => {
      const item = node.id ? data.item_map[node.id] : undefined;
      const selfMatches = item ? item.name.toLowerCase().includes(normalizedFilter) : false;
      const filteredKids = (node.children || [])
        .map(filterNode)
        .filter((n): n is TagBrowserNode => n !== null);
      if (selfMatches || filteredKids.length > 0) {
        return { ...node, children: filteredKids };
      }
      return null;
    };

    return data.root.children
      .map(filterNode)
      .filter((n): n is TagBrowserNode => n !== null);
  }, [data, normalizedFilter]);

  const renderNode = (node: TagBrowserNode, depth: number) => {
    if (!node.id || !data) return null;
    const item = data.item_map[node.id];
    if (!item) return null;

    const hasChildren = Boolean(node.children && node.children.length > 0);
    const isExpanded = Boolean(normalizedFilter) || Boolean(expanded[node.id]);
    const expr = buildItemSearchExpression(item);
    const isActive = Boolean(expr && activeSearch.includes(expr));

    return (
      <div key={node.id}>
        <div
          style={{ paddingLeft: `${depth * 12 + 8}px` }}
          className={`group flex items-center gap-1.5 rounded-md py-1 pr-2 text-xs transition ${
            isActive
              ? 'bg-amber-500/15 font-semibold text-amber-800 dark:text-amber-300'
              : 'hover:bg-[var(--surface-subtle)]'
          }`}
        >
          {hasChildren ? (
            <button
              type="button"
              onClick={() => toggleNode(node.id!)}
              className="flex h-4 w-4 shrink-0 items-center justify-center rounded text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              {isExpanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            </button>
          ) : (
            <span className="h-4 w-4 shrink-0" />
          )}

          {item.is_category && <span className="shrink-0">{categoryIcon(item.category)}</span>}

          <button
            type="button"
            onClick={(e) => {
              if (item.is_category || item.is_first_letter) {
                if (hasChildren) toggleNode(node.id!);
                return;
              }
              if (!expr) return;
              if (e.shiftKey) {
                onSelectSearch(expr, 'not');
              } else if (e.ctrlKey || e.metaKey) {
                onSelectSearch(expr, 'and');
              } else {
                onSelectSearch(expr, 'replace');
              }
            }}
            title={
              expr
                ? `${item.name} — Clic: filtrar | Ctrl+clic: combinar | Shift+clic: excluir`
                : item.name
            }
            className={`min-w-0 flex-1 truncate text-left ${
              item.is_category ? 'font-semibold text-[var(--ink-primary)]' : 'text-[var(--ink-primary)]/90'
            }`}
          >
            {item.name}
          </button>

          {expr && (
            <button
              type="button"
              onClick={() => onSelectSearch(expr, 'not')}
              title={`Excluir "${item.name}"`}
              className="hidden shrink-0 rounded p-0.5 text-[var(--ink-secondary)] hover:text-rose-600 group-hover:inline-flex"
            >
              <MinusCircle className="h-3 w-3" />
            </button>
          )}

          {typeof item.count === 'number' && (
            <span className="shrink-0 rounded-full bg-[var(--surface-subtle)] px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-[var(--ink-secondary)]">
              {item.count}
            </span>
          )}
        </div>

        {hasChildren && isExpanded && (
          <div>{node.children!.map((child) => renderNode(child, depth + 1))}</div>
        )}
      </div>
    );
  };

  return (
    <aside className="flex h-full w-full flex-col border-r border-[var(--surface-border)] bg-[var(--surface-card)]">
      <div className="flex items-center justify-between border-b border-[var(--surface-border)] px-3 py-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
          Explorador de etiquetas
        </span>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Filter & Sort Controls */}
      <div className="space-y-1.5 border-b border-[var(--surface-border)] p-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-secondary)]" />
          <input
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filtrar categorías…"
            className="h-8 w-full rounded-md border border-[var(--surface-border)] bg-[var(--surface-bg)] pl-8 pr-7 text-xs focus:border-amber-600 focus:outline-none"
          />
          {filterText && (
            <button
              type="button"
              onClick={() => setFilterText('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ink-secondary)]"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        <div className="flex items-center justify-between text-[11px] text-[var(--ink-secondary)]">
          <span>Ordenar por:</span>
          <select
            value={sortBy}
            onChange={(e) => onSortByChange(e.target.value as 'name' | 'popularity' | 'rating')}
            className="rounded border border-[var(--surface-border)] bg-[var(--surface-subtle)] px-1.5 py-0.5 text-[11px] focus:outline-none"
          >
            <option value="name">Nombre</option>
            <option value="popularity">Popularidad</option>
            <option value="rating">Valoración</option>
          </select>
        </div>
      </div>

      {/* Tree */}
      <div className="flex-1 overflow-y-auto p-1.5">
        {loading && !data ? (
          <div className="space-y-2 p-2">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-6 animate-pulse rounded bg-[var(--surface-subtle)]" />
            ))}
          </div>
        ) : visibleRootChildren.length === 0 ? (
          <div className="p-4 text-center text-xs text-[var(--ink-secondary)]">
            No se encontraron categorías.
          </div>
        ) : (
          visibleRootChildren.map((node) => renderNode(node, 0))
        )}
      </div>

      <div className="border-t border-[var(--surface-border)] px-3 py-1.5 text-[10px] text-[var(--ink-secondary)]">
        Clic: filtrar · Ctrl+clic: añadir · Shift+clic: excluir
      </div>
    </aside>
  );
}
