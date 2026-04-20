import Database from "better-sqlite3";
import { nanoid } from "nanoid";
import { AnalysisResult } from "./types.js";

export class AnalysisStore {
  private readonly db: Database.Database;

  constructor() {
    this.db = new Database("greencompute.db");
    this.init();
  }

  private init(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS analyses (
        id TEXT PRIMARY KEY,
        repoUrl TEXT NOT NULL,
        status TEXT NOT NULL,
        progress INTEGER NOT NULL,
        statusMessage TEXT NOT NULL,
        createdAt TEXT NOT NULL,
        updatedAt TEXT NOT NULL,
        data_json TEXT NOT NULL
      )
    `);
  }

  create(repoUrl: string): AnalysisResult {
    const now = new Date().toISOString();
    const id = nanoid();
    const record: AnalysisResult = {
      id,
      repoUrl,
      status: "queued",
      progress: 0,
      statusMessage: "Queued for analysis",
      createdAt: now,
      updatedAt: now,
      findings: [],
      suggestions: [],
      errors: []
    };

    const stmt = this.db.prepare(`
      INSERT INTO analyses (id, repoUrl, status, progress, statusMessage, createdAt, updatedAt, data_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      record.id,
      record.repoUrl,
      record.status,
      record.progress,
      record.statusMessage,
      record.createdAt,
      record.updatedAt,
      JSON.stringify(record)
    );

    return record;
  }

  update(id: string, update: Partial<AnalysisResult>): AnalysisResult | undefined {
    const existing = this.get(id);
    if (!existing) {
      return undefined;
    }

    const next: AnalysisResult = {
      ...existing,
      ...update,
      updatedAt: new Date().toISOString()
    };

    const stmt = this.db.prepare(`
      UPDATE analyses 
      SET status = ?, progress = ?, statusMessage = ?, updatedAt = ?, data_json = ?
      WHERE id = ?
    `);

    stmt.run(
      next.status,
      next.progress,
      next.statusMessage,
      next.updatedAt,
      JSON.stringify(next),
      id
    );

    return next;
  }

  get(id: string): AnalysisResult | undefined {
    const stmt = this.db.prepare("SELECT data_json FROM analyses WHERE id = ?");
    const row = stmt.get(id) as { data_json: string } | undefined;

    if (!row) {
      return undefined;
    }

    return JSON.parse(row.data_json) as AnalysisResult;
  }
}
