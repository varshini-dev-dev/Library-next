import BetterSqlite3 from 'better-sqlite3';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Pool, type PoolClient } from 'pg';
import {
  TIER_BORROW_LIMITS,
  type Book,
  type LibraryStats,
  type LoanRecord,
  type Member,
  type MemberStatus,
  type MembershipTier,
} from './types';

export interface CreateBookInput {
  title: string;
  author: string;
  isbn: string;
  category: string;
  published_year: number;
  shelf_code: string;
  spine_color: string;
  pages: number;
  description: string;
  total_copies: number;
}

export interface UpdateBookInput {
  title?: string;
  author?: string;
  category?: string;
  published_year?: number;
  shelf_code?: string;
  spine_color?: string;
  description?: string;
  total_copies?: number;
}

export interface BookFilters {
  q?: string;
  category?: string;
  availability?: string;
  shelf?: string;
  sort?: string;
}

export interface CreateMemberInput {
  full_name: string;
  email: string;
  phone: string;
  membership_tier: MembershipTier;
  member_code?: string;
}

export interface UpdateMemberInput {
  full_name?: string;
  email?: string;
  phone?: string;
  membership_tier?: MembershipTier;
  status?: MemberStatus;
}

export interface MemberFilters {
  q?: string;
  tier?: string;
  status?: string;
}

export interface LoanFilters {
  status?: string;
  q?: string;
}

export interface IssueLoanInput {
  book_id: number;
  member_id: number;
  loan_days: number;
  notes: string;
}

export interface UpdateLoanInput {
  action: 'return' | 'renew';
  extend_days: number;
}

type OpResult<T> = T | { error: string; status: number };

const SEED_BOOKS: Array<Omit<Book, 'id' | 'created_at'>> = [
  {
    title: 'The Architecture of Light & Timber',
    author: 'Henrik Lindqvist',
    isbn: '978-0-300-18421-1',
    category: 'Architecture & Design',
    published_year: 2021,
    shelf_code: 'A-1',
    spine_color: '#1E3A5F',
    pages: 384,
    description:
      'An architectural monograph examining Nordic civic reading rooms, timber joinery, and daylight modulation in modern libraries.',
    total_copies: 4,
    available_copies: 3,
  },
  {
    title: 'Grid Systems in Graphic Design',
    author: 'Josef Müller-Brockmann',
    isbn: '978-3-7212-0145-1',
    category: 'Architecture & Design',
    published_year: 1996,
    shelf_code: 'A-1',
    spine_color: '#8B2635',
    pages: 176,
    description:
      'Foundational treatise on typographic proportions, spatial grids, and visual clarity for editorial and spatial designers.',
    total_copies: 3,
    available_copies: 2,
  },
  {
    title: 'The Poetics of Space',
    author: 'Gaston Bachelard',
    isbn: '978-0-1431-0752-1',
    category: 'Architecture & Design',
    published_year: 2014,
    shelf_code: 'A-1',
    spine_color: '#2F4F4F',
    pages: 296,
    description:
      'Philosophical inquiry into how intimate architecture—drawers, alcoves, staircases, and bookshelves—shapes human memory.',
    total_copies: 3,
    available_copies: 3,
  },
  {
    title: 'Designing Data-Intensive Applications',
    author: 'Martin Kleppmann',
    isbn: '978-1-4493-7332-0',
    category: 'Computer Science',
    published_year: 2017,
    shelf_code: 'A-2',
    spine_color: '#14532D',
    pages: 616,
    description:
      'Comprehensive guide to the principles behind reliable, scalable, and maintainable distributed data systems.',
    total_copies: 5,
    available_copies: 3,
  },
  {
    title: 'Structure and Interpretation of Computer Programs',
    author: 'Harold Abelson & Gerald Sussman',
    isbn: '978-0-2625-1087-5',
    category: 'Computer Science',
    published_year: 1996,
    shelf_code: 'A-2',
    spine_color: '#3B2F63',
    pages: 657,
    description:
      'Classic computer science text exploring abstraction, recursion, interpreters, and the foundational mechanics of computation.',
    total_copies: 2,
    available_copies: 1,
  },
  {
    title: 'The Art of Doing Science and Engineering',
    author: 'Richard W. Hamming',
    isbn: '978-1-7322-6517-2',
    category: 'Computer Science',
    published_year: 2020,
    shelf_code: 'A-2',
    spine_color: '#7C2D12',
    pages: 432,
    description:
      'Reflections on creative problem-solving, coding theory, and cultivating independent technical taste across a career.',
    total_copies: 2,
    available_copies: 2,
  },
  {
    title: 'Invisible Cities',
    author: 'Italo Calvino',
    isbn: '978-0-1564-5380-6',
    category: 'Literature',
    published_year: 1978,
    shelf_code: 'B-1',
    spine_color: '#0F4C5C',
    pages: 165,
    description:
      'Marco Polo recounts fifty-five imagined cities to Kublai Khan in crystalline prose exploring memory, desire, and signs.',
    total_copies: 4,
    available_copies: 3,
  },
  {
    title: 'Ficciones',
    author: 'Jorge Luis Borges',
    isbn: '978-0-8021-3030-3',
    category: 'Literature',
    published_year: 1994,
    shelf_code: 'B-1',
    spine_color: '#5B2333',
    pages: 174,
    description:
      'Celebrated collection of labyrinthine stories including The Library of Babel, The Garden of Forking Paths, and Tlön.',
    total_copies: 3,
    available_copies: 0,
  },
  {
    title: 'The Name of the Rose',
    author: 'Umberto Eco',
    isbn: '978-0-5441-7656-0',
    category: 'Literature',
    published_year: 2014,
    shelf_code: 'B-1',
    spine_color: '#43382F',
    pages: 536,
    description:
      'Historical mystery set within an octagonal medieval abbey library where rare manuscripts guard a dangerous secret.',
    total_copies: 3,
    available_copies: 2,
  },
  {
    title: 'Meditations',
    author: 'Marcus Aurelius',
    isbn: '978-0-8129-6825-5',
    category: 'Philosophy',
    published_year: 2003,
    shelf_code: 'B-2',
    spine_color: '#1E293B',
    pages: 256,
    description:
      'Private philosophical notebooks of the Roman emperor reflecting on duty, impermanence, attention, and equanimity.',
    total_copies: 4,
    available_copies: 4,
  },
  {
    title: 'Ways of Seeing',
    author: 'John Berger',
    isbn: '978-0-1401-3515-2',
    category: 'Philosophy',
    published_year: 1990,
    shelf_code: 'B-2',
    spine_color: '#6B2D5C',
    pages: 176,
    description:
      'Influential essays examining how photography, oil painting, and visual culture shape how societies interpret reality.',
    total_copies: 3,
    available_copies: 2,
  },
  {
    title: 'The Dawn of Everything',
    author: 'David Graeber & David Wengrow',
    isbn: '978-0-3741-5735-7',
    category: 'History',
    published_year: 2021,
    shelf_code: 'C-1',
    spine_color: '#78350F',
    pages: 704,
    description:
      'Reassessment of archaeological and anthropological evidence revealing diverse forms of early urban and civic organization.',
    total_copies: 3,
    available_copies: 3,
  },
  {
    title: 'The Silk Roads: A New History',
    author: 'Peter Frankopan',
    isbn: '978-1-1019-1237-9',
    category: 'History',
    published_year: 2017,
    shelf_code: 'C-1',
    spine_color: '#9A3412',
    pages: 672,
    description:
      'Panoramic history tracing the trade corridors, libraries, and scholarly networks linking East Asia and the Mediterranean.',
    total_copies: 2,
    available_copies: 1,
  },
  {
    title: 'The Invention of Nature',
    author: 'Andrea Wulf',
    isbn: '978-0-3853-5066-2',
    category: 'Natural Sciences',
    published_year: 2015,
    shelf_code: 'C-2',
    spine_color: '#1B4332',
    pages: 496,
    description:
      'Biography of Alexander von Humboldt and how his global expeditions pioneered modern ecology and Earth system science.',
    total_copies: 3,
    available_copies: 3,
  },
  {
    title: 'Entangled Life',
    author: 'Merlin Sheldrake',
    isbn: '978-0-5255-1031-4',
    category: 'Natural Sciences',
    published_year: 2020,
    shelf_code: 'C-2',
    spine_color: '#3F6212',
    pages: 368,
    description:
      'Exploration of fungal networks, symbiosis, and how subterranean mycelial architectures sustain forest ecosystems.',
    total_copies: 3,
    available_copies: 2,
  },
  {
    title: 'The Order of Time',
    author: 'Carlo Rovelli',
    isbn: '978-0-7352-1610-5',
    category: 'Natural Sciences',
    published_year: 2018,
    shelf_code: 'C-2',
    spine_color: '#1E3A8A',
    pages: 240,
    description:
      'Theoretical physicist unpacks thermodynamics, relativity, and why human perception experiences time as flowing.',
    total_copies: 2,
    available_copies: 2,
  },
];

const SEED_MEMBERS: Array<{
  member_code: string;
  full_name: string;
  email: string;
  phone: string;
  membership_tier: MembershipTier;
  status: MemberStatus;
}> = [
  {
    member_code: 'MEM-1001',
    full_name: 'Elena Rostova',
    email: 'elena.rostova@athenaeum.edu',
    phone: '+1 (415) 555-0142',
    membership_tier: 'Faculty',
    status: 'Active',
  },
  {
    member_code: 'MEM-1002',
    full_name: 'Marcus Vance',
    email: 'marcus.vance@athenaeum.edu',
    phone: '+1 (415) 555-0189',
    membership_tier: 'Scholar',
    status: 'Active',
  },
  {
    member_code: 'MEM-1003',
    full_name: 'Priya Nair',
    email: 'priya.nair@athenaeum.edu',
    phone: '+1 (415) 555-0211',
    membership_tier: 'Scholar',
    status: 'Active',
  },
  {
    member_code: 'MEM-1004',
    full_name: 'Julian Mercer',
    email: 'julian.mercer@athenaeum.edu',
    phone: '+1 (415) 555-0264',
    membership_tier: 'Standard',
    status: 'Active',
  },
  {
    member_code: 'MEM-1005',
    full_name: 'Clara Chen',
    email: 'clara.chen@athenaeum.edu',
    phone: '+1 (415) 555-0308',
    membership_tier: 'Faculty',
    status: 'Active',
  },
  {
    member_code: 'MEM-1006',
    full_name: 'Tomasz Kowalski',
    email: 'tomasz.kowalski@athenaeum.edu',
    phone: '+1 (415) 555-0355',
    membership_tier: 'Standard',
    status: 'Active',
  },
  {
    member_code: 'MEM-1007',
    full_name: 'Nadia Al-Mansoor',
    email: 'nadia.almansoor@athenaeum.edu',
    phone: '+1 (415) 555-0419',
    membership_tier: 'Scholar',
    status: 'Suspended',
  },
];

function buildSeedLoans(bookIds: number[], memberIds: number[]) {
  const now = new Date();
  const daysOffset = (days: number) =>
    new Date(now.getTime() + days * 24 * 60 * 60 * 1000).toISOString();

  return [
    { bookId: bookIds[0], memberId: memberIds[0], issuedAt: daysOffset(-5), dueAt: daysOffset(9), returnedAt: null, status: 'Issued', notes: 'Studio reference loan' },
    { bookId: bookIds[1], memberId: memberIds[1], issuedAt: daysOffset(-3), dueAt: daysOffset(11), returnedAt: null, status: 'Issued', notes: 'Typography seminar' },
    { bookId: bookIds[3], memberId: memberIds[2], issuedAt: daysOffset(-18), dueAt: daysOffset(-4), returnedAt: null, status: 'Overdue', notes: 'Distributed systems research' },
    { bookId: bookIds[3], memberId: memberIds[4], issuedAt: daysOffset(-2), dueAt: daysOffset(12), returnedAt: null, status: 'Issued', notes: 'Architecture review' },
    { bookId: bookIds[4], memberId: memberIds[3], issuedAt: daysOffset(-6), dueAt: daysOffset(8), returnedAt: null, status: 'Issued', notes: 'Course reserve' },
    { bookId: bookIds[6], memberId: memberIds[5], issuedAt: daysOffset(-4), dueAt: daysOffset(10), returnedAt: null, status: 'Issued', notes: 'Reading group' },
    { bookId: bookIds[7], memberId: memberIds[0], issuedAt: daysOffset(-20), dueAt: daysOffset(-6), returnedAt: null, status: 'Overdue', notes: 'Comparative literature seminar' },
    { bookId: bookIds[7], memberId: memberIds[1], issuedAt: daysOffset(-8), dueAt: daysOffset(6), returnedAt: null, status: 'Issued', notes: 'Essay citation check' },
    { bookId: bookIds[7], memberId: memberIds[4], issuedAt: daysOffset(-1), dueAt: daysOffset(13), returnedAt: null, status: 'Issued', notes: 'Faculty reading' },
    { bookId: bookIds[8], memberId: memberIds[2], issuedAt: daysOffset(-7), dueAt: daysOffset(7), returnedAt: null, status: 'Issued', notes: 'Monastic library study' },
    { bookId: bookIds[10], memberId: memberIds[3], issuedAt: daysOffset(-2), dueAt: daysOffset(12), returnedAt: null, status: 'Issued', notes: 'Visual essay prep' },
    { bookId: bookIds[12], memberId: memberIds[0], issuedAt: daysOffset(-9), dueAt: daysOffset(5), returnedAt: null, status: 'Issued', notes: 'Historical cartography' },
    { bookId: bookIds[14], memberId: memberIds[4], issuedAt: daysOffset(-3), dueAt: daysOffset(11), returnedAt: null, status: 'Issued', notes: 'Botany seminar' },
    { bookId: bookIds[9], memberId: memberIds[1], issuedAt: daysOffset(-25), dueAt: daysOffset(-11), returnedAt: daysOffset(-12), status: 'Returned', notes: 'Returned in good condition' },
    { bookId: bookIds[13], memberId: memberIds[2], issuedAt: daysOffset(-30), dueAt: daysOffset(-16), returnedAt: daysOffset(-17), status: 'Returned', notes: 'Returned early' },
  ];
}

// ============================================================================
// PostgreSQL Backend (used whenever process.env.DATABASE_URL is configured)
// ============================================================================

const globalForDb = globalThis as typeof globalThis & {
  __athenaeumPgPool?: Pool;
  __athenaeumPgInitPromise?: Promise<void>;
  __athenaeumSqliteDb?: SqliteDatabase;
};

export function isPostgresConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0);
}

function getPgSslConfig(connectionString: string): boolean | { rejectUnauthorized: boolean } {
  try {
    const parsed = new URL(connectionString);
    const host = parsed.hostname.toLowerCase();
    const sslMode = parsed.searchParams.get('sslmode')?.toLowerCase();
    if (sslMode === 'disable' || host === 'localhost' || host === '127.0.0.1' || host === '::1') {
      return false;
    }
  } catch {
    // Default to SSL with relaxed chain verification for managed Postgres hosts
  }
  return { rejectUnauthorized: false };
}

function getPgPool(): Pool {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is not configured.');
  }

  if (!globalForDb.__athenaeumPgPool) {
    globalForDb.__athenaeumPgPool = new Pool({
      connectionString: databaseUrl,
      ssl: getPgSslConfig(databaseUrl),
      max: 5,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 15000,
    });
    globalForDb.__athenaeumPgPool.on('error', (err) => {
      console.error('Unexpected PostgreSQL pool error:', err);
    });
  }

  return globalForDb.__athenaeumPgPool;
}

function serializePgRow<T>(row: Record<string, unknown>): T {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    if (value instanceof Date) {
      out[key] = value.toISOString();
    } else {
      out[key] = value;
    }
  }
  return out as T;
}

async function seedPostgresIfEmpty(client: PoolClient): Promise<void> {
  const countRes = await client.query<{ count: number }>('SELECT COUNT(*)::int AS count FROM books');
  if ((countRes.rows[0]?.count ?? 0) > 0) {
    return;
  }

  await client.query('BEGIN');
  try {
    const recheck = await client.query<{ count: number }>('SELECT COUNT(*)::int AS count FROM books');
    if ((recheck.rows[0]?.count ?? 0) > 0) {
      await client.query('COMMIT');
      return;
    }

    const bookIds: number[] = [];
    for (const book of SEED_BOOKS) {
      const res = await client.query<{ id: number }>(
        `INSERT INTO books (title, author, isbn, category, published_year, shelf_code, spine_color, pages, description, total_copies, available_copies)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         ON CONFLICT (isbn) DO NOTHING
         RETURNING id`,
        [
          book.title,
          book.author,
          book.isbn,
          book.category,
          book.published_year,
          book.shelf_code,
          book.spine_color,
          book.pages,
          book.description,
          book.total_copies,
          book.available_copies,
        ]
      );
      if (res.rows[0]?.id) {
        bookIds.push(res.rows[0].id);
      }
    }

    const memberIds: number[] = [];
    for (const member of SEED_MEMBERS) {
      const res = await client.query<{ id: number }>(
        `INSERT INTO members (member_code, full_name, email, phone, membership_tier, status)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (member_code) DO NOTHING
         RETURNING id`,
        [
          member.member_code,
          member.full_name,
          member.email,
          member.phone,
          member.membership_tier,
          member.status,
        ]
      );
      if (res.rows[0]?.id) {
        memberIds.push(res.rows[0].id);
      }
    }

    if (bookIds.length === SEED_BOOKS.length && memberIds.length === SEED_MEMBERS.length) {
      const seedLoans = buildSeedLoans(bookIds, memberIds);
      for (const loan of seedLoans) {
        await client.query(
          `INSERT INTO loans (book_id, member_id, issued_at, due_at, returned_at, status, notes)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [loan.bookId, loan.memberId, loan.issuedAt, loan.dueAt, loan.returnedAt, loan.status, loan.notes]
        );
      }
    }

    await client.query('COMMIT');
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // ignore rollback failure
    }
    throw err;
  }
}

async function ensurePgReady(): Promise<Pool> {
  const pool = getPgPool();
  if (!globalForDb.__athenaeumPgInitPromise) {
    globalForDb.__athenaeumPgInitPromise = (async () => {
      const client = await pool.connect();
      try {
        await client.query(`
          CREATE TABLE IF NOT EXISTS books (
            id SERIAL PRIMARY KEY,
            title TEXT NOT NULL,
            author TEXT NOT NULL,
            isbn TEXT NOT NULL UNIQUE,
            category TEXT NOT NULL,
            published_year INTEGER NOT NULL,
            shelf_code TEXT NOT NULL,
            spine_color TEXT NOT NULL DEFAULT '#1E3A5F',
            pages INTEGER NOT NULL DEFAULT 320,
            description TEXT NOT NULL DEFAULT '',
            total_copies INTEGER NOT NULL DEFAULT 1 CHECK (total_copies >= 1),
            available_copies INTEGER NOT NULL DEFAULT 1 CHECK (available_copies >= 0),
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );

          CREATE TABLE IF NOT EXISTS members (
            id SERIAL PRIMARY KEY,
            member_code TEXT NOT NULL UNIQUE,
            full_name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            phone TEXT NOT NULL DEFAULT '',
            membership_tier TEXT NOT NULL DEFAULT 'Standard' CHECK (membership_tier IN ('Standard', 'Scholar', 'Faculty')),
            status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Suspended')),
            joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );

          CREATE TABLE IF NOT EXISTS loans (
            id SERIAL PRIMARY KEY,
            book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
            member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
            issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            due_at TIMESTAMPTZ NOT NULL,
            returned_at TIMESTAMPTZ,
            status TEXT NOT NULL DEFAULT 'Issued' CHECK (status IN ('Issued', 'Overdue', 'Returned')),
            notes TEXT NOT NULL DEFAULT ''
          );

          CREATE INDEX IF NOT EXISTS idx_books_category ON books(category);
          CREATE INDEX IF NOT EXISTS idx_books_shelf ON books(shelf_code);
          CREATE INDEX IF NOT EXISTS idx_loans_status ON loans(status);
          CREATE INDEX IF NOT EXISTS idx_loans_member ON loans(member_id);
          CREATE INDEX IF NOT EXISTS idx_loans_book ON loans(book_id);
        `);
        await seedPostgresIfEmpty(client);
      } finally {
        client.release();
      }
    })().catch((err) => {
      globalForDb.__athenaeumPgInitPromise = undefined;
      throw err;
    });
  }

  await globalForDb.__athenaeumPgInitPromise;
  return pool;
}

async function pgRefreshOverdue(pool: Pool): Promise<void> {
  await pool.query(`
    UPDATE loans
    SET status = 'Overdue'
    WHERE returned_at IS NULL
      AND status = 'Issued'
      AND due_at < NOW()
  `);
}

// ============================================================================
// SQLite Fallback Backend (used locally when DATABASE_URL is not configured)
// ============================================================================

interface RunResult {
  changes: number | bigint;
  lastInsertRowid: number | bigint;
}

interface SqliteStatement {
  get(...params: unknown[]): unknown;
  all(...params: unknown[]): unknown[];
  run(...params: unknown[]): RunResult;
}

interface SqliteDatabase {
  exec(sql: string): void;
  prepare(sql: string): SqliteStatement;
  transaction<T extends (...args: never[]) => unknown>(fn: T): T;
}

function isDirWritable(dir: string): boolean {
  try {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const probeFile = path.join(dir, `.write-probe-${process.pid}-${Date.now()}`);
    fs.writeFileSync(probeFile, 'ok');
    fs.unlinkSync(probeFile);
    return true;
  } catch {
    return false;
  }
}

function getSqliteDatabasePath(): string {
  if (process.env.DATABASE_PATH) {
    const customDir = path.dirname(process.env.DATABASE_PATH);
    if (isDirWritable(customDir)) {
      return process.env.DATABASE_PATH;
    }
  }

  const isServerless = Boolean(
    process.env.VERCEL ||
      process.env.VERCEL_ENV ||
      process.env.AWS_LAMBDA_FUNCTION_NAME ||
      process.env.NOW_REGION
  );

  if (!isServerless) {
    const localDataDir = path.join(process.cwd(), 'data');
    if (isDirWritable(localDataDir)) {
      return path.join(localDataDir, 'library.db');
    }
  }

  const tmpDataDir = path.join(os.tmpdir(), 'athenaeum-data');
  if (isDirWritable(tmpDataDir)) {
    return path.join(tmpDataDir, 'library.db');
  }

  return ':memory:';
}

function normalizeSqliteRow(row: unknown): unknown {
  if (row && typeof row === 'object' && Object.getPrototypeOf(row) === null) {
    return Object.assign({}, row);
  }
  return row;
}

function openWithBetterSqlite(dbPath: string): SqliteDatabase | null {
  try {
    try {
      return new BetterSqlite3(dbPath) as unknown as SqliteDatabase;
    } catch {
      if (dbPath !== ':memory:') {
        return new BetterSqlite3(':memory:') as unknown as SqliteDatabase;
      }
      return null;
    }
  } catch {
    return null;
  }
}

interface NodeSqliteStatement {
  get(...params: unknown[]): unknown;
  all(...params: unknown[]): unknown[];
  run(...params: unknown[]): { changes: number | bigint; lastInsertRowid: number | bigint };
}

interface NodeSqliteDatabase {
  exec(sql: string): void;
  prepare(sql: string): NodeSqliteStatement;
}

function openWithNodeSqlite(dbPath: string): SqliteDatabase | null {
  try {
    const proc = process as typeof process & {
      getBuiltinModule?: (id: string) => unknown;
    };
    const sqliteMod = proc.getBuiltinModule?.('node:sqlite') as
      | { DatabaseSync?: new (filename: string) => NodeSqliteDatabase }
      | undefined;

    const DatabaseSync = sqliteMod?.DatabaseSync;
    if (!DatabaseSync) {
      return null;
    }

    let raw: NodeSqliteDatabase;
    try {
      raw = new DatabaseSync(dbPath);
    } catch {
      if (dbPath !== ':memory:') {
        raw = new DatabaseSync(':memory:');
      } else {
        return null;
      }
    }

    return {
      exec(sql: string) {
        raw.exec(sql);
      },
      prepare(sql: string): SqliteStatement {
        const stmt = raw.prepare(sql);
        return {
          get(...params: unknown[]) {
            return normalizeSqliteRow(stmt.get(...params));
          },
          all(...params: unknown[]) {
            return stmt.all(...params).map(normalizeSqliteRow);
          },
          run(...params: unknown[]) {
            const info = stmt.run(...params);
            return {
              changes: Number(info.changes),
              lastInsertRowid: Number(info.lastInsertRowid),
            };
          },
        };
      },
      transaction<T extends (...args: never[]) => unknown>(fn: T): T {
        return ((...args: never[]) => {
          raw.exec('BEGIN IMMEDIATE');
          try {
            const result = fn(...args);
            raw.exec('COMMIT');
            return result;
          } catch (error) {
            try {
              raw.exec('ROLLBACK');
            } catch {
              // ignore rollback failure
            }
            throw error;
          }
        }) as T;
      },
    };
  } catch {
    return null;
  }
}

function initializeSqliteSchema(db: SqliteDatabase, dbPath: string): void {
  try {
    db.exec('PRAGMA foreign_keys = ON;');
    if (dbPath !== ':memory:' && !dbPath.startsWith(os.tmpdir())) {
      db.exec('PRAGMA journal_mode = WAL;');
    } else {
      db.exec('PRAGMA journal_mode = DELETE;');
    }
  } catch {
    // Ignore journal_mode errors on constrained filesystems
  }

  db.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS books (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      author TEXT NOT NULL,
      isbn TEXT NOT NULL UNIQUE,
      category TEXT NOT NULL,
      published_year INTEGER NOT NULL,
      shelf_code TEXT NOT NULL,
      spine_color TEXT NOT NULL DEFAULT '#1E3A5F',
      pages INTEGER NOT NULL DEFAULT 320,
      description TEXT NOT NULL DEFAULT '',
      total_copies INTEGER NOT NULL DEFAULT 1 CHECK (total_copies >= 1),
      available_copies INTEGER NOT NULL DEFAULT 1 CHECK (available_copies >= 0),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      member_code TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL DEFAULT '',
      membership_tier TEXT NOT NULL DEFAULT 'Standard' CHECK (membership_tier IN ('Standard', 'Scholar', 'Faculty')),
      status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Suspended')),
      joined_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS loans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      book_id INTEGER NOT NULL,
      member_id INTEGER NOT NULL,
      issued_at TEXT NOT NULL DEFAULT (datetime('now')),
      due_at TEXT NOT NULL,
      returned_at TEXT,
      status TEXT NOT NULL DEFAULT 'Issued' CHECK (status IN ('Issued', 'Overdue', 'Returned')),
      notes TEXT NOT NULL DEFAULT '',
      FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE,
      FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_books_category ON books(category);
    CREATE INDEX IF NOT EXISTS idx_books_shelf ON books(shelf_code);
    CREATE INDEX IF NOT EXISTS idx_loans_status ON loans(status);
    CREATE INDEX IF NOT EXISTS idx_loans_member ON loans(member_id);
    CREATE INDEX IF NOT EXISTS idx_loans_book ON loans(book_id);
  `);
}

function seedSqliteDatabase(db: SqliteDatabase): void {
  const existingBooks = db.prepare('SELECT COUNT(*) as count FROM books').get() as { count: number };
  if (Number(existingBooks.count) > 0) {
    return;
  }

  const insertBook = db.prepare(`
    INSERT INTO books (title, author, isbn, category, published_year, shelf_code, spine_color, pages, description, total_copies, available_copies)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertMember = db.prepare(`
    INSERT INTO members (member_code, full_name, email, phone, membership_tier, status)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const insertLoan = db.prepare(`
    INSERT INTO loans (book_id, member_id, issued_at, due_at, returned_at, status, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const runSeed = db.transaction(() => {
    const bookIds: number[] = [];
    for (const book of SEED_BOOKS) {
      const info = insertBook.run(
        book.title,
        book.author,
        book.isbn,
        book.category,
        book.published_year,
        book.shelf_code,
        book.spine_color,
        book.pages,
        book.description,
        book.total_copies,
        book.available_copies
      );
      bookIds.push(Number(info.lastInsertRowid));
    }

    const memberIds: number[] = [];
    for (const member of SEED_MEMBERS) {
      const info = insertMember.run(
        member.member_code,
        member.full_name,
        member.email,
        member.phone,
        member.membership_tier,
        member.status
      );
      memberIds.push(Number(info.lastInsertRowid));
    }

    for (const loan of buildSeedLoans(bookIds, memberIds)) {
      insertLoan.run(
        loan.bookId,
        loan.memberId,
        loan.issuedAt,
        loan.dueAt,
        loan.returnedAt,
        loan.status,
        loan.notes
      );
    }
  });

  runSeed();
}

function getSqliteDb(): SqliteDatabase {
  if (!globalForDb.__athenaeumSqliteDb) {
    const dbPath = getSqliteDatabasePath();
    const db = openWithBetterSqlite(dbPath) ?? openWithNodeSqlite(dbPath);
    if (!db) {
      throw new Error(
        'No database backend configured. Set DATABASE_URL to a PostgreSQL connection string.'
      );
    }
    initializeSqliteSchema(db, dbPath);
    seedSqliteDatabase(db);
    globalForDb.__athenaeumSqliteDb = db;
  }
  return globalForDb.__athenaeumSqliteDb;
}

function sqliteRefreshOverdue(db: SqliteDatabase): void {
  db.prepare(`
    UPDATE loans
    SET status = 'Overdue'
    WHERE returned_at IS NULL
      AND status = 'Issued'
      AND datetime(due_at) < datetime('now')
  `).run();
}

// ============================================================================
// Unified Async Repository API (PostgreSQL when DATABASE_URL is set, else SQLite)
// ============================================================================

export async function getBooks(filters: BookFilters = {}): Promise<Book[]> {
  const q = (filters.q || '').trim();
  const category = (filters.category || '').trim();
  const availability = (filters.availability || 'all').trim();
  const shelf = (filters.shelf || '').trim();
  const sort = (filters.sort || 'title').trim();

  if (isPostgresConfigured()) {
    const pool = await ensurePgReady();
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (q) {
      const p = `$${params.length + 1}`;
      conditions.push(`(title ILIKE ${p} OR author ILIKE ${p} OR isbn ILIKE ${p} OR shelf_code ILIKE ${p})`);
      params.push(`%${q}%`);
    }
    if (category && category !== 'all') {
      params.push(category);
      conditions.push(`category = $${params.length}`);
    }
    if (shelf && shelf !== 'all') {
      params.push(shelf);
      conditions.push(`shelf_code = $${params.length}`);
    }
    if (availability === 'available') {
      conditions.push('available_copies > 0');
    } else if (availability === 'checked_out') {
      conditions.push('available_copies = 0');
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    let orderClause = 'ORDER BY LOWER(title) ASC, title ASC';
    if (sort === 'year') {
      orderClause = 'ORDER BY published_year DESC, LOWER(title) ASC';
    } else if (sort === 'available') {
      orderClause = 'ORDER BY available_copies DESC, LOWER(title) ASC';
    } else if (sort === 'shelf') {
      orderClause = 'ORDER BY shelf_code ASC, LOWER(title) ASC';
    }

    const res = await pool.query(`SELECT * FROM books ${whereClause} ${orderClause}`, params);
    return res.rows.map((row) => serializePgRow<Book>(row));
  }

  const db = getSqliteDb();
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (q) {
    conditions.push('(title LIKE ? OR author LIKE ? OR isbn LIKE ? OR shelf_code LIKE ?)');
    const like = `%${q}%`;
    params.push(like, like, like, like);
  }
  if (category && category !== 'all') {
    conditions.push('category = ?');
    params.push(category);
  }
  if (shelf && shelf !== 'all') {
    conditions.push('shelf_code = ?');
    params.push(shelf);
  }
  if (availability === 'available') {
    conditions.push('available_copies > 0');
  } else if (availability === 'checked_out') {
    conditions.push('available_copies = 0');
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  let orderClause = 'ORDER BY title COLLATE NOCASE ASC';
  if (sort === 'year') {
    orderClause = 'ORDER BY published_year DESC, title COLLATE NOCASE ASC';
  } else if (sort === 'available') {
    orderClause = 'ORDER BY available_copies DESC, title COLLATE NOCASE ASC';
  } else if (sort === 'shelf') {
    orderClause = 'ORDER BY shelf_code ASC, title COLLATE NOCASE ASC';
  }

  return db.prepare(`SELECT * FROM books ${whereClause} ${orderClause}`).all(...params) as Book[];
}

export async function createBook(
  data: CreateBookInput
): Promise<OpResult<{ book: Book }>> {
  if (isPostgresConfigured()) {
    const pool = await ensurePgReady();
    const existing = await pool.query('SELECT id FROM books WHERE isbn = $1', [data.isbn]);
    if (existing.rows.length > 0) {
      return { error: 'A book with this ISBN already exists in the catalogue', status: 409 };
    }

    const res = await pool.query(
      `INSERT INTO books (title, author, isbn, category, published_year, shelf_code, spine_color, pages, description, total_copies, available_copies)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING *`,
      [
        data.title,
        data.author,
        data.isbn,
        data.category,
        data.published_year,
        data.shelf_code,
        data.spine_color,
        data.pages,
        data.description,
        data.total_copies,
        data.total_copies,
      ]
    );
    return { book: serializePgRow<Book>(res.rows[0]) };
  }

  const db = getSqliteDb();
  const existing = db.prepare('SELECT id FROM books WHERE isbn = ?').get(data.isbn);
  if (existing) {
    return { error: 'A book with this ISBN already exists in the catalogue', status: 409 };
  }

  const info = db
    .prepare(
      `INSERT INTO books (title, author, isbn, category, published_year, shelf_code, spine_color, pages, description, total_copies, available_copies)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      data.title,
      data.author,
      data.isbn,
      data.category,
      data.published_year,
      data.shelf_code,
      data.spine_color,
      data.pages,
      data.description,
      data.total_copies,
      data.total_copies
    );

  const book = db.prepare('SELECT * FROM books WHERE id = ?').get(info.lastInsertRowid) as Book;
  return { book };
}

export async function updateBook(
  bookId: number,
  data: UpdateBookInput
): Promise<OpResult<{ book: Book }>> {
  if (isPostgresConfigured()) {
    const pool = await ensurePgReady();
    const existingRes = await pool.query('SELECT * FROM books WHERE id = $1', [bookId]);
    if (existingRes.rows.length === 0) {
      return { error: 'Book not found', status: 404 };
    }
    const existing = serializePgRow<Book>(existingRes.rows[0]);

    const activeLoanRes = await pool.query<{ count: number }>(
      'SELECT COUNT(*)::int AS count FROM loans WHERE book_id = $1 AND returned_at IS NULL',
      [bookId]
    );
    const checkedOutCount = activeLoanRes.rows[0]?.count ?? 0;

    const nextTotal = data.total_copies ?? existing.total_copies;
    if (nextTotal < checkedOutCount) {
      return {
        error: `Cannot reduce total copies below currently issued count (${checkedOutCount})`,
        status: 409,
      };
    }

    const nextAvailable = nextTotal - checkedOutCount;
    const updatedRes = await pool.query(
      `UPDATE books
       SET title = $1, author = $2, category = $3, published_year = $4, shelf_code = $5, spine_color = $6, description = $7, total_copies = $8, available_copies = $9
       WHERE id = $10
       RETURNING *`,
      [
        data.title ?? existing.title,
        data.author ?? existing.author,
        data.category ?? existing.category,
        data.published_year ?? existing.published_year,
        data.shelf_code ?? existing.shelf_code,
        data.spine_color ?? existing.spine_color,
        data.description ?? existing.description,
        nextTotal,
        nextAvailable,
        bookId,
      ]
    );
    return { book: serializePgRow<Book>(updatedRes.rows[0]) };
  }

  const db = getSqliteDb();
  const existing = db.prepare('SELECT * FROM books WHERE id = ?').get(bookId) as Book | undefined;
  if (!existing) {
    return { error: 'Book not found', status: 404 };
  }

  const activeLoanRow = db
    .prepare('SELECT COUNT(*) as count FROM loans WHERE book_id = ? AND returned_at IS NULL')
    .get(bookId) as { count: number };
  const checkedOutCount = activeLoanRow.count;

  const nextTotal = data.total_copies ?? existing.total_copies;
  if (nextTotal < checkedOutCount) {
    return {
      error: `Cannot reduce total copies below currently issued count (${checkedOutCount})`,
      status: 409,
    };
  }

  const nextAvailable = nextTotal - checkedOutCount;
  db.prepare(
    `UPDATE books
     SET title = ?, author = ?, category = ?, published_year = ?, shelf_code = ?, spine_color = ?, description = ?, total_copies = ?, available_copies = ?
     WHERE id = ?`
  ).run(
    data.title ?? existing.title,
    data.author ?? existing.author,
    data.category ?? existing.category,
    data.published_year ?? existing.published_year,
    data.shelf_code ?? existing.shelf_code,
    data.spine_color ?? existing.spine_color,
    data.description ?? existing.description,
    nextTotal,
    nextAvailable,
    bookId
  );

  const updated = db.prepare('SELECT * FROM books WHERE id = ?').get(bookId) as Book;
  return { book: updated };
}

export async function deleteBook(bookId: number): Promise<OpResult<{ deleted: true }>> {
  if (isPostgresConfigured()) {
    const pool = await ensurePgReady();
    const existing = await pool.query('SELECT id FROM books WHERE id = $1', [bookId]);
    if (existing.rows.length === 0) {
      return { error: 'Book not found', status: 404 };
    }

    const activeLoans = await pool.query<{ count: number }>(
      'SELECT COUNT(*)::int AS count FROM loans WHERE book_id = $1 AND returned_at IS NULL',
      [bookId]
    );
    if ((activeLoans.rows[0]?.count ?? 0) > 0) {
      return {
        error: 'Cannot delete a book with active checked-out copies. Return all copies first.',
        status: 409,
      };
    }

    await pool.query('DELETE FROM books WHERE id = $1', [bookId]);
    return { deleted: true };
  }

  const db = getSqliteDb();
  const existing = db.prepare('SELECT * FROM books WHERE id = ?').get(bookId) as Book | undefined;
  if (!existing) {
    return { error: 'Book not found', status: 404 };
  }

  const activeLoans = db
    .prepare('SELECT COUNT(*) as count FROM loans WHERE book_id = ? AND returned_at IS NULL')
    .get(bookId) as { count: number };

  if (activeLoans.count > 0) {
    return {
      error: 'Cannot delete a book with active checked-out copies. Return all copies first.',
      status: 409,
    };
  }

  db.prepare('DELETE FROM books WHERE id = ?').run(bookId);
  return { deleted: true };
}

export async function getMembers(filters: MemberFilters = {}): Promise<Member[]> {
  const q = (filters.q || '').trim();
  const tier = (filters.tier || 'all').trim();
  const status = (filters.status || 'all').trim();

  if (isPostgresConfigured()) {
    const pool = await ensurePgReady();
    await pgRefreshOverdue(pool);

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (q) {
      const p = `$${params.length + 1}`;
      conditions.push(`(m.full_name ILIKE ${p} OR m.email ILIKE ${p} OR m.member_code ILIKE ${p})`);
      params.push(`%${q}%`);
    }
    if (tier && tier !== 'all') {
      params.push(tier);
      conditions.push(`m.membership_tier = $${params.length}`);
    }
    if (status && status !== 'all') {
      params.push(status);
      conditions.push(`m.status = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const res = await pool.query(
      `SELECT
         m.*,
         COALESCE(SUM(CASE WHEN l.returned_at IS NULL THEN 1 ELSE 0 END), 0)::int AS active_loans_count,
         COALESCE(SUM(CASE WHEN l.returned_at IS NULL AND l.status = 'Overdue' THEN 1 ELSE 0 END), 0)::int AS overdue_loans_count
       FROM members m
       LEFT JOIN loans l ON l.member_id = m.id
       ${whereClause}
       GROUP BY m.id
       ORDER BY m.joined_at DESC, LOWER(m.full_name) ASC`,
      params
    );
    return res.rows.map((row) => serializePgRow<Member>(row));
  }

  const db = getSqliteDb();
  sqliteRefreshOverdue(db);

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (q) {
    conditions.push('(m.full_name LIKE ? OR m.email LIKE ? OR m.member_code LIKE ?)');
    const like = `%${q}%`;
    params.push(like, like, like);
  }
  if (tier && tier !== 'all') {
    conditions.push('m.membership_tier = ?');
    params.push(tier);
  }
  if (status && status !== 'all') {
    conditions.push('m.status = ?');
    params.push(status);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return db
    .prepare(
      `SELECT
         m.*,
         COALESCE(SUM(CASE WHEN l.returned_at IS NULL THEN 1 ELSE 0 END), 0) AS active_loans_count,
         COALESCE(SUM(CASE WHEN l.returned_at IS NULL AND l.status = 'Overdue' THEN 1 ELSE 0 END), 0) AS overdue_loans_count
       FROM members m
       LEFT JOIN loans l ON l.member_id = m.id
       ${whereClause}
       GROUP BY m.id
       ORDER BY m.joined_at DESC, m.full_name COLLATE NOCASE ASC`
    )
    .all(...params) as Member[];
}

export async function createMember(
  data: CreateMemberInput
): Promise<OpResult<{ member: Member }>> {
  if (isPostgresConfigured()) {
    const pool = await ensurePgReady();
    const existingEmail = await pool.query(
      'SELECT id FROM members WHERE LOWER(email) = LOWER($1)',
      [data.email]
    );
    if (existingEmail.rows.length > 0) {
      return { error: 'A member with this email already exists', status: 409 };
    }

    let memberCode = data.member_code?.trim();
    if (!memberCode) {
      const maxRes = await pool.query<{ max_id: number | null }>('SELECT MAX(id)::int AS max_id FROM members');
      const nextNum = 1001 + (maxRes.rows[0]?.max_id || 0);
      memberCode = `MEM-${nextNum}`;
    }

    const existingCode = await pool.query('SELECT id FROM members WHERE member_code = $1', [memberCode]);
    if (existingCode.rows.length > 0) {
      memberCode = `MEM-${Date.now().toString().slice(-5)}`;
    }

    const res = await pool.query(
      `INSERT INTO members (member_code, full_name, email, phone, membership_tier, status)
       VALUES ($1, $2, $3, $4, $5, 'Active')
       RETURNING *, 0::int AS active_loans_count, 0::int AS overdue_loans_count`,
      [memberCode, data.full_name, data.email, data.phone, data.membership_tier]
    );
    return { member: serializePgRow<Member>(res.rows[0]) };
  }

  const db = getSqliteDb();
  const existingEmail = db
    .prepare('SELECT id FROM members WHERE lower(email) = lower(?)')
    .get(data.email);
  if (existingEmail) {
    return { error: 'A member with this email already exists', status: 409 };
  }

  let memberCode = data.member_code?.trim();
  if (!memberCode) {
    const maxRow = db.prepare('SELECT MAX(id) as maxId FROM members').get() as { maxId: number | null };
    const nextNum = 1001 + (maxRow.maxId || 0);
    memberCode = `MEM-${nextNum}`;
  }

  const existingCode = db.prepare('SELECT id FROM members WHERE member_code = ?').get(memberCode);
  if (existingCode) {
    memberCode = `MEM-${Date.now().toString().slice(-5)}`;
  }

  const info = db
    .prepare(
      `INSERT INTO members (member_code, full_name, email, phone, membership_tier, status)
       VALUES (?, ?, ?, ?, ?, 'Active')`
    )
    .run(memberCode, data.full_name, data.email, data.phone, data.membership_tier);

  const member = db
    .prepare(
      `SELECT m.*, 0 AS active_loans_count, 0 AS overdue_loans_count
       FROM members m WHERE m.id = ?`
    )
    .get(info.lastInsertRowid) as Member;

  return { member };
}

export async function updateMember(
  memberId: number,
  data: UpdateMemberInput
): Promise<OpResult<{ member: Member }>> {
  if (isPostgresConfigured()) {
    const pool = await ensurePgReady();
    const existingRes = await pool.query('SELECT * FROM members WHERE id = $1', [memberId]);
    if (existingRes.rows.length === 0) {
      return { error: 'Member not found', status: 404 };
    }
    const existing = serializePgRow<Member>(existingRes.rows[0]);

    if (data.email && data.email.toLowerCase() !== existing.email.toLowerCase()) {
      const dup = await pool.query(
        'SELECT id FROM members WHERE LOWER(email) = LOWER($1) AND id != $2',
        [data.email, memberId]
      );
      if (dup.rows.length > 0) {
        return { error: 'Another member already uses this email address', status: 409 };
      }
    }

    await pool.query(
      `UPDATE members
       SET full_name = $1, email = $2, phone = $3, membership_tier = $4, status = $5
       WHERE id = $6`,
      [
        data.full_name ?? existing.full_name,
        data.email ?? existing.email,
        data.phone ?? existing.phone,
        data.membership_tier ?? existing.membership_tier,
        data.status ?? existing.status,
        memberId,
      ]
    );

    const updatedRes = await pool.query(
      `SELECT
         m.*,
         COALESCE(SUM(CASE WHEN l.returned_at IS NULL THEN 1 ELSE 0 END), 0)::int AS active_loans_count,
         COALESCE(SUM(CASE WHEN l.returned_at IS NULL AND l.status = 'Overdue' THEN 1 ELSE 0 END), 0)::int AS overdue_loans_count
       FROM members m
       LEFT JOIN loans l ON l.member_id = m.id
       WHERE m.id = $1
       GROUP BY m.id`,
      [memberId]
    );
    return { member: serializePgRow<Member>(updatedRes.rows[0]) };
  }

  const db = getSqliteDb();
  const existing = db.prepare('SELECT * FROM members WHERE id = ?').get(memberId) as Member | undefined;
  if (!existing) {
    return { error: 'Member not found', status: 404 };
  }

  if (data.email && data.email.toLowerCase() !== existing.email.toLowerCase()) {
    const dup = db
      .prepare('SELECT id FROM members WHERE lower(email) = lower(?) AND id != ?')
      .get(data.email, memberId);
    if (dup) {
      return { error: 'Another member already uses this email address', status: 409 };
    }
  }

  db.prepare(
    `UPDATE members
     SET full_name = ?, email = ?, phone = ?, membership_tier = ?, status = ?
     WHERE id = ?`
  ).run(
    data.full_name ?? existing.full_name,
    data.email ?? existing.email,
    data.phone ?? existing.phone,
    data.membership_tier ?? existing.membership_tier,
    data.status ?? existing.status,
    memberId
  );

  const updated = db
    .prepare(
      `SELECT
         m.*,
         COALESCE(SUM(CASE WHEN l.returned_at IS NULL THEN 1 ELSE 0 END), 0) AS active_loans_count,
         COALESCE(SUM(CASE WHEN l.returned_at IS NULL AND l.status = 'Overdue' THEN 1 ELSE 0 END), 0) AS overdue_loans_count
       FROM members m
       LEFT JOIN loans l ON l.member_id = m.id
       WHERE m.id = ?
       GROUP BY m.id`
    )
    .get(memberId) as Member;

  return { member: updated };
}

export async function deleteMember(memberId: number): Promise<OpResult<{ deleted: true }>> {
  if (isPostgresConfigured()) {
    const pool = await ensurePgReady();
    const existing = await pool.query('SELECT id FROM members WHERE id = $1', [memberId]);
    if (existing.rows.length === 0) {
      return { error: 'Member not found', status: 404 };
    }

    const activeLoans = await pool.query<{ count: number }>(
      'SELECT COUNT(*)::int AS count FROM loans WHERE member_id = $1 AND returned_at IS NULL',
      [memberId]
    );
    if ((activeLoans.rows[0]?.count ?? 0) > 0) {
      return {
        error: 'Cannot remove member with unreturned books. Return all issued books first.',
        status: 409,
      };
    }

    await pool.query('DELETE FROM members WHERE id = $1', [memberId]);
    return { deleted: true };
  }

  const db = getSqliteDb();
  const existing = db.prepare('SELECT * FROM members WHERE id = ?').get(memberId);
  if (!existing) {
    return { error: 'Member not found', status: 404 };
  }

  const activeLoans = db
    .prepare('SELECT COUNT(*) as count FROM loans WHERE member_id = ? AND returned_at IS NULL')
    .get(memberId) as { count: number };

  if (activeLoans.count > 0) {
    return {
      error: 'Cannot remove member with unreturned books. Return all issued books first.',
      status: 409,
    };
  }

  db.prepare('DELETE FROM members WHERE id = ?').run(memberId);
  return { deleted: true };
}

export async function getLoans(filters: LoanFilters = {}): Promise<LoanRecord[]> {
  const status = (filters.status || 'all').trim();
  const q = (filters.q || '').trim();

  if (isPostgresConfigured()) {
    const pool = await ensurePgReady();
    await pgRefreshOverdue(pool);

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (status === 'active') {
      conditions.push("l.status IN ('Issued', 'Overdue')");
    } else if (status && status !== 'all') {
      params.push(status);
      conditions.push(`l.status = $${params.length}`);
    }

    if (q) {
      const p = `$${params.length + 1}`;
      conditions.push(`(b.title ILIKE ${p} OR b.isbn ILIKE ${p} OR m.full_name ILIKE ${p} OR m.member_code ILIKE ${p})`);
      params.push(`%${q}%`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const res = await pool.query(
      `SELECT
         l.*,
         b.title AS book_title,
         b.author AS book_author,
         b.isbn AS book_isbn,
         b.shelf_code AS book_shelf_code,
         b.spine_color AS book_spine_color,
         m.full_name AS member_name,
         m.member_code AS member_code,
         m.email AS member_email,
         m.membership_tier AS member_tier
       FROM loans l
       JOIN books b ON b.id = l.book_id
       JOIN members m ON m.id = l.member_id
       ${whereClause}
       ORDER BY
         CASE l.status WHEN 'Overdue' THEN 0 WHEN 'Issued' THEN 1 ELSE 2 END,
         l.issued_at DESC`,
      params
    );
    return res.rows.map((row) => serializePgRow<LoanRecord>(row));
  }

  const db = getSqliteDb();
  sqliteRefreshOverdue(db);

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (status === 'active') {
    conditions.push("l.status IN ('Issued', 'Overdue')");
  } else if (status && status !== 'all') {
    conditions.push('l.status = ?');
    params.push(status);
  }

  if (q) {
    conditions.push('(b.title LIKE ? OR b.isbn LIKE ? OR m.full_name LIKE ? OR m.member_code LIKE ?)');
    const like = `%${q}%`;
    params.push(like, like, like, like);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return db
    .prepare(
      `SELECT
         l.*,
         b.title AS book_title,
         b.author AS book_author,
         b.isbn AS book_isbn,
         b.shelf_code AS book_shelf_code,
         b.spine_color AS book_spine_color,
         m.full_name AS member_name,
         m.member_code AS member_code,
         m.email AS member_email,
         m.membership_tier AS member_tier
       FROM loans l
       JOIN books b ON b.id = l.book_id
       JOIN members m ON m.id = l.member_id
       ${whereClause}
       ORDER BY
         CASE l.status WHEN 'Overdue' THEN 0 WHEN 'Issued' THEN 1 ELSE 2 END,
         datetime(l.issued_at) DESC`
    )
    .all(...params) as LoanRecord[];
}

export async function issueLoan(
  input: IssueLoanInput
): Promise<OpResult<{ loan: LoanRecord }>> {
  const { book_id, member_id, loan_days, notes } = input;

  if (isPostgresConfigured()) {
    const pool = await ensurePgReady();
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const bookRes = await client.query('SELECT * FROM books WHERE id = $1 FOR UPDATE', [book_id]);
      if (bookRes.rows.length === 0) {
        await client.query('ROLLBACK');
        return { error: 'Book not found', status: 404 };
      }
      const book = serializePgRow<Book>(bookRes.rows[0]);
      if (book.available_copies <= 0) {
        await client.query('ROLLBACK');
        return { error: 'No copies of this book are currently available to issue', status: 409 };
      }

      const memberRes = await client.query('SELECT * FROM members WHERE id = $1 FOR UPDATE', [member_id]);
      if (memberRes.rows.length === 0) {
        await client.query('ROLLBACK');
        return { error: 'Member not found', status: 404 };
      }
      const member = serializePgRow<Member>(memberRes.rows[0]);
      if (member.status !== 'Active') {
        await client.query('ROLLBACK');
        return { error: 'Cannot issue books to a suspended member account', status: 403 };
      }

      const activeRes = await client.query<{ count: number }>(
        'SELECT COUNT(*)::int AS count FROM loans WHERE member_id = $1 AND returned_at IS NULL',
        [member_id]
      );
      const activeCount = activeRes.rows[0]?.count ?? 0;
      const limit = TIER_BORROW_LIMITS[member.membership_tier];
      if (activeCount >= limit) {
        await client.query('ROLLBACK');
        return {
          error: `${member.full_name} has reached the ${member.membership_tier} tier limit of ${limit} active loans`,
          status: 409,
        };
      }

      const now = new Date();
      const due = new Date(now.getTime() + loan_days * 24 * 60 * 60 * 1000);

      await client.query('UPDATE books SET available_copies = available_copies - 1 WHERE id = $1', [book_id]);

      const insertRes = await client.query<{ id: number }>(
        `INSERT INTO loans (book_id, member_id, issued_at, due_at, status, notes)
         VALUES ($1, $2, $3, $4, 'Issued', $5)
         RETURNING id`,
        [book_id, member_id, now.toISOString(), due.toISOString(), notes]
      );

      const loanRes = await client.query(
        `SELECT
           l.*,
           b.title AS book_title,
           b.author AS book_author,
           b.isbn AS book_isbn,
           b.shelf_code AS book_shelf_code,
           b.spine_color AS book_spine_color,
           m.full_name AS member_name,
           m.member_code AS member_code,
           m.email AS member_email,
           m.membership_tier AS member_tier
         FROM loans l
         JOIN books b ON b.id = l.book_id
         JOIN members m ON m.id = l.member_id
         WHERE l.id = $1`,
        [insertRes.rows[0].id]
      );

      await client.query('COMMIT');
      return { loan: serializePgRow<LoanRecord>(loanRes.rows[0]) };
    } catch (err) {
      try {
        await client.query('ROLLBACK');
      } catch {
        // ignore rollback error
      }
      throw err;
    } finally {
      client.release();
    }
  }

  const db = getSqliteDb();
  const result = db.transaction(() => {
    const book = db.prepare('SELECT * FROM books WHERE id = ?').get(book_id) as Book | undefined;
    if (!book) {
      return { error: 'Book not found', status: 404 as const };
    }
    if (book.available_copies <= 0) {
      return { error: 'No copies of this book are currently available to issue', status: 409 as const };
    }

    const member = db.prepare('SELECT * FROM members WHERE id = ?').get(member_id) as Member | undefined;
    if (!member) {
      return { error: 'Member not found', status: 404 as const };
    }
    if (member.status !== 'Active') {
      return { error: 'Cannot issue books to a suspended member account', status: 403 as const };
    }

    const activeForMember = db
      .prepare('SELECT COUNT(*) as count FROM loans WHERE member_id = ? AND returned_at IS NULL')
      .get(member_id) as { count: number };

    const limit = TIER_BORROW_LIMITS[member.membership_tier];
    if (activeForMember.count >= limit) {
      return {
        error: `${member.full_name} has reached the ${member.membership_tier} tier limit of ${limit} active loans`,
        status: 409 as const,
      };
    }

    const now = new Date();
    const due = new Date(now.getTime() + loan_days * 24 * 60 * 60 * 1000);

    db.prepare('UPDATE books SET available_copies = available_copies - 1 WHERE id = ?').run(book_id);

    const info = db
      .prepare(
        `INSERT INTO loans (book_id, member_id, issued_at, due_at, status, notes)
         VALUES (?, ?, ?, ?, 'Issued', ?)`
      )
      .run(book_id, member_id, now.toISOString(), due.toISOString(), notes);

    const loan = db
      .prepare(
        `SELECT
           l.*,
           b.title AS book_title,
           b.author AS book_author,
           b.isbn AS book_isbn,
           b.shelf_code AS book_shelf_code,
           b.spine_color AS book_spine_color,
           m.full_name AS member_name,
           m.member_code AS member_code,
           m.email AS member_email,
           m.membership_tier AS member_tier
         FROM loans l
         JOIN books b ON b.id = l.book_id
         JOIN members m ON m.id = l.member_id
         WHERE l.id = ?`
      )
      .get(info.lastInsertRowid) as LoanRecord;

    return { loan };
  })();

  return result;
}

export async function updateLoan(
  loanId: number,
  input: UpdateLoanInput
): Promise<OpResult<{ loan: LoanRecord }>> {
  if (isPostgresConfigured()) {
    const pool = await ensurePgReady();
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const loanRes = await client.query<{
        id: number;
        book_id: number;
        returned_at: Date | string | null;
        due_at: Date | string;
        status: string;
      }>('SELECT id, book_id, returned_at, due_at, status FROM loans WHERE id = $1 FOR UPDATE', [loanId]);

      if (loanRes.rows.length === 0) {
        await client.query('ROLLBACK');
        return { error: 'Loan record not found', status: 404 };
      }

      const loan = loanRes.rows[0];
      if (loan.returned_at !== null || loan.status === 'Returned') {
        await client.query('ROLLBACK');
        return { error: 'This book loan has already been returned', status: 409 };
      }

      if (input.action === 'return') {
        const nowIso = new Date().toISOString();
        await client.query(`UPDATE loans SET returned_at = $1, status = 'Returned' WHERE id = $2`, [
          nowIso,
          loanId,
        ]);
        await client.query(
          `UPDATE books
           SET available_copies = LEAST(total_copies, available_copies + 1)
           WHERE id = $1`,
          [loan.book_id]
        );
      } else {
        const baseDate = Math.max(Date.now(), new Date(loan.due_at).getTime());
        const extendedDue = new Date(
          baseDate + input.extend_days * 24 * 60 * 60 * 1000
        ).toISOString();

        await client.query(`UPDATE loans SET due_at = $1, status = 'Issued' WHERE id = $2`, [
          extendedDue,
          loanId,
        ]);
      }

      const updatedRes = await client.query(
        `SELECT
           l.*,
           b.title AS book_title,
           b.author AS book_author,
           b.isbn AS book_isbn,
           b.shelf_code AS book_shelf_code,
           b.spine_color AS book_spine_color,
           m.full_name AS member_name,
           m.member_code AS member_code,
           m.email AS member_email,
           m.membership_tier AS member_tier
         FROM loans l
         JOIN books b ON b.id = l.book_id
         JOIN members m ON m.id = l.member_id
         WHERE l.id = $1`,
        [loanId]
      );

      await client.query('COMMIT');
      return { loan: serializePgRow<LoanRecord>(updatedRes.rows[0]) };
    } catch (err) {
      try {
        await client.query('ROLLBACK');
      } catch {
        // ignore rollback error
      }
      throw err;
    } finally {
      client.release();
    }
  }

  const db = getSqliteDb();
  const result = db.transaction(() => {
    const loan = db.prepare('SELECT * FROM loans WHERE id = ?').get(loanId) as
      | { id: number; book_id: number; returned_at: string | null; due_at: string; status: string }
      | undefined;

    if (!loan) {
      return { error: 'Loan record not found', status: 404 as const };
    }
    if (loan.returned_at !== null || loan.status === 'Returned') {
      return { error: 'This book loan has already been returned', status: 409 as const };
    }

    if (input.action === 'return') {
      const nowIso = new Date().toISOString();
      db.prepare(`UPDATE loans SET returned_at = ?, status = 'Returned' WHERE id = ?`).run(
        nowIso,
        loanId
      );
      db.prepare(
        `UPDATE books
         SET available_copies = MIN(total_copies, available_copies + 1)
         WHERE id = ?`
      ).run(loan.book_id);
    } else {
      const baseDate = Math.max(Date.now(), new Date(loan.due_at).getTime());
      const extendedDue = new Date(
        baseDate + input.extend_days * 24 * 60 * 60 * 1000
      ).toISOString();

      db.prepare(`UPDATE loans SET due_at = ?, status = 'Issued' WHERE id = ?`).run(
        extendedDue,
        loanId
      );
    }

    const updated = db
      .prepare(
        `SELECT
           l.*,
           b.title AS book_title,
           b.author AS book_author,
           b.isbn AS book_isbn,
           b.shelf_code AS book_shelf_code,
           b.spine_color AS book_spine_color,
           m.full_name AS member_name,
           m.member_code AS member_code,
           m.email AS member_email,
           m.membership_tier AS member_tier
         FROM loans l
         JOIN books b ON b.id = l.book_id
         JOIN members m ON m.id = l.member_id
         WHERE l.id = ?`
      )
      .get(loanId) as LoanRecord;

    return { loan: updated };
  })();

  return result;
}

export async function getLibraryStats(): Promise<LibraryStats> {
  if (isPostgresConfigured()) {
    const pool = await ensurePgReady();
    await pgRefreshOverdue(pool);

    const [bookTotalsRes, memberTotalsRes, loanTotalsRes, categoriesRes, recentLoansRes] =
      await Promise.all([
        pool.query<{ total_titles: number; total_copies: number; available_copies: number }>(
          `SELECT
             COUNT(*)::int AS total_titles,
             COALESCE(SUM(total_copies), 0)::int AS total_copies,
             COALESCE(SUM(available_copies), 0)::int AS available_copies
           FROM books`
        ),
        pool.query<{ total_members: number; active_members: number }>(
          `SELECT
             COUNT(*)::int AS total_members,
             COALESCE(SUM(CASE WHEN status = 'Active' THEN 1 ELSE 0 END), 0)::int AS active_members
           FROM members`
        ),
        pool.query<{ active_loans: number; overdue_loans: number; returned_loans: number }>(
          `SELECT
             COALESCE(SUM(CASE WHEN status IN ('Issued', 'Overdue') THEN 1 ELSE 0 END), 0)::int AS active_loans,
             COALESCE(SUM(CASE WHEN status = 'Overdue' THEN 1 ELSE 0 END), 0)::int AS overdue_loans,
             COALESCE(SUM(CASE WHEN status = 'Returned' THEN 1 ELSE 0 END), 0)::int AS returned_loans
           FROM loans`
        ),
        pool.query<{
          category: string;
          title_count: number;
          total_copies: number;
          available_copies: number;
        }>(
          `SELECT
             category,
             COUNT(*)::int AS title_count,
             COALESCE(SUM(total_copies), 0)::int AS total_copies,
             COALESCE(SUM(available_copies), 0)::int AS available_copies
           FROM books
           GROUP BY category
           ORDER BY total_copies DESC`
        ),
        pool.query(
          `SELECT
             l.*,
             b.title AS book_title,
             b.author AS book_author,
             b.isbn AS book_isbn,
             b.shelf_code AS book_shelf_code,
             b.spine_color AS book_spine_color,
             m.full_name AS member_name,
             m.member_code AS member_code,
             m.email AS member_email,
             m.membership_tier AS member_tier
           FROM loans l
           JOIN books b ON b.id = l.book_id
           JOIN members m ON m.id = l.member_id
           ORDER BY l.issued_at DESC
           LIMIT 6`
        ),
      ]);

    const bt = bookTotalsRes.rows[0] ?? { total_titles: 0, total_copies: 0, available_copies: 0 };
    const mt = memberTotalsRes.rows[0] ?? { total_members: 0, active_members: 0 };
    const lt = loanTotalsRes.rows[0] ?? { active_loans: 0, overdue_loans: 0, returned_loans: 0 };

    return {
      totalTitles: bt.total_titles,
      totalCopies: bt.total_copies,
      availableCopies: bt.available_copies,
      checkedOutCopies: bt.total_copies - bt.available_copies,
      totalMembers: mt.total_members,
      activeMembers: mt.active_members,
      activeLoans: lt.active_loans,
      overdueLoans: lt.overdue_loans,
      returnedLoans: lt.returned_loans,
      categories: categoriesRes.rows.map((row) => ({
        category: row.category,
        titleCount: row.title_count,
        totalCopies: row.total_copies,
        availableCopies: row.available_copies,
      })),
      recentLoans: recentLoansRes.rows.map((row) => serializePgRow<LoanRecord>(row)),
    };
  }

  const db = getSqliteDb();
  sqliteRefreshOverdue(db);

  const bookTotals = db
    .prepare(
      `SELECT
         COUNT(*) AS totalTitles,
         COALESCE(SUM(total_copies), 0) AS totalCopies,
         COALESCE(SUM(available_copies), 0) AS availableCopies
       FROM books`
    )
    .get() as { totalTitles: number; totalCopies: number; availableCopies: number };

  const memberTotals = db
    .prepare(
      `SELECT
         COUNT(*) AS totalMembers,
         COALESCE(SUM(CASE WHEN status = 'Active' THEN 1 ELSE 0 END), 0) AS activeMembers
       FROM members`
    )
    .get() as { totalMembers: number; activeMembers: number };

  const loanTotals = db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN status IN ('Issued', 'Overdue') THEN 1 ELSE 0 END), 0) AS activeLoans,
         COALESCE(SUM(CASE WHEN status = 'Overdue' THEN 1 ELSE 0 END), 0) AS overdueLoans,
         COALESCE(SUM(CASE WHEN status = 'Returned' THEN 1 ELSE 0 END), 0) AS returnedLoans
       FROM loans`
    )
    .get() as { activeLoans: number; overdueLoans: number; returnedLoans: number };

  const categories = db
    .prepare(
      `SELECT
         category,
         COUNT(*) AS titleCount,
         COALESCE(SUM(total_copies), 0) AS totalCopies,
         COALESCE(SUM(available_copies), 0) AS availableCopies
       FROM books
       GROUP BY category
       ORDER BY totalCopies DESC`
    )
    .all() as LibraryStats['categories'];

  const recentLoans = db
    .prepare(
      `SELECT
         l.*,
         b.title AS book_title,
         b.author AS book_author,
         b.isbn AS book_isbn,
         b.shelf_code AS book_shelf_code,
         b.spine_color AS book_spine_color,
         m.full_name AS member_name,
         m.member_code AS member_code,
         m.email AS member_email,
         m.membership_tier AS member_tier
       FROM loans l
       JOIN books b ON b.id = l.book_id
       JOIN members m ON m.id = l.member_id
       ORDER BY datetime(l.issued_at) DESC
       LIMIT 6`
    )
    .all() as LoanRecord[];

  return {
    totalTitles: bookTotals.totalTitles,
    totalCopies: bookTotals.totalCopies,
    availableCopies: bookTotals.availableCopies,
    checkedOutCopies: bookTotals.totalCopies - bookTotals.availableCopies,
    totalMembers: memberTotals.totalMembers,
    activeMembers: memberTotals.activeMembers,
    activeLoans: loanTotals.activeLoans,
    overdueLoans: loanTotals.overdueLoans,
    returnedLoans: loanTotals.returnedLoans,
    categories,
    recentLoans,
  };
}

export async function getPortalInitialData(): Promise<{
  books: Book[];
  members: Member[];
  loans: LoanRecord[];
  stats: LibraryStats;
}> {
  const [books, members, loans, stats] = await Promise.all([
    getBooks(),
    getMembers(),
    getLoans(),
    getLibraryStats(),
  ]);
  return { books, members, loans, stats };
}
