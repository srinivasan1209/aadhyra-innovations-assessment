const path = require('path');
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');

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

function migrateEnrollmentsTable(db) {
  const cols = db.prepare('PRAGMA table_info(enrollments)').all();
  const existing = new Set(cols.map((c) => c.name));
  for (const col of ENROLLMENT_MIGRATIONS) {
    if (!existing.has(col.name)) {
      db.exec(col.ddl);
    }
  }
}

/**
 * Initialize SQLite database with WAL mode, foreign keys, and required tables.
 * @param {string} [customDbPath]
 * @returns {DatabaseSync}
 */
function initDatabase(customDbPath) {
  const dbPath =
    customDbPath ||
    process.env.DB_PATH ||
    path.join(__dirname, '..', 'data', 'assessment.db');

  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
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
      total_questions INTEGER DEFAULT 80,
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
  `);

  migrateEnrollmentsTable(db);

  return db;
}

module.exports = { initDatabase };
