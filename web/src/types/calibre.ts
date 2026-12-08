export type ConnectionMode = 'managed' | 'external';
export type UIMode = 'modern' | 'desktop';
export type ViewMode = 'grid' | 'table';

export interface DiscoveredLibrary {
  name: string;
  path: string;
  exists: boolean;
}

export interface CalibreSystemStatus {
  mode: ConnectionMode;
  connected: boolean;
  starting: boolean;
  error: string | null;
  calibreVersion: string | null;
  calibreBinPath: string | null;
  targetBaseUrl: string;
  targetHasPrefix: boolean;
  readerBaseUrl: string;
  enableLocalWrite: boolean;
  selectedLibraries: string[];
  discoveredLibraries: DiscoveredLibrary[];
  logs: string[];
}

export interface ConnectRequest {
  mode: ConnectionMode;
  externalUrl?: string;
  libraries?: string[];
  enableLocalWrite?: boolean;
  username?: string | null;
  password?: string | null;
}

export interface FieldMetadata {
  name: string;
  label: string;
  datatype:
    | 'text'
    | 'series'
    | 'datetime'
    | 'enumeration'
    | 'float'
    | 'int'
    | 'rating'
    | 'bool'
    | 'comments'
    | 'composite';
  is_custom: boolean;
  is_multiple: Record<string, string> | false | null;
  is_category?: boolean;
  is_editable?: boolean;
  kind?: string;
  display?: {
    enum_values?: string[];
    enum_colors?: string[];
    allow_half_stars?: boolean;
    interpret_as?: string;
    date_format?: string;
    description?: string;
    [key: string]: unknown;
  };
  search_terms?: string[];
  colnum?: number;
}

export interface FormatMetadataEntry {
  size?: number;
  mtime?: string;
  path?: string;
}

export interface UserMetadataEntry extends FieldMetadata {
  '#value#': unknown;
  '#extra#'?: unknown;
}

export interface BookMetadata {
  id?: number;
  application_id?: number;
  title: string;
  title_sort?: string;
  authors: string[];
  author_sort?: string;
  author_sort_map?: Record<string, string>;
  author_link_map?: Record<string, string>;
  publisher?: string | null;
  pubdate?: string | null;
  timestamp?: string | null;
  last_modified?: string | null;
  series?: string | null;
  series_index?: number | null;
  rating?: number | null; // 0-10 in Calibre interface-data
  tags?: string[];
  languages?: string[];
  lang_names?: Record<string, string>;
  identifiers?: Record<string, string>;
  comments?: string | null;
  formats?: string[];
  format_sizes?: Record<string, number>;
  format_metadata?: Record<string, FormatMetadataEntry>;
  user_metadata?: Record<string, UserMetadataEntry>;
  uuid?: string;
  cover?: string;
  thumbnail?: string;
  has_cover?: boolean;
  [key: string]: unknown;
}

export interface SearchResult {
  total_num: number;
  sort_order: string;
  num_books_without_search: number;
  offset: number;
  num: number;
  sort: string;
  base_url?: string;
  query: string | null;
  library_id: string;
  book_ids: number[];
  vl: string;
}

export interface LibraryInitData {
  library_id: string;
  library_map?: Record<string, string>;
  default_library_id?: string;
  metadata_writable_library_ids?: string[];
  output_format?: string;
  input_formats?: Record<string, boolean>;
  search_result: SearchResult;
  sortable_fields: [string, string][];
  field_metadata: Record<string, FieldMetadata>;
  virtual_libraries: Record<string, string>;
  bools_are_tristate?: boolean;
  book_display_fields: string[];
  fts_enabled?: boolean;
  metadata: Record<string, BookMetadata>;
}

export interface MoreBooksResponse {
  search_result: SearchResult;
  metadata: Record<string, BookMetadata>;
}

export interface TagBrowserNode {
  id: string | null;
  children?: TagBrowserNode[];
}

export interface TagBrowserItem {
  category: string;
  name: string;
  original_name?: string;
  count?: number;
  avg_rating?: number;
  is_category?: boolean;
  is_first_letter?: boolean;
  is_hierarchical?: boolean;
  is_editable?: boolean;
  is_searchable?: boolean;
  tooltip?: string;
  search_expression?: string;
  id?: number | string;
}

export interface TagBrowserData {
  root: TagBrowserNode;
  item_map: Record<string, TagBrowserItem>;
}

export interface AddBookResponse {
  id: string;
  filename: string;
  title?: string;
  authors?: string[];
  languages?: string[];
  book_id?: number;
  duplicates?: Array<{ title: string; authors: string[] }>;
}

export interface DownloadedMetadataCandidate {
  title?: string;
  authors?: string[];
  publisher?: string;
  pubdate?: string;
  series?: string;
  series_index?: number;
  rating?: number;
  tags?: string[];
  identifiers?: Record<string, string>;
  languages?: string[];
  comments?: string;
  merged_comments?: string;
}

export interface MetadataDownloadStatus {
  running: boolean;
  ok?: boolean;
  was_aborted?: boolean;
  traceback?: string;
  log?: string;
  results?: DownloadedMetadataCandidate[];
  ignore_fields?: string[];
  covers?: Array<{
    num: number;
    source: string;
    width: number;
    height: number;
  }>;
}

export interface ConversionBookData {
  book_id: number;
  title: string;
  authors: string[];
  input_formats: string[];
  output_formats: string[];
  profiles: {
    input: Record<string, { name: string; description: string }>;
    output: Record<string, { name: string; description: string }>;
  };
  conversion_options: {
    options: Record<string, unknown>;
    defaults: Record<string, unknown>;
    disabled: string[];
    help: Record<string, string>;
    input_plugin_name: string;
    output_plugin_name: string;
  };
}

export interface ConversionJobStatus {
  running: boolean;
  percent?: number;
  msg?: string;
  ok?: boolean;
  was_aborted?: boolean;
  traceback?: string;
  log?: string;
  fmt?: string;
  size?: number;
}

export interface CopyToLibraryResponse {
  [bookId: string]: {
    ok: boolean;
    payload: unknown;
  };
}
