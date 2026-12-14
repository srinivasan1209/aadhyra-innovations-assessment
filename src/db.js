const path = require('path');
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');
const { Pool } = require('pg');

const ENROLLMENT_MIGRATIONS = [
  {
    name: 'opportunity_type',
    ddl: "ALTER TABLE enrollments ADD COLUMN opportunity_type TEXT NOT NULL DEFAULT 'Job'"
  },
  {
    name: 'experience_level',
    ddl: "ALTER TABLE enrollments ADD COLUMN experience_level TEXT NOT NULL DEFAULT 'Fresher'"
  },
  {
    name: 'domain',
    ddl: "ALTER TABLE enrollments ADD COLUMN domain TEXT NOT NULL DEFAULT ''"
  },
  {
    name: 'education_level',
    ddl: "ALTER TABLE enrollments ADD COLUMN education_level TEXT NOT NULL DEFAULT 'UG'"
  },
  {
    name: 'education_details',
    ddl: "ALTER TABLE enrollments ADD COLUMN education_details TEXT DEFAULT ''"
  },
  {
    name: 'skills',
    ddl: "ALTER TABLE enrollments ADD COLUMN skills TEXT NOT NULL DEFAULT ''"
  },
  {
    name: 'preferred_joining',
    ddl: "ALTER TABLE enrollments ADD COLUMN preferred_joining TEXT NOT NULL DEFAULT 'Immediate'"
  },
  {
    name: 'reference_name',
    ddl: "ALTER TABLE enrollments ADD COLUMN reference_name TEXT DEFAULT ''"
  },
  {
    name: 'payment_scanner',
    ddl: "ALTER TABLE enrollments ADD COLUMN payment_scanner TEXT NOT NULL DEFAULT 'Scanner 1 (rgmprasanth-2@okicici)'"
  },
  {
    name: 'terms_accepted',
    ddl: 'ALTER TABLE enrollments ADD COLUMN terms_accepted INTEGER NOT NULL DEFAULT 1'
  }
];

function migrateSqliteEnrollments(rawDb) {
  const cols = rawDb.prepare('PRAGMA table_info(enrollments)').all();
  const existing = new Set(cols.map((c) => c.name));
  for (const col of ENROLLMENT_MIGRATIONS) {
    if (!existing.has(col.name)) {
      rawDb.exec(col.ddl);
    }
  }
}

/**
 * Convert `?` SQLite positional placeholders into `$1, $2, ...` for PostgreSQL,
 * ignoring `?` inside single-quoted string literals.
 */
function convertPlaceholders(sql) {
  let out = '';
  let index = 1;
  let inSingleQuote = false;

  for (let i = 0; i < sql.length; i += 1) {
    const ch = sql[i];
    if (ch === "'") {
      if (inSingleQuote && sql[i + 1] === "'") {
        out += "''";
        i += 1;
        continue;
      }
      inSingleQuote = !inSingleQuote;
      out += ch;
    } else if (ch === '?' && !inSingleQuote) {
      out += `$${index}`;
      index += 1;
    } else {
      out += ch;
    }
  }
  return out;
}

function sanitizeParams(params = []) {
  return params.map((p) => (p === undefined ? null : p));
}

function createSqliteAdapter(rawDb) {
  const makeTx = () => ({
    kind: 'sqlite',
    async queryOne(sql, params = []) {
      const row = rawDb.prepare(sql).get(...sanitizeParams(params));
      return row || null;
    },
    async queryAll(sql, params = []) {
      return rawDb.prepare(sql).all(...sanitizeParams(params));
    },
    async execute(sql, params = []) {
      const info = rawDb.prepare(sql).run(...sanitizeParams(params));
      return { changes: Number(info.changes || 0) };
    },
    async insertReturningId(sql, params = []) {
      const info = rawDb.prepare(sql).run(...sanitizeParams(params));
      return Number(info.lastInsertRowid);
    }
  });

  const adapter = makeTx();
  adapter.raw = rawDb;
  adapter.withTransaction = async (fn) => {
    rawDb.exec('BEGIN');
    try {
      const result = await fn(makeTx());
      rawDb.exec('COMMIT');
      return result;
    } catch (err) {
      try {
        rawDb.exec('ROLLBACK');
      } catch {
        // ignore rollback error
      }
      throw err;
    }
  };
  adapter.close = async () => {
    rawDb.close();
  };
  return adapter;
}

function createPostgresAdapter(pool) {
  const makeExecutor = (runner) => ({
    kind: 'postgres',
    async queryOne(sql, params = []) {
      const res = await runner.query(convertPlaceholders(sql), sanitizeParams(params));
      return res.rows[0] || null;
    },
    async queryAll(sql, params = []) {
      const res = await runner.query(convertPlaceholders(sql), sanitizeParams(params));
      return res.rows;
    },
    async execute(sql, params = []) {
      const res = await runner.query(convertPlaceholders(sql), sanitizeParams(params));
      return { changes: Number(res.rowCount || 0) };
    },
    async insertReturningId(sql, params = []) {
      const trimmed = sql.trim().replace(/;+$/, '');
      const withReturning = /\bRETURNING\b/i.test(trimmed) ? trimmed : `${trimmed} RETURNING id`;
      const res = await runner.query(convertPlaceholders(withReturning), sanitizeParams(params));
      return Number(res.rows[0]?.id || 0);
    }
  });

  const adapter = makeExecutor(pool);
  adapter.pool = pool;
  adapter.withTransaction = async (fn) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const result = await fn(makeExecutor(client));
      await client.query('COMMIT');
      return result;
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
  };
  adapter.close = async () => {
    await pool.end();
  };
  return adapter;
}

function shouldUseSsl(connectionString) {
  const lower = connectionString.toLowerCase();
  if (lower.includes('sslmode=disable')) return false;
  if (lower.includes('localhost') || lower.includes('127.0.0.1')) return false;
  return { rejectUnauthorized: false };
}

/**
 * Initialize database in PostgreSQL mode (when DATABASE_URL is set and no customDbPath is passed)
 * or local SQLite mode otherwise.
 * @param {string} [customDbPath]
 */
async function initDatabase(customDbPath) {
  const databaseUrl = !customDbPath ? (process.env.DATABASE_URL || '').trim() : '';

  if (databaseUrl) {
    const pool = new Pool({
      connectionString: databaseUrl,
      ssl: shouldUseSsl(databaseUrl),
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000
    });

    await pool.query(`
      CREATE TABLE IF NOT EXISTS enrollments (
        id SERIAL PRIMARY KEY,
        full_name TEXT NOT NULL,
        opportunity_type TEXT NOT NULL DEFAULT 'Job' CHECK(opportunity_type IN ('Job','Internship')),
        experience_level TEXT NOT NULL DEFAULT 'Fresher' CHECK(experience_level IN ('Fresher','Experienced')),
        domain TEXT NOT NULL DEFAULT '',
        candidate_type TEXT NOT NULL CHECK(candidate_type IN ('College','Working')),
        organization TEXT NOT NULL,
        department_or_role TEXT DEFAULT '',
        education_level TEXT NOT NULL DEFAULT 'UG' CHECK(education_level IN ('UG','PG','Specialisation')),
        education_details TEXT DEFAULT '',
        skills TEXT NOT NULL DEFAULT '',
        preferred_joining TEXT NOT NULL DEFAULT 'Immediate' CHECK(preferred_joining IN ('Immediate','15 Days','30 Days')),
        reference_name TEXT DEFAULT '',
        mobile TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        fee_amount INTEGER NOT NULL DEFAULT 299,
        payment_scanner TEXT NOT NULL DEFAULT 'Scanner 1 (rgmprasanth-2@okicici)',
        transaction_id TEXT DEFAULT '',
        payment_proof_filename TEXT NOT NULL,
        payment_proof_original TEXT NOT NULL,
        resume_filename TEXT NOT NULL,
        resume_original TEXT NOT NULL,
        terms_accepted INTEGER NOT NULL DEFAULT 1,
        payment_status TEXT NOT NULL DEFAULT 'Pending' CHECK(payment_status IN ('Pending','Verified','Rejected')),
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS questions (
        id SERIAL PRIMARY KEY,
        round_number INTEGER NOT NULL CHECK(round_number BETWEEN 1 AND 4),
        round_key TEXT NOT NULL CHECK(round_key IN ('numerical','verbal','logical','reasoning')),
        round_label TEXT NOT NULL,
        question_order INTEGER NOT NULL,
        question_text TEXT NOT NULL,
        option_a TEXT NOT NULL,
        option_b TEXT NOT NULL,
        option_c TEXT NOT NULL,
        option_d TEXT NOT NULL,
        correct_option TEXT NOT NULL CHECK(correct_option IN ('A','B','C','D')),
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS attempts (
        id SERIAL PRIMARY KEY,
        enrollment_id INTEGER NOT NULL UNIQUE REFERENCES enrollments(id) ON DELETE CASCADE,
        email TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'in_progress' CHECK(status IN ('in_progress','completed','timed_out')),
        started_at TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        submitted_at TEXT,
        time_taken_seconds INTEGER DEFAULT 0,
        round1_score INTEGER DEFAULT 0,
        round2_score INTEGER DEFAULT 0,
        round3_score INTEGER DEFAULT 0,
        round4_score INTEGER DEFAULT 0,
        total_score INTEGER DEFAULT 0,
        total_questions INTEGER DEFAULT 40,
        percentage DOUBLE PRECISION DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS attempt_answers (
        id SERIAL PRIMARY KEY,
        attempt_id INTEGER NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
        question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
        selected_option TEXT CHECK(selected_option IN ('A','B','C','D') OR selected_option IS NULL),
        flagged INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL,
        UNIQUE(attempt_id, question_id)
      );

      CREATE TABLE IF NOT EXISTS email_logs (
        id SERIAL PRIMARY KEY,
        enrollment_id INTEGER REFERENCES enrollments(id) ON DELETE SET NULL,
        recipient_email TEXT NOT NULL,
        recipient_name TEXT NOT NULL,
        subject TEXT NOT NULL,
        html_body TEXT NOT NULL,
        test_url TEXT NOT NULL,
        status TEXT NOT NULL CHECK(status IN ('sent','local_preview','failed')),
        error_message TEXT DEFAULT '',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS uploaded_files (
        filename TEXT PRIMARY KEY,
        category TEXT NOT NULL CHECK(category IN ('payment-proofs','resumes')),
        original_name TEXT NOT NULL,
        mime_type TEXT NOT NULL,
        size_bytes INTEGER NOT NULL,
        data BYTEA NOT NULL,
        created_at TEXT NOT NULL
      );
    `);

    return createPostgresAdapter(pool);
  }

  // Local SQLite mode
  const dbPath =
    customDbPath ||
    process.env.DB_PATH ||
    path.join(__dirname, '..', 'data', 'assessment.db');

  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const rawDb = new DatabaseSync(dbPath);
  rawDb.exec('PRAGMA journal_mode = WAL;');
  rawDb.exec('PRAGMA foreign_keys = ON;');

  rawDb.exec(`
    CREATE TABLE IF NOT EXISTS enrollments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      opportunity_type TEXT NOT NULL DEFAULT 'Job' CHECK(opportunity_type IN ('Job','Internship')),
      experience_level TEXT NOT NULL DEFAULT 'Fresher' CHECK(experience_level IN ('Fresher','Experienced')),
      domain TEXT NOT NULL DEFAULT '',
      candidate_type TEXT NOT NULL CHECK(candidate_type IN ('College','Working')),
      organization TEXT NOT NULL,
      department_or_role TEXT DEFAULT '',
      education_level TEXT NOT NULL DEFAULT 'UG' CHECK(education_level IN ('UG','PG','Specialisation')),
      education_details TEXT DEFAULT '',
      skills TEXT NOT NULL DEFAULT '',
      preferred_joining TEXT NOT NULL DEFAULT 'Immediate' CHECK(preferred_joining IN ('Immediate','15 Days','30 Days')),
      reference_name TEXT DEFAULT '',
      mobile TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      fee_amount INTEGER NOT NULL DEFAULT 299,
      payment_scanner TEXT NOT NULL DEFAULT 'Scanner 1 (rgmprasanth-2@okicici)',
      transaction_id TEXT DEFAULT '',
      payment_proof_filename TEXT NOT NULL,
      payment_proof_original TEXT NOT NULL,
      resume_filename TEXT NOT NULL,
      resume_original TEXT NOT NULL,
      terms_accepted INTEGER NOT NULL DEFAULT 1,
      payment_status TEXT NOT NULL DEFAULT 'Pending' CHECK(payment_status IN ('Pending','Verified','Rejected')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      round_number INTEGER NOT NULL CHECK(round_number BETWEEN 1 AND 4),
      round_key TEXT NOT NULL CHECK(round_key IN ('numerical','verbal','logical','reasoning')),
      round_label TEXT NOT NULL,
      question_order INTEGER NOT NULL,
      question_text TEXT NOT NULL,
      option_a TEXT NOT NULL,
      option_b TEXT NOT NULL,
      option_c TEXT NOT NULL,
      option_d TEXT NOT NULL,
      correct_option TEXT NOT NULL CHECK(correct_option IN ('A','B','C','D')),
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      enrollment_id INTEGER NOT NULL UNIQUE REFERENCES enrollments(id) ON DELETE CASCADE,
      email TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'in_progress' CHECK(status IN ('in_progress','completed','timed_out')),
      started_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      submitted_at TEXT,
      time_taken_seconds INTEGER DEFAULT 0,
      round1_score INTEGER DEFAULT 0,
      round2_score INTEGER DEFAULT 0,
      round3_score INTEGER DEFAULT 0,
      round4_score INTEGER DEFAULT 0,
      total_score INTEGER DEFAULT 0,
      total_questions INTEGER DEFAULT 40,
      percentage REAL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS attempt_answers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      attempt_id INTEGER NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
      question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
      selected_option TEXT CHECK(selected_option IN ('A','B','C','D') OR selected_option IS NULL),
      flagged INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL,
      UNIQUE(attempt_id, question_id)
    );

    CREATE TABLE IF NOT EXISTS email_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      enrollment_id INTEGER REFERENCES enrollments(id) ON DELETE SET NULL,
      recipient_email TEXT NOT NULL,
      recipient_name TEXT NOT NULL,
      subject TEXT NOT NULL,
      html_body TEXT NOT NULL,
      test_url TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('sent','local_preview','failed')),
      error_message TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS uploaded_files (
      filename TEXT PRIMARY KEY,
      category TEXT NOT NULL CHECK(category IN ('payment-proofs','resumes')),
      original_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      data BLOB NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  migrateSqliteEnrollments(rawDb);
  return createSqliteAdapter(rawDb);
}

module.exports = { initDatabase, convertPlaceholders };
