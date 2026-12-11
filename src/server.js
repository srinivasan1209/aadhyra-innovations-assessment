const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const multer = require('multer');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { initDatabase } = require('./db');
const { seedQuestionsIfEmpty } = require('./seed-questions');
const {
  getAdminEmail,
  verifyAdminCredentials,
  getAuthenticatedAdmin,
  setAdminSessionCookie,
  clearAdminSessionCookie,
  requireAdmin
} = require('./auth');
const { sendAssessmentEmail, isSmtpConfigured } = require('./mailer');
const {
  generateExcelBuffer,
  syncExcelFile,
  getSyncedExcelPath,
  EXCEL_FILENAME
} = require('./excel');

const DURATION_SECONDS = 30 * 60; // 30 minutes (1800 seconds)
const EXPIRY_GRACE_MS = 15 * 1000;
const PAYMENT_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.pdf']);
const RESUME_EXTENSIONS = new Set(['.pdf', '.doc', '.docx']);

const DOMAINS = [
  'Java Developer',
  'Java Full Stack',
  'Python Developer',
  'Python Full Stack',
  'AI/ML',
  'Data Science',
  'Data Analytics',
  'UI/UX Design',
  'HR',
  'Digital Marketing',
  'Video Editing',
  'Social Media Marketing'
];

const SCANNERS = [
  {
    id: 'scanner1',
    label: 'Scanner 1 (rgmprasanth-2@okicici)',
    shortLabel: 'Scanner 1',
    upiId: 'rgmprasanth-2@okicici',
    image: '/assets/payment-scanner-1.jpg'
  },
  {
    id: 'scanner2',
    label: 'Scanner 2 (rgmprasanth-5@okicici)',
    shortLabel: 'Scanner 2',
    upiId: 'rgmprasanth-5@okicici',
    image: '/assets/payment-scanner-2.jpg'
  }
];

const OPPORTUNITY_TYPES = ['Job', 'Internship'];
const EXPERIENCE_LEVELS = ['Fresher', 'Experienced'];
const EDUCATION_LEVELS = ['UG', 'PG', 'Specialisation'];
const JOINING_OPTIONS = ['Immediate', '15 Days', '30 Days'];

function resolveScannerLabel(rawScanner) {
  const val = String(rawScanner || '').trim();
  const match = SCANNERS.find(
    (s) => s.id === val || s.label === val || s.upiId === val
  );
  return match ? match.label : null;
}

function sanitizeFilename(name) {
  const base = path.basename(String(name || 'file')).replace(/[^a-zA-Z0-9._-]/g, '_');
  return base.slice(-80) || 'upload';
}

function getUploadsRoot() {
  return process.env.UPLOADS_DIR || path.join(__dirname, '..', 'data', 'uploads');
}

function removeUploadedFiles(files) {
  if (!files) return;
  for (const field of Object.keys(files)) {
    for (const file of files[field] || []) {
      if (file && file.path && fs.existsSync(file.path)) {
        try {
          fs.unlinkSync(file.path);
        } catch {
          // ignore cleanup failure
        }
      }
    }
  }
}

/**
 * Grade an attempt strictly server-side and persist scores.
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {object} attempt
 * @param {boolean} timedOut
 */
function finalizeAttempt(db, attempt, timedOut) {
  if (attempt.status === 'completed' || attempt.status === 'timed_out') {
    return attempt;
  }

  const nowMs = Date.now();
  const startedMs = Date.parse(attempt.started_at);
  const expiresMs = Date.parse(attempt.expires_at);
  const isTimedOut = Boolean(timedOut || nowMs > expiresMs + EXPIRY_GRACE_MS);
  const submittedAt = new Date(isTimedOut ? Math.min(nowMs, expiresMs) : nowMs).toISOString();
  const rawSeconds = Math.max(0, Math.round((nowMs - startedMs) / 1000));
  const timeTakenSeconds = Math.min(DURATION_SECONDS, rawSeconds);

  const gradedRows = db
    .prepare(`
      SELECT q.round_number, q.correct_option, aa.selected_option
      FROM questions q
      LEFT JOIN attempt_answers aa
        ON aa.question_id = q.id AND aa.attempt_id = ?
      ORDER BY q.round_number ASC, q.question_order ASC
    `)
    .all(attempt.id);

  let r1 = 0;
  let r2 = 0;
  let r3 = 0;
  let r4 = 0;
  let answeredCount = 0;

  for (const row of gradedRows) {
    if (row.selected_option) answeredCount += 1;
    if (row.selected_option && row.selected_option === row.correct_option) {
      if (row.round_number === 1) r1 += 1;
      else if (row.round_number === 2) r2 += 1;
      else if (row.round_number === 3) r3 += 1;
      else if (row.round_number === 4) r4 += 1;
    }
  }

  const totalQuestions = gradedRows.length || 80;
  const totalScore = r1 + r2 + r3 + r4;
  const percentage = Number(((totalScore / totalQuestions) * 100).toFixed(2));
  const finalStatus = isTimedOut ? 'timed_out' : 'completed';

  db.prepare(`
    UPDATE attempts
    SET
      status = ?,
      submitted_at = ?,
      time_taken_seconds = ?,
      round1_score = ?,
      round2_score = ?,
      round3_score = ?,
      round4_score = ?,
      total_score = ?,
      total_questions = ?,
      percentage = ?
    WHERE id = ?
  `).run(
    finalStatus,
    submittedAt,
    timeTakenSeconds,
    r1,
    r2,
    r3,
    r4,
    totalScore,
    totalQuestions,
    percentage,
    attempt.id
  );

  const updated = db.prepare('SELECT * FROM attempts WHERE id = ?').get(attempt.id);
  updated.answeredCount = answeredCount;
  return updated;
}

function getBaseUrl(req) {
  if (process.env.BASE_URL && process.env.BASE_URL.trim()) {
    return process.env.BASE_URL.trim().replace(/\/+$/, '');
  }
  const rawProto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const proto = String(rawProto).split(',')[0].trim();
  const host = req.get('host') || `localhost:${process.env.PORT || 3000}`;
  return `${proto}://${host}`;
}

function createApp(options = {}) {
  const db = initDatabase(options.dbPath);
  const seeded = seedQuestionsIfEmpty(db);

  const uploadsRoot = getUploadsRoot();
  const paymentDir = path.join(uploadsRoot, 'payment-proofs');
  const resumeDir = path.join(uploadsRoot, 'resumes');
  fs.mkdirSync(paymentDir, { recursive: true });
  fs.mkdirSync(resumeDir, { recursive: true });

  const storage = multer.diskStorage({
    destination: (req, file, cb) => {
      if (file.fieldname === 'payment_proof') cb(null, paymentDir);
      else if (file.fieldname === 'resume') cb(null, resumeDir);
      else cb(new Error('Unexpected upload field'));
    },
    filename: (req, file, cb) => {
      const unique = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}-${sanitizeFilename(file.originalname)}`;
      cb(null, unique);
    }
  });

  const upload = multer({
    storage,
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      if (file.fieldname === 'payment_proof') {
        if (!PAYMENT_EXTENSIONS.has(ext)) {
          return cb(new Error('Payment proof must be JPG, PNG, WEBP, or PDF.'));
        }
        return cb(null, true);
      }
      if (file.fieldname === 'resume') {
        if (!RESUME_EXTENSIONS.has(ext)) {
          return cb(new Error('Resume must be PDF, DOC, or DOCX.'));
        }
        return cb(null, true);
      }
      return cb(new Error('Invalid file field.'));
    }
  });

  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '2mb' }));

  const publicDir = path.join(__dirname, '..', 'public');
  app.use(express.static(publicDir));

  // Page routes
  app.get('/', (req, res) => res.sendFile(path.join(publicDir, 'index.html')));
  app.get('/assessment', (req, res) => res.sendFile(path.join(publicDir, 'assessment.html')));
  app.get('/admin', (req, res) => res.sendFile(path.join(publicDir, 'admin.html')));

  // Public config
  app.get('/api/config', (req, res) => {
    const feeAmount = Number(process.env.REGISTRATION_FEE_AMOUNT || 299);
    const feeDisplay = process.env.REGISTRATION_FEE || `₹${feeAmount}`;
    res.json({
      organization: 'Aadhyra Innovations',
      assessmentTitle: 'Assessment 1',
      adminEmail: getAdminEmail(),
      scanners: SCANNERS,
      domains: DOMAINS,
      registrationFee: feeDisplay,
      registrationFeeAmount: feeAmount,
      durationMinutes: 30,
      totalQuestions: 80,
      rounds: [
        { roundNumber: 1, key: 'numerical', name: 'Numerical', questions: 20 },
        { roundNumber: 2, key: 'verbal', name: 'Verbal', questions: 20 },
        { roundNumber: 3, key: 'logical', name: 'Logical', questions: 20 },
        { roundNumber: 4, key: 'reasoning', name: 'Reasoning', questions: 20 }
      ]
    });
  });

  // Enrollment submission
  app.post(
    '/api/enroll',
    (req, res, next) => {
      const uploader = upload.fields([
        { name: 'payment_proof', maxCount: 1 },
        { name: 'resume', maxCount: 1 }
      ]);
      uploader(req, res, (err) => {
        if (err) {
          removeUploadedFiles(req.files);
          return res.status(400).json({ error: err.message || 'File upload failed.' });
        }
        next();
      });
    },
    async (req, res) => {
      const files = req.files || {};
      const proofFile = files.payment_proof && files.payment_proof[0];
      const resumeFile = files.resume && files.resume[0];

      try {
        const fullName = String(req.body.full_name || '').trim();
        const opportunityType = String(req.body.opportunity_type || '').trim();
        const experienceLevel = String(req.body.experience_level || '').trim();
        const domain = String(req.body.domain || '').trim();
        const candidateType = String(req.body.candidate_type || '').trim();
        const organization = String(req.body.organization || '').trim();
        const departmentOrRole = String(req.body.department_or_role || '').trim();
        const educationLevel = String(req.body.education_level || '').trim();
        const educationDetails = String(req.body.education_details || '').trim();
        const skills = String(req.body.skills || '').trim();
        const preferredJoining = String(req.body.preferred_joining || '').trim();
        const referenceName = String(req.body.reference_name || '').trim();
        const mobile = String(req.body.mobile || '').trim();
        const email = String(req.body.email || '').trim().toLowerCase();
        const scannerLabel = resolveScannerLabel(req.body.payment_scanner) || SCANNERS[0].label;
        const transactionId = String(req.body.transaction_id || '').trim();
        const termsRaw = String(req.body.terms_accepted || '').trim().toLowerCase();
        const termsAccepted = ['true', 'on', '1', 'yes'].includes(termsRaw);
        const feeAmount = Number(process.env.REGISTRATION_FEE_AMOUNT || 299);

        if (!fullName || fullName.length < 2) {
          removeUploadedFiles(files);
          return res.status(400).json({ error: 'Please enter your full name.' });
        }
        if (!OPPORTUNITY_TYPES.includes(opportunityType)) {
          removeUploadedFiles(files);
          return res.status(400).json({ error: 'Please select Job or Internship.' });
        }
        if (!EXPERIENCE_LEVELS.includes(experienceLevel)) {
          removeUploadedFiles(files);
          return res.status(400).json({ error: 'Please select Fresher or Experienced.' });
        }
        if (!DOMAINS.includes(domain)) {
          removeUploadedFiles(files);
          return res.status(400).json({ error: 'Please select a valid Domain.' });
        }
        if (candidateType !== 'College' && candidateType !== 'Working') {
          removeUploadedFiles(files);
          return res.status(400).json({ error: 'Please select College or Working.' });
        }
        if (!organization || organization.length < 2) {
          removeUploadedFiles(files);
          return res.status(400).json({
            error:
              candidateType === 'College'
                ? 'Please enter your college name.'
                : 'Please enter your company/organization name.'
          });
        }
        if (!EDUCATION_LEVELS.includes(educationLevel)) {
          removeUploadedFiles(files);
          return res.status(400).json({ error: 'Please select your Education level (UG, PG, or Specialisation).' });
        }
        if (!skills || skills.length < 2) {
          removeUploadedFiles(files);
          return res.status(400).json({ error: 'Please enter your skills.' });
        }
        if (!JOINING_OPTIONS.includes(preferredJoining)) {
          removeUploadedFiles(files);
          return res.status(400).json({ error: 'Please select your Preferred Joining (Immediate, 15 Days, or 30 Days).' });
        }
        const digitsOnly = mobile.replace(/\D/g, '');
        if (digitsOnly.length < 10 || digitsOnly.length > 15) {
          removeUploadedFiles(files);
          return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          removeUploadedFiles(files);
          return res.status(400).json({ error: 'Please enter a valid email address.' });
        }
        if (!proofFile) {
          removeUploadedFiles(files);
          return res.status(400).json({ error: 'Payment proof attachment is required.' });
        }
        if (!resumeFile) {
          removeUploadedFiles(files);
          return res.status(400).json({ error: 'Resume upload is required.' });
        }
        if (!termsAccepted) {
          removeUploadedFiles(files);
          return res.status(400).json({
            error: 'You must accept the non-refundable Terms & Conditions (₹299 assessment and registration fee) before submitting.'
          });
        }

        const existing = db.prepare('SELECT id FROM enrollments WHERE email = ?').get(email);
        if (existing) {
          removeUploadedFiles(files);
          return res.status(409).json({
            error: `This email (${email}) is already enrolled for Assessment 1. You can go directly to the Assessment 1 Portal.`
          });
        }

        const now = new Date().toISOString();
        const insert = db.prepare(`
          INSERT INTO enrollments (
            full_name, opportunity_type, experience_level, domain,
            candidate_type, organization, department_or_role,
            education_level, education_details, skills, preferred_joining, reference_name,
            mobile, email, fee_amount, payment_scanner, transaction_id,
            payment_proof_filename, payment_proof_original,
            resume_filename, resume_original,
            terms_accepted, payment_status, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?)
        `);

        const result = insert.run(
          fullName,
          opportunityType,
          experienceLevel,
          domain,
          candidateType,
          organization,
          departmentOrRole,
          educationLevel,
          educationDetails,
          skills,
          preferredJoining,
          referenceName,
          mobile,
          email,
          feeAmount,
          scannerLabel,
          transactionId,
          proofFile.filename,
          proofFile.originalname,
          resumeFile.filename,
          resumeFile.originalname,
          1,
          now
        );

        const enrollment = db
          .prepare('SELECT * FROM enrollments WHERE id = ?')
          .get(Number(result.lastInsertRowid));

        const emailOutcome = await sendAssessmentEmail({
          db,
          enrollment,
          baseUrl: getBaseUrl(req)
        });

        await syncExcelFile(db);

        return res.status(201).json({
          ok: true,
          enrollment: {
            id: enrollment.id,
            full_name: enrollment.full_name,
            email: enrollment.email,
            opportunity_type: enrollment.opportunity_type,
            experience_level: enrollment.experience_level,
            domain: enrollment.domain,
            candidate_type: enrollment.candidate_type,
            organization: enrollment.organization,
            payment_scanner: enrollment.payment_scanner,
            fee_amount: enrollment.fee_amount,
            created_at: enrollment.created_at
          },
          emailStatus: emailOutcome.status,
          emailError: emailOutcome.errorMessage || null,
          testUrl: emailOutcome.testUrl,
          portalUrl: emailOutcome.portalUrl
        });
      } catch (err) {
        removeUploadedFiles(files);
        console.error('Enroll error:', err);
        return res.status(500).json({ error: 'Unable to complete enrollment right now.' });
      }
    }
  );

  // ================= CANDIDATE ASSESSMENT PORTAL APIs =================
  app.post('/api/assessment/verify', async (req, res) => {
    try {
      const email = String(req.body.email || '').trim().toLowerCase();
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }

      const enrollment = db
        .prepare('SELECT id, full_name, email, opportunity_type, domain, candidate_type, organization, created_at FROM enrollments WHERE email = ?')
        .get(email);

      if (!enrollment) {
        return res.status(404).json({
          error: 'This email is not registered for Assessment 1. Please complete the enrollment form first.'
        });
      }

      let attempt = db
        .prepare('SELECT * FROM attempts WHERE enrollment_id = ?')
        .get(enrollment.id);

      let remainingSeconds = DURATION_SECONDS;
      let status = 'not_started';

      if (attempt) {
        if (attempt.status === 'in_progress') {
          const expiresMs = Date.parse(attempt.expires_at);
          const nowMs = Date.now();
          if (nowMs >= expiresMs) {
            attempt = finalizeAttempt(db, attempt, true);
            await syncExcelFile(db);
            status = attempt.status;
            remainingSeconds = 0;
          } else {
            status = 'in_progress';
            remainingSeconds = Math.max(0, Math.floor((expiresMs - nowMs) / 1000));
          }
        } else {
          status = attempt.status;
          remainingSeconds = 0;
        }
      }

      return res.json({
        ok: true,
        candidate: enrollment,
        status,
        remainingSeconds,
        submittedAt: attempt ? attempt.submitted_at : null
      });
    } catch (err) {
      console.error('Verify error:', err);
      return res.status(500).json({ error: 'Could not verify candidate email.' });
    }
  });

  app.post('/api/assessment/start', async (req, res) => {
    try {
      const email = String(req.body.email || '').trim().toLowerCase();
      if (!email) {
        return res.status(400).json({ error: 'Registered email ID is required.' });
      }

      const enrollment = db
        .prepare('SELECT id, full_name, email, opportunity_type, domain, candidate_type, organization FROM enrollments WHERE email = ?')
        .get(email);

      if (!enrollment) {
        return res.status(404).json({ error: 'Email not found in enrollments.' });
      }

      let attempt = db
        .prepare('SELECT * FROM attempts WHERE enrollment_id = ?')
        .get(enrollment.id);

      if (attempt && (attempt.status === 'completed' || attempt.status === 'timed_out')) {
        return res.status(409).json({
          error: 'You have already submitted Assessment 1. Only one attempt is permitted.',
          status: attempt.status,
          submittedAt: attempt.submitted_at
        });
      }

      if (attempt && attempt.status === 'in_progress') {
        const expiresMs = Date.parse(attempt.expires_at);
        if (Date.now() >= expiresMs) {
          attempt = finalizeAttempt(db, attempt, true);
          await syncExcelFile(db);
          return res.status(409).json({
            error: 'Your 30-minute test window has expired and your responses were automatically submitted.',
            status: attempt.status,
            submittedAt: attempt.submitted_at
          });
        }
      }

      if (!attempt) {
        const nowMs = Date.now();
        const startedAt = new Date(nowMs).toISOString();
        const expiresAt = new Date(nowMs + DURATION_SECONDS * 1000).toISOString();
        const questionCountRow = db.prepare('SELECT COUNT(*) AS cnt FROM questions').get();
        const totalQuestions = questionCountRow ? questionCountRow.cnt : 80;

        const insertAttempt = db.prepare(`
          INSERT INTO attempts (
            enrollment_id, email, status, started_at, expires_at, total_questions
          ) VALUES (?, ?, 'in_progress', ?, ?, ?)
        `);
        const info = insertAttempt.run(
          enrollment.id,
          enrollment.email,
          startedAt,
          expiresAt,
          totalQuestions
        );
        attempt = db.prepare('SELECT * FROM attempts WHERE id = ?').get(Number(info.lastInsertRowid));
      }

      // IMPORTANT: Never select or send correct_option to candidate!
      const questions = db
        .prepare(`
          SELECT
            id, round_number, round_key, round_label, question_order,
            question_text, option_a, option_b, option_c, option_d
          FROM questions
          ORDER BY round_number ASC, question_order ASC
        `)
        .all();

      const savedRows = db
        .prepare('SELECT question_id, selected_option, flagged FROM attempt_answers WHERE attempt_id = ?')
        .all(attempt.id);

      const savedAnswers = {};
      for (const row of savedRows) {
        savedAnswers[row.question_id] = {
          selectedOption: row.selected_option || null,
          flagged: Boolean(row.flagged)
        };
      }

      const remainingSeconds = Math.max(
        0,
        Math.floor((Date.parse(attempt.expires_at) - Date.now()) / 1000)
      );

      return res.json({
        ok: true,
        attemptId: attempt.id,
        startedAt: attempt.started_at,
        expiresAt: attempt.expires_at,
        remainingSeconds,
        candidate: enrollment,
        questions,
        savedAnswers
      });
    } catch (err) {
      console.error('Start error:', err);
      return res.status(500).json({ error: 'Unable to start assessment.' });
    }
  });

  app.post('/api/assessment/save-answer', async (req, res) => {
    try {
      const email = String(req.body.email || '').trim().toLowerCase();
      const attemptId = Number(req.body.attemptId);
      const questionId = Number(req.body.questionId);
      const selectedOption = req.body.selectedOption ? String(req.body.selectedOption).toUpperCase() : null;
      const flagged = req.body.flagged ? 1 : 0;

      if (!email || !attemptId || !questionId) {
        return res.status(400).json({ error: 'Missing attempt or question details.' });
      }
      if (selectedOption !== null && !['A', 'B', 'C', 'D'].includes(selectedOption)) {
        return res.status(400).json({ error: 'Invalid option selected.' });
      }

      const attempt = db
        .prepare('SELECT * FROM attempts WHERE id = ? AND email = ?')
        .get(attemptId, email);

      if (!attempt) {
        return res.status(404).json({ error: 'Assessment attempt not found.' });
      }
      if (attempt.status !== 'in_progress') {
        return res.status(409).json({ error: 'Assessment already submitted.' });
      }

      if (Date.now() > Date.parse(attempt.expires_at) + EXPIRY_GRACE_MS) {
        finalizeAttempt(db, attempt, true);
        await syncExcelFile(db);
        return res.status(409).json({ error: 'Time expired. Assessment auto-submitted.' });
      }

      const qExists = db.prepare('SELECT id FROM questions WHERE id = ?').get(questionId);
      if (!qExists) {
        return res.status(404).json({ error: 'Question not found.' });
      }

      const now = new Date().toISOString();
      db.prepare(`
        INSERT INTO attempt_answers (attempt_id, question_id, selected_option, flagged, updated_at)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(attempt_id, question_id) DO UPDATE SET
          selected_option = excluded.selected_option,
          flagged = excluded.flagged,
          updated_at = excluded.updated_at
      `).run(attemptId, questionId, selectedOption, flagged, now);

      return res.json({ ok: true, savedAt: now });
    } catch (err) {
      console.error('Save answer error:', err);
      return res.status(500).json({ error: 'Failed to save answer.' });
    }
  });

  app.post('/api/assessment/submit', async (req, res) => {
    try {
      const email = String(req.body.email || '').trim().toLowerCase();
      const attemptId = Number(req.body.attemptId);
      const timedOut = Boolean(req.body.timedOut);
      const finalAnswers = req.body.answers && typeof req.body.answers === 'object' ? req.body.answers : null;

      if (!email || !attemptId) {
        return res.status(400).json({ error: 'Missing attempt identifier.' });
      }

      let attempt = db
        .prepare('SELECT * FROM attempts WHERE id = ? AND email = ?')
        .get(attemptId, email);

      if (!attempt) {
        return res.status(404).json({ error: 'Assessment attempt not found.' });
      }

      if (attempt.status === 'in_progress' && finalAnswers) {
        const now = new Date().toISOString();
        const upsert = db.prepare(`
          INSERT INTO attempt_answers (attempt_id, question_id, selected_option, flagged, updated_at)
          VALUES (?, ?, ?, ?, ?)
          ON CONFLICT(attempt_id, question_id) DO UPDATE SET
            selected_option = excluded.selected_option,
            flagged = excluded.flagged,
            updated_at = excluded.updated_at
        `);
        const validQ = db.prepare('SELECT id FROM questions WHERE id = ?');

        db.exec('BEGIN');
        try {
          for (const [qIdRaw, ansObj] of Object.entries(finalAnswers)) {
            const qId = Number(qIdRaw);
            if (!qId || !validQ.get(qId)) continue;
            const opt =
              ansObj && ansObj.selectedOption
                ? String(ansObj.selectedOption).toUpperCase()
                : null;
            if (opt !== null && !['A', 'B', 'C', 'D'].includes(opt)) continue;
            const flag = ansObj && ansObj.flagged ? 1 : 0;
            upsert.run(attemptId, qId, opt, flag, now);
          }
          db.exec('COMMIT');
        } catch (err) {
          db.exec('ROLLBACK');
          throw err;
        }
      }

      const wasInProgress = attempt.status === 'in_progress';
      const finalized = finalizeAttempt(db, attempt, timedOut);

      if (wasInProgress) {
        await syncExcelFile(db);
      }

      const answeredRow = db
        .prepare('SELECT COUNT(*) AS cnt FROM attempt_answers WHERE attempt_id = ? AND selected_option IS NOT NULL')
        .get(attemptId);

      return res.json({
        ok: true,
        status: finalized.status,
        submittedAt: finalized.submitted_at,
        timeTakenSeconds: finalized.time_taken_seconds,
        answeredCount: finalized.answeredCount ?? (answeredRow ? answeredRow.cnt : 0),
        totalQuestions: finalized.total_questions,
        message: 'Your Assessment 1 responses have been submitted and recorded in the Admin Dashboard.'
      });
    } catch (err) {
      console.error('Submit error:', err);
      return res.status(500).json({ error: 'Unable to submit assessment.' });
    }
  });

  // ================= ADMIN AUTH & DASHBOARD APIs =================
  app.post('/api/admin/login', (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!verifyAdminCredentials(email, password)) {
      return res.status(401).json({
        error: `Invalid credentials. Only ${getAdminEmail()} is authorized for Admin access.`
      });
    }

    setAdminSessionCookie(res, email);
    return res.json({ ok: true, email });
  });

  app.post('/api/admin/logout', (req, res) => {
    clearAdminSessionCookie(res);
    return res.json({ ok: true });
  });

  app.get('/api/admin/me', (req, res) => {
    const admin = getAuthenticatedAdmin(req);
    if (!admin) {
      return res.json({ authenticated: false, expectedEmail: getAdminEmail() });
    }
    return res.json({ authenticated: true, email: admin.email });
  });

  app.get('/api/admin/dashboard', requireAdmin, (req, res) => {
    const feeAmount = Number(process.env.REGISTRATION_FEE_AMOUNT || 299);
    const totalEnrollments = db.prepare('SELECT COUNT(*) AS cnt FROM enrollments').get().cnt;
    const verifiedPayments = db
      .prepare("SELECT COUNT(*) AS cnt FROM enrollments WHERE payment_status = 'Verified'")
      .get().cnt;
    const pendingPayments = db
      .prepare("SELECT COUNT(*) AS cnt FROM enrollments WHERE payment_status = 'Pending'")
      .get().cnt;
    const completedAttempts = db
      .prepare("SELECT COUNT(*) AS cnt FROM attempts WHERE status IN ('completed','timed_out')")
      .get().cnt;
    const inProgressAttempts = db
      .prepare("SELECT COUNT(*) AS cnt FROM attempts WHERE status = 'in_progress'")
      .get().cnt;

    const avgRow = db
      .prepare(`
        SELECT
          ROUND(AVG(round1_score), 2) AS avg_r1,
          ROUND(AVG(round2_score), 2) AS avg_r2,
          ROUND(AVG(round3_score), 2) AS avg_r3,
          ROUND(AVG(round4_score), 2) AS avg_r4,
          ROUND(AVG(total_score), 2) AS avg_total,
          MAX(total_score) AS max_total
        FROM attempts
        WHERE status IN ('completed','timed_out')
      `)
      .get();

    const emailCount = db.prepare('SELECT COUNT(*) AS cnt FROM email_logs').get().cnt;

    return res.json({
      ok: true,
      adminEmail: getAdminEmail(),
      registrationFee: process.env.REGISTRATION_FEE || `₹${feeAmount}`,
      registrationFeeAmount: feeAmount,
      verifiedFeeTotal: verifiedPayments * feeAmount,
      smtpConfigured: isSmtpConfigured(),
      excelPath: getSyncedExcelPath(),
      stats: {
        totalEnrollments,
        verifiedPayments,
        pendingPayments,
        completedAttempts,
        inProgressAttempts,
        notStarted: Math.max(0, totalEnrollments - completedAttempts - inProgressAttempts),
        emailCount,
        avgRound1: avgRow?.avg_r1 ?? 0,
        avgRound2: avgRow?.avg_r2 ?? 0,
        avgRound3: avgRow?.avg_r3 ?? 0,
        avgRound4: avgRow?.avg_r4 ?? 0,
        avgTotal: avgRow?.avg_total ?? 0,
        highestTotal: avgRow?.max_total ?? 0
      }
    });
  });

  app.get('/api/admin/enrollments', requireAdmin, (req, res) => {
    const rows = db
      .prepare(`
        SELECT
          e.*,
          a.id AS attempt_id,
          a.status AS attempt_status,
          a.started_at,
          a.submitted_at,
          a.total_score,
          a.total_questions,
          a.percentage
        FROM enrollments e
        LEFT JOIN attempts a ON a.enrollment_id = e.id
        ORDER BY e.id DESC
      `)
      .all();
    return res.json({ ok: true, enrollments: rows });
  });

  app.patch('/api/admin/enrollments/:id/payment-status', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    const status = String(req.body.payment_status || '').trim();
    if (!['Pending', 'Verified', 'Rejected'].includes(status)) {
      return res.status(400).json({ error: 'Invalid payment status.' });
    }
    const existing = db.prepare('SELECT id FROM enrollments WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Enrollment not found.' });
    }
    db.prepare('UPDATE enrollments SET payment_status = ? WHERE id = ?').run(status, id);
    await syncExcelFile(db);
    return res.json({ ok: true, id, payment_status: status });
  });

  app.post('/api/admin/enrollments/:id/resend-email', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    const enrollment = db.prepare('SELECT * FROM enrollments WHERE id = ?').get(id);
    if (!enrollment) {
      return res.status(404).json({ error: 'Enrollment not found.' });
    }
    const outcome = await sendAssessmentEmail({
      db,
      enrollment,
      baseUrl: getBaseUrl(req)
    });
    return res.json({ ok: true, emailOutcome: outcome });
  });

  app.get('/api/admin/results', requireAdmin, (req, res) => {
    const rows = db
      .prepare(`
        SELECT
          e.id AS enrollment_id,
          e.full_name,
          e.email,
          e.mobile,
          e.opportunity_type,
          e.experience_level,
          e.domain,
          e.candidate_type,
          e.organization,
          e.payment_status,
          a.id AS attempt_id,
          COALESCE(a.status, 'not_started') AS status,
          a.started_at,
          a.submitted_at,
          a.time_taken_seconds,
          a.round1_score,
          a.round2_score,
          a.round3_score,
          a.round4_score,
          a.total_score,
          a.total_questions,
          a.percentage
        FROM enrollments e
        LEFT JOIN attempts a ON a.enrollment_id = e.id
        ORDER BY
          CASE WHEN a.total_score IS NULL THEN 1 ELSE 0 END ASC,
          a.total_score DESC,
          e.id DESC
      `)
      .all();
    return res.json({ ok: true, results: rows });
  });

  app.get('/api/admin/results/:attemptId', requireAdmin, (req, res) => {
    const attemptId = Number(req.params.attemptId);
    const attempt = db
      .prepare(`
        SELECT a.*, e.full_name, e.opportunity_type, e.domain, e.candidate_type, e.organization, e.mobile
        FROM attempts a
        JOIN enrollments e ON e.id = a.enrollment_id
        WHERE a.id = ?
      `)
      .get(attemptId);

    if (!attempt) {
      return res.status(404).json({ error: 'Attempt not found.' });
    }

    const breakdown = db
      .prepare(`
        SELECT
          q.id AS question_id,
          q.round_number,
          q.round_label,
          q.question_order,
          q.question_text,
          q.option_a,
          q.option_b,
          q.option_c,
          q.option_d,
          q.correct_option,
          aa.selected_option,
          aa.flagged
        FROM questions q
        LEFT JOIN attempt_answers aa
          ON aa.question_id = q.id AND aa.attempt_id = ?
        ORDER BY q.round_number ASC, q.question_order ASC
      `)
      .all(attemptId);

    return res.json({ ok: true, attempt, breakdown });
  });

  app.delete('/api/admin/results/:attemptId', requireAdmin, async (req, res) => {
    const attemptId = Number(req.params.attemptId);
    const existing = db.prepare('SELECT id FROM attempts WHERE id = ?').get(attemptId);
    if (!existing) {
      return res.status(404).json({ error: 'Attempt not found.' });
    }
    db.prepare('DELETE FROM attempts WHERE id = ?').run(attemptId);
    await syncExcelFile(db);
    return res.json({ ok: true, message: 'Candidate attempt reset successfully.' });
  });

  app.get('/api/admin/questions', requireAdmin, (req, res) => {
    const round = req.query.round ? Number(req.query.round) : null;
    const rows = round
      ? db
          .prepare('SELECT * FROM questions WHERE round_number = ? ORDER BY question_order ASC')
          .all(round)
      : db
          .prepare('SELECT * FROM questions ORDER BY round_number ASC, question_order ASC')
          .all();
    return res.json({ ok: true, questions: rows });
  });

  app.put('/api/admin/questions/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM questions WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Question not found.' });
    }

    const questionText = String(req.body.question_text || '').trim();
    const optionA = String(req.body.option_a || '').trim();
    const optionB = String(req.body.option_b || '').trim();
    const optionC = String(req.body.option_c || '').trim();
    const optionD = String(req.body.option_d || '').trim();
    const correctOption = String(req.body.correct_option || '').trim().toUpperCase();

    if (!questionText || !optionA || !optionB || !optionC || !optionD) {
      return res.status(400).json({ error: 'Question text and all four options are required.' });
    }
    if (!['A', 'B', 'C', 'D'].includes(correctOption)) {
      return res.status(400).json({ error: 'Correct option must be A, B, C, or D.' });
    }

    const now = new Date().toISOString();
    db.prepare(`
      UPDATE questions
      SET question_text = ?, option_a = ?, option_b = ?, option_c = ?, option_d = ?, correct_option = ?, updated_at = ?
      WHERE id = ?
    `).run(questionText, optionA, optionB, optionC, optionD, correctOption, now, id);

    const updated = db.prepare('SELECT * FROM questions WHERE id = ?').get(id);
    return res.json({ ok: true, question: updated });
  });

  app.get('/api/admin/emails', requireAdmin, (req, res) => {
    const emails = db
      .prepare('SELECT * FROM email_logs ORDER BY id DESC LIMIT 200')
      .all();
    return res.json({ ok: true, smtpConfigured: isSmtpConfigured(), emails });
  });

  // Protected uploaded file streaming (strictly admin-only)
  app.get('/api/admin/files/:type/:filename', requireAdmin, (req, res) => {
    const type = req.params.type;
    if (type !== 'resumes' && type !== 'payment-proofs') {
      return res.status(400).json({ error: 'Invalid file category.' });
    }
    const safeName = path.basename(req.params.filename || '');
    if (!safeName || safeName !== req.params.filename) {
      return res.status(400).json({ error: 'Invalid filename.' });
    }
    const baseDir = path.resolve(uploadsRoot, type);
    const targetPath = path.resolve(baseDir, safeName);
    if (!targetPath.startsWith(baseDir + path.sep)) {
      return res.status(403).json({ error: 'Forbidden.' });
    }
    if (!fs.existsSync(targetPath)) {
      return res.status(404).json({ error: 'File not found.' });
    }
    return res.sendFile(targetPath);
  });

  app.get('/api/admin/export-excel', requireAdmin, async (req, res) => {
    try {
      const buffer = await generateExcelBuffer(db);
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="Aadhyra-Assessment-1-Records.xlsx"`
      );
      return res.send(Buffer.from(buffer));
    } catch (err) {
      console.error('Excel export error:', err);
      return res.status(500).json({ error: 'Failed to generate Excel file.' });
    }
  });

  return { app, db, seeded };
}

if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  const { app, db, seeded } = createApp();
  syncExcelFile(db)
    .then(() => {
      app.listen(port, () => {
        console.log(`Aadhyra Innovations Assessment 1 running on http://localhost:${port}`);
        console.log(`- Enrollment Form : http://localhost:${port}/`);
        console.log(`- Assessment Portal: http://localhost:${port}/assessment`);
        console.log(`- Admin Dashboard : http://localhost:${port}/admin (${getAdminEmail()})`);
        console.log(`- Questions Seeded: ${seeded > 0 ? seeded : 'already initialized (80)'}`);
        console.log(`- Synced Excel    : ${getSyncedExcelPath()} (${EXCEL_FILENAME})`);
      });
    })
    .catch((err) => {
      console.error('Startup error:', err);
      process.exit(1);
    });
}

module.exports = { createApp };
