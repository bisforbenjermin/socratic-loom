// server/src/storage.ts
// StorageService interface + FileStorageService implementation.
// All data lives under ~/.socratic-loom/ as JSON files.
// The event log is per-project JSONL (append-only, never read-modify-write).

import { readFile, writeFile, mkdir, readdir, unlink } from 'node:fs/promises';
import { appendFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type {
  Project,
  Session,
  Exchange,
  MasterContext,
  CompositeOutline,
  Advisor,
  EventLogEntry,
  EventType,
} from '@shared/types';

// ─── INTERFACE ───────────────────────────────────────────

export interface StorageService {
  // Projects
  getProject(id: string): Promise<Project | null>;
  saveProject(project: Project): Promise<void>;
  listProjects(): Promise<Project[]>;

  // Sessions
  getSession(id: string): Promise<Session | null>;
  saveSession(session: Session): Promise<void>;

  // Exchanges
  getExchange(id: string): Promise<Exchange | null>;
  saveExchange(exchange: Exchange): Promise<void>;

  // MasterContext — keyed by contentHash (content-addressable versioning)
  getMasterContext(contentHash: string): Promise<MasterContext | null>;
  saveMasterContext(context: MasterContext): Promise<void>;

  // Composites
  getComposite(id: string): Promise<CompositeOutline | null>;
  saveComposite(composite: CompositeOutline): Promise<void>;
  listComposites(projectId: string): Promise<CompositeOutline[]>;

  // Advisors
  getAdvisor(id: string): Promise<Advisor | null>;
  saveAdvisor(advisor: Advisor): Promise<void>;
  listAdvisors(): Promise<Advisor[]>;
  deleteAdvisor(id: string): Promise<void>;

  // Event log — append-only JSONL, one file per project
  appendEvent<T extends EventType>(entry: EventLogEntry<T>): Promise<void>;
  listEvents(projectId: string): Promise<EventLogEntry[]>;
}

// ─── FILE STORAGE IMPLEMENTATION ─────────────────────────

/**
 * Persists all data as JSON/JSONL files under ~/.socratic-loom/.
 *
 * Directory layout:
 *   ~/.socratic-loom/
 *     projects/     {id}.json
 *     sessions/     {id}.json
 *     exchanges/    {id}.json
 *     contexts/     {contentHash}.json
 *     composites/   {id}.json
 *     advisors/     {id}.json
 *     events/       {projectId}.jsonl
 *
 * Use FileStorageService.create() to get an initialised instance.
 */
export class FileStorageService implements StorageService {
  private readonly base: string;

  private constructor(baseDir: string) {
    this.base = baseDir;
  }

  /** Factory — ensures all subdirectories exist before returning the instance. */
  static async create(baseDir?: string): Promise<FileStorageService> {
    const root = baseDir ?? join(homedir(), '.socratic-loom');
    const subdirs = ['projects', 'sessions', 'exchanges', 'contexts', 'composites', 'advisors', 'events'];
    await Promise.all(subdirs.map((d) => mkdir(join(root, d), { recursive: true })));
    return new FileStorageService(root);
  }

  // ── helpers ─────────────────────────────────────────────

  private path(subdir: string, filename: string): string {
    return join(this.base, subdir, filename);
  }

  private async readJson<T>(subdir: string, filename: string): Promise<T | null> {
    try {
      const raw = await readFile(this.path(subdir, filename), 'utf8');
      return JSON.parse(raw) as T;
    } catch (err: unknown) {
      if (isNodeError(err) && err.code === 'ENOENT') return null;
      throw err;
    }
  }

  private async writeJson<T>(subdir: string, filename: string, data: T): Promise<void> {
    await writeFile(this.path(subdir, filename), JSON.stringify(data, null, 2), 'utf8');
  }

  /** Read all *.json files in a subdirectory and parse them as T[]. */
  private async readAll<T>(subdir: string): Promise<T[]> {
    const dir = join(this.base, subdir);
    let entries: string[];
    try {
      entries = await readdir(dir);
    } catch {
      return [];
    }
    const results = await Promise.all(
      entries
        .filter((f) => f.endsWith('.json'))
        .map((f) => this.readJson<T>(subdir, f)),
    );
    return results.filter((r): r is NonNullable<typeof r> => r !== null);
  }

  // ── Projects ─────────────────────────────────────────────

  async getProject(id: string): Promise<Project | null> {
    return this.readJson<Project>('projects', `${id}.json`);
  }

  async saveProject(project: Project): Promise<void> {
    await this.writeJson('projects', `${project.id}.json`, project);
  }

  async listProjects(): Promise<Project[]> {
    const all = await this.readAll<Project>('projects');
    return all.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  // ── Sessions ─────────────────────────────────────────────

  async getSession(id: string): Promise<Session | null> {
    return this.readJson<Session>('sessions', `${id}.json`);
  }

  async saveSession(session: Session): Promise<void> {
    await this.writeJson('sessions', `${session.id}.json`, session);
  }

  // ── Exchanges ────────────────────────────────────────────

  async getExchange(id: string): Promise<Exchange | null> {
    return this.readJson<Exchange>('exchanges', `${id}.json`);
  }

  async saveExchange(exchange: Exchange): Promise<void> {
    await this.writeJson('exchanges', `${exchange.id}.json`, exchange);
  }

  // ── MasterContext (content-addressable) ──────────────────

  async getMasterContext(contentHash: string): Promise<MasterContext | null> {
    return this.readJson<MasterContext>('contexts', `${contentHash}.json`);
  }

  async saveMasterContext(context: MasterContext): Promise<void> {
    // Filename is the contentHash — identical content will naturally deduplicate.
    await this.writeJson('contexts', `${context.contentHash}.json`, context);
  }

  // ── Composites ───────────────────────────────────────────

  async getComposite(id: string): Promise<CompositeOutline | null> {
    return this.readJson<CompositeOutline>('composites', `${id}.json`);
  }

  async saveComposite(composite: CompositeOutline): Promise<void> {
    await this.writeJson('composites', `${composite.id}.json`, composite);
  }

  async listComposites(projectId: string): Promise<CompositeOutline[]> {
    const all = await this.readAll<CompositeOutline>('composites');
    return all
      .filter((c) => c.projectId === projectId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  // ── Advisors ─────────────────────────────────────────────

  async getAdvisor(id: string): Promise<Advisor | null> {
    return this.readJson<Advisor>('advisors', `${id}.json`);
  }

  async saveAdvisor(advisor: Advisor): Promise<void> {
    await this.writeJson('advisors', `${advisor.id}.json`, advisor);
  }

  async listAdvisors(): Promise<Advisor[]> {
    return this.readAll<Advisor>('advisors');
  }

  async deleteAdvisor(id: string): Promise<void> {
    try {
      await unlink(this.path('advisors', `${id}.json`));
    } catch (err: unknown) {
      if (isNodeError(err) && err.code === 'ENOENT') return; // already gone
      throw err;
    }
  }

  // ── Event log (append-only JSONL) ────────────────────────

  async appendEvent<T extends EventType>(entry: EventLogEntry<T>): Promise<void> {
    const line = JSON.stringify(entry) + '\n';
    await appendFile(this.path('events', `${entry.projectId}.jsonl`), line, 'utf8');
  }

  async listEvents(projectId: string): Promise<EventLogEntry[]> {
    let raw: string;
    try {
      raw = await readFile(this.path('events', `${projectId}.jsonl`), 'utf8');
    } catch (err: unknown) {
      if (isNodeError(err) && err.code === 'ENOENT') return [];
      throw err;
    }

    const events: EventLogEntry[] = [];
    for (const line of raw.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        events.push(JSON.parse(trimmed) as EventLogEntry);
      } catch {
        // Skip malformed lines — the log is append-only and must never crash reads.
        console.warn('[StorageService] Skipped malformed event log line:', trimmed.slice(0, 80));
      }
    }
    return events;
  }
}

// ─── UTILITY ─────────────────────────────────────────────

function isNodeError(err: unknown): err is NodeJS.ErrnoException {
  return err instanceof Error && 'code' in err;
}
