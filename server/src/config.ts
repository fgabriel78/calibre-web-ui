import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface AppConfig {
  port: number;
  host: string;
  calibrePort: number;
  calibreServerUrl: string | null;
  calibreBinDir: string | null;
  calibreLibraries: string[];
  enableLocalWrite: boolean;
  allowSystemMutations: boolean;
  externalUsername: string | null;
  externalPassword: string | null;
  webDistDir: string;
}

function parseLibraryList(raw: string | undefined): string[] {
  if (!raw || !raw.trim()) return [];
  return raw
    .split(process.platform === 'win32' ? ';' : ':')
    .map((item) => item.trim())
    .filter(Boolean);
}

export function loadConfig(): AppConfig {
  return {
    port: Number(process.env.PORT || 4173),
    host: process.env.HOST || '127.0.0.1',
    calibrePort: Number(process.env.CALIBRE_PORT || 8081),
    calibreServerUrl: process.env.CALIBRE_SERVER_URL?.trim() || null,
    calibreBinDir: process.env.CALIBRE_BIN_DIR?.trim() || null,
    calibreLibraries: parseLibraryList(process.env.CALIBRE_LIBRARIES),
    enableLocalWrite: process.env.CALIBRE_ENABLE_LOCAL_WRITE !== 'false',
    allowSystemMutations: process.env.ALLOW_SYSTEM_MUTATIONS !== 'false',
    externalUsername: process.env.CALIBRE_USER?.trim() || null,
    externalPassword: process.env.CALIBRE_PASSWORD?.trim() || null,
    webDistDir: path.resolve(__dirname, '../../web/dist'),
  };
}
