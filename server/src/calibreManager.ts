import { spawn, execFile, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import { promisify } from 'node:util';
import type { AppConfig } from './config.js';

const execFileAsync = promisify(execFile);

export type ConnectionMode = 'managed' | 'external';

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

const MAX_LOG_LINES = 150;

function candidateBinDirs(customDir: string | null): string[] {
  const dirs: string[] = [];
  if (customDir) dirs.push(customDir);
  if (process.platform === 'win32') {
    dirs.push(
      'C:\\Program Files\\Calibre2',
      'C:\\Program Files (x86)\\Calibre2',
      path.join(process.env.LOCALAPPDATA || '', 'Calibre2')
    );
  } else if (process.platform === 'darwin') {
    dirs.push('/Applications/calibre.app/Contents/MacOS');
  } else {
    dirs.push('/usr/bin', '/usr/local/bin', '/opt/calibre');
  }
  return dirs.filter(Boolean);
}

function findBinary(name: string, customDir: string | null): string {
  const exe = process.platform === 'win32' ? `${name}.exe` : name;
  for (const dir of candidateBinDirs(customDir)) {
    const full = path.join(dir, exe);
    if (fs.existsSync(full)) return full;
  }
  return exe;
}

function probeUrl(urlStr: string, timeoutMs = 1500, authHeader?: string): Promise<{ ok: boolean; status: number }> {
  return new Promise((resolve) => {
    try {
      const parsed = new URL(urlStr);
      const client = parsed.protocol === 'https:' ? https : http;
      const req = client.request(
        parsed,
        {
          method: 'GET',
          timeout: timeoutMs,
          headers: authHeader ? { Authorization: authHeader } : undefined,
        },
        (res) => {
          res.resume();
          resolve({ ok: (res.statusCode ?? 0) >= 200 && (res.statusCode ?? 0) < 400, status: res.statusCode ?? 0 });
        }
      );
      req.on('timeout', () => {
        req.destroy();
        resolve({ ok: false, status: 0 });
      });
      req.on('error', () => resolve({ ok: false, status: 0 }));
      req.end();
    } catch {
      resolve({ ok: false, status: 0 });
    }
  });
}

export class CalibreManager {
  private config: AppConfig;
  private child: ChildProcess | null = null;
  private mode: ConnectionMode = 'managed';
  private targetBaseUrl = '';
  private targetHasPrefix = true;
  private connected = false;
  private starting = false;
  private error: string | null = null;
  private calibreVersion: string | null = null;
  private calibreServerBin: string;
  private calibreDebugBin: string;
  private discoveredLibraries: DiscoveredLibrary[] = [];
  private selectedLibraries: string[];
  private enableLocalWrite: boolean;
  private externalAuthHeader: string | null = null;
  private logs: string[] = [];

  constructor(config: AppConfig) {
    this.config = config;
    this.calibreServerBin = findBinary('calibre-server', config.calibreBinDir);
    this.calibreDebugBin = findBinary('calibre-debug', config.calibreBinDir);
    this.selectedLibraries = [...config.calibreLibraries];
    this.enableLocalWrite = config.enableLocalWrite;
    if (config.externalUsername && config.externalPassword) {
      this.externalAuthHeader =
        'Basic ' + Buffer.from(`${config.externalUsername}:${config.externalPassword}`).toString('base64');
    }
  }

  private pushLog(line: string): void {
    const clean = line.trim();
    if (!clean) return;
    const stamped = `[${new Date().toLocaleTimeString()}] ${clean}`;
    this.logs.push(stamped);
    if (this.logs.length > MAX_LOG_LINES) {
      this.logs.splice(0, this.logs.length - MAX_LOG_LINES);
    }
  }

  async discoverLocalInstallation(): Promise<void> {
    const pyScript = [
      'import json, os',
      'from calibre.constants import __version__',
      'from calibre.utils.config import prefs',
      'from calibre.gui2 import gprefs',
      'raw = [prefs.get("library_path")] + list((gprefs.get("library_usage_stats") or {}).keys())',
      'seen = []',
      'for p in raw:',
      '    if not p: continue',
      '    n = os.path.normpath(p)',
      '    if n not in seen: seen.append(n)',
      'libs = [{"name": os.path.basename(p) or p, "path": p, "exists": os.path.exists(os.path.join(p, "metadata.db"))} for p in seen]',
      'print(json.dumps({"version": __version__, "libraries": libs}))',
    ].join('\n');

    try {
      const { stdout } = await execFileAsync(this.calibreDebugBin, ['-c', pyScript], {
        timeout: 12000,
        windowsHide: true,
      });
      const lines = stdout.trim().split(/\r?\n/);
      const lastJson = lines[lines.length - 1];
      const parsed = JSON.parse(lastJson) as { version?: string; libraries?: DiscoveredLibrary[] };
      this.calibreVersion = parsed.version ?? null;
      this.discoveredLibraries = Array.isArray(parsed.libraries) ? parsed.libraries : [];
      this.pushLog(
        `Detectado Calibre ${this.calibreVersion ?? 'desconocido'} con ${this.discoveredLibraries.length} biblioteca(s) locales.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.pushLog(`No se pudo inspeccionar calibre-debug: ${msg}`);
    }
  }

  async initialize(): Promise<void> {
    await this.discoverLocalInstallation();

    if (this.config.calibreServerUrl) {
      await this.connectExternal(this.config.calibreServerUrl);
      return;
    }

    // If user didn't pass explicit libraries and Calibre Desktop's built-in Content Server
    // is already running on :8080, attach to it to avoid concurrent SQLite access conflicts.
    if (this.selectedLibraries.length === 0) {
      const existing = await probeUrl('http://127.0.0.1:8080/ajax/library-info', 1000);
      if (existing.ok) {
        this.pushLog('Detectado calibre-server activo en http://127.0.0.1:8080; conectando en modo externo.');
        await this.connectExternal('http://127.0.0.1:8080');
        return;
      }
    }

    await this.startManaged();
  }

  async startManaged(libraries?: string[], enableLocalWrite?: boolean): Promise<void> {
    await this.stopManaged();

    if (libraries !== undefined) {
      this.selectedLibraries = libraries.filter(Boolean);
    }
    if (enableLocalWrite !== undefined) {
      this.enableLocalWrite = enableLocalWrite;
    }

    this.mode = 'managed';
    this.starting = true;
    this.connected = false;
    this.error = null;
    this.targetBaseUrl = `http://127.0.0.1:${this.config.calibrePort}`;
    this.targetHasPrefix = true;

    const args = [
      '--listen-on',
      '127.0.0.1',
      '--port',
      String(this.config.calibrePort),
      '--url-prefix',
      '/calibre',
      '--max-request-body-size',
      '500',
      '--disable-use-bonjour',
      '--shutdown-timeout',
      '2',
    ];
    if (this.enableLocalWrite) {
      args.push('--enable-local-write');
    }
    if (this.selectedLibraries.length > 0) {
      args.push(...this.selectedLibraries);
    }

    this.pushLog(`Iniciando calibre-server gestionado en puerto ${this.config.calibrePort}...`);

    try {
      const child = spawn(this.calibreServerBin, args, {
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      this.child = child;

      child.stdout?.on('data', (chunk: Buffer) => {
        for (const line of chunk.toString('utf8').split(/\r?\n/)) {
          this.pushLog(`[calibre-server] ${line}`);
        }
      });
      child.stderr?.on('data', (chunk: Buffer) => {
        for (const line of chunk.toString('utf8').split(/\r?\n/)) {
          this.pushLog(`[calibre-server] ${line}`);
        }
      });
      child.on('exit', (code, signal) => {
        this.pushLog(`calibre-server finalizado (code=${code}, signal=${signal})`);
        if (this.child === child) {
          this.child = null;
          this.connected = false;
          this.starting = false;
          if (code && code !== 0) {
            this.error = `calibre-server salió con código ${code}. Revisa los logs o conecta a un servidor existente.`;
          }
        }
      });
      child.on('error', (err) => {
        this.pushLog(`Error lanzando calibre-server: ${err.message}`);
        this.error = `No se pudo ejecutar calibre-server (${this.calibreServerBin}): ${err.message}`;
        this.starting = false;
        this.connected = false;
      });

      const deadline = Date.now() + 20000;
      const healthUrl = `${this.targetBaseUrl}/calibre/ajax/library-info`;
      while (Date.now() < deadline) {
        if (!this.child) break;
        const probe = await probeUrl(healthUrl, 1000);
        if (probe.ok) {
          this.connected = true;
          this.starting = false;
          this.error = null;
          this.pushLog(`calibre-server listo en ${this.targetBaseUrl}/calibre`);
          return;
        }
        await new Promise((r) => setTimeout(r, 350));
      }

      this.starting = false;
      if (!this.connected && !this.error) {
        this.error = 'Tiempo de espera agotado iniciando calibre-server.';
      }
    } catch (err) {
      this.starting = false;
      this.connected = false;
      this.error = err instanceof Error ? err.message : String(err);
    }
  }

  async connectExternal(rawUrl: string, username?: string | null, password?: string | null): Promise<void> {
    await this.stopManaged();

    const cleaned = rawUrl.trim().replace(/\/+$/, '');
    this.mode = 'external';
    this.starting = true;
    this.connected = false;
    this.error = null;
    this.targetBaseUrl = cleaned;
    this.targetHasPrefix = false;

    if (username && password) {
      this.externalAuthHeader = 'Basic ' + Buffer.from(`${username}:${password}`).toString('base64');
    } else if (username === '' || username === null) {
      this.externalAuthHeader = null;
    }

    const probe = await probeUrl(`${cleaned}/ajax/library-info`, 3000, this.externalAuthHeader ?? undefined);
    this.starting = false;
    if (probe.ok || probe.status === 401) {
      this.connected = probe.ok;
      if (probe.status === 401) {
        this.error = 'El servidor externo requiere autenticación (usuario/contraseña).';
      } else {
        this.pushLog(`Conectado a calibre-server externo en ${cleaned}`);
      }
    } else {
      this.connected = false;
      this.error = `No se pudo conectar con ${cleaned} (status=${probe.status || 'sin respuesta'}).`;
    }
  }

  async configure(req: ConnectRequest): Promise<CalibreSystemStatus> {
    if (req.mode === 'external') {
      if (!req.externalUrl) {
        throw new Error('Debes indicar externalUrl para modo externo.');
      }
      await this.connectExternal(req.externalUrl, req.username, req.password);
    } else {
      await this.startManaged(req.libraries, req.enableLocalWrite);
    }
    return this.getStatus();
  }

  async restart(): Promise<CalibreSystemStatus> {
    if (this.mode === 'managed') {
      await this.startManaged();
    } else if (this.targetBaseUrl) {
      await this.connectExternal(this.targetBaseUrl);
    }
    return this.getStatus();
  }

  async stopManaged(): Promise<void> {
    const child = this.child;
    if (!child) return;
    this.child = null;
    await new Promise<void>((resolve) => {
      const timer = setTimeout(() => {
        try {
          child.kill('SIGKILL');
        } catch {
          // ignore
        }
        resolve();
      }, 3000);
      child.once('exit', () => {
        clearTimeout(timer);
        resolve();
      });
      try {
        child.kill('SIGTERM');
      } catch {
        clearTimeout(timer);
        resolve();
      }
    });
  }

  getProxyTarget(): { baseUrl: string; hasPrefix: boolean; authHeader: string | null } {
    return {
      baseUrl: this.targetBaseUrl,
      hasPrefix: this.targetHasPrefix,
      authHeader: this.mode === 'external' ? this.externalAuthHeader : null,
    };
  }

  getStatus(): CalibreSystemStatus {
    return {
      mode: this.mode,
      connected: this.connected,
      starting: this.starting,
      error: this.error,
      calibreVersion: this.calibreVersion,
      calibreBinPath: this.calibreServerBin,
      targetBaseUrl: this.targetBaseUrl,
      targetHasPrefix: this.targetHasPrefix,
      // In managed mode with --url-prefix=/calibre, same-origin /calibre/ serves the official reader directly!
      readerBaseUrl: this.targetHasPrefix ? '/calibre' : this.targetBaseUrl,
      enableLocalWrite: this.enableLocalWrite,
      selectedLibraries: [...this.selectedLibraries],
      discoveredLibraries: [...this.discoveredLibraries],
      logs: [...this.logs],
    };
  }
}
