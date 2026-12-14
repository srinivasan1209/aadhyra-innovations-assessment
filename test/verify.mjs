import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ExcelJS = require('exceljs');
const { SEED_QUESTIONS } = require('../src/seed-questions.js');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');

const testDbPath = path.join(projectRoot, 'data', 'test-verify.db');
const testUploadsDir = path.join(projectRoot, 'data', 'test-uploads');
const testExcelPath = path.join(projectRoot, 'data', 'test-verify-records.xlsx');

function cleanupTestArtifacts() {
  for (const suffix of ['', '-wal', '-shm']) {
    const p = `${testDbPath}${suffix}`;
    if (fs.existsSync(p)) fs.rmSync(p, { force: true });
  }
  if (fs.existsSync(testUploadsDir)) {
    fs.rmSync(testUploadsDir, { recursive: true, force: true });
  }
  if (fs.existsSync(testExcelPath)) {
    fs.rmSync(testExcelPath, { force: true });
  }
}

cleanupTestArtifacts();
process.env.DB_PATH = testDbPath;
process.env.UPLOADS_DIR = testUploadsDir;
process.env.EXCEL_PATH = testExcelPath;
process.env.PORT = '3456';
process.env.BASE_URL = 'http://127.0.0.1:3456';
process.env.ADMIN_EMAIL = 'aadhyrainnovations@gmail.com';
process.env.ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Aadhyra@2026';
process.env.SMTP_PASS = '';

const { createApp } = require('../src/server.js');
const { convertPlaceholders } = require('../src/db.js');
const { app, db, seeded } = await createApp({ dbPath: testDbPath });

let server;

try {
  assert.equal(seeded, 40, 'Expected 40 questions seeded on fresh DB');

  await new Promise((resolve) => {
    server = app.listen(3456, '127.0.0.1', resolve);
  });

  const base = 'http://127.0.0.1:3456';

  // 0. Health endpoint & PostgreSQL placeholder conversion
  const healthRes = await fetch(`${base}/api/health`);
  assert.equal(healthRes.status, 200);
  const health = await healthRes.json();
  assert.equal(health.ok, true);
  assert.equal(health.db, 'sqlite');
  assert.equal(
    convertPlaceholders("SELECT * FROM t WHERE a = ? AND b = '?' AND c = ?"),
    "SELECT * FROM t WHERE a = $1 AND b = '?' AND c = $2"
  );

  // 1. Public pages, logo, & cleaned scanner images
  for (const route of [
    '/',
    '/assessment',
    '/admin',
    '/assets/aadhyra-logo.jpg',
    '/assets/payment-scanner-1.jpg',
    '/assets/payment-scanner-2.jpg'
  ]) {
    const res = await fetch(`${base}${route}`);
    assert.equal(res.status, 200, `Expected 200 for ${route}`);
  }
  const oldScannerRes = await fetch(`${base}/assets/payment-scanner.jpg`);
  assert.equal(oldScannerRes.status, 404, 'Old uncropped scanner image must be removed');

  // Check enrollment page branding, Terms wording, and no "Prasanth R"
  const indexHtml = await (await fetch(`${base}/`)).text();
  assert.equal(indexHtml.includes('Prasanth R'), false, 'Form HTML must not mention Prasanth R');
  assert.equal(indexHtml.includes('/assets/aadhyra-logo.jpg'), true, 'Form HTML must embed Aadhyra logo');
  assert.equal(
    indexHtml.toLowerCase().includes('assessment and registration fee'),
    true,
    'Terms must mention ₹299 assessment and registration fee'
  );

  // Check Admin login HTML never exposes default password
  const adminHtml = await (await fetch(`${base}/admin`)).text();
  assert.equal(adminHtml.includes('Aadhyra@2026'), false, 'Admin HTML must not expose password');

  // 2. Public config checks (25 mins, 40 MCQs, ₹299, 12 domains, 2 scanners)
  const cfgRes = await fetch(`${base}/api/config`);
  assert.equal(cfgRes.status, 200);
  const cfg = await cfgRes.json();
  assert.equal(cfg.registrationFee, '₹299');
  assert.equal(cfg.registrationFeeAmount, 299);
  assert.equal(cfg.adminEmail, 'aadhyrainnovations@gmail.com');
  assert.equal(cfg.durationMinutes, 25);
  assert.equal(cfg.totalQuestions, 40);
  assert.equal(cfg.domains.length, 12);
  assert.equal(cfg.scanners.length, 2);
  assert.equal(JSON.stringify(cfg).includes('Prasanth R'), false);

  // 3. Enrollment multipart upload + terms check
  const pngBytes = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64'
  );
  const pdfBytes = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n', 'utf8');

  const buildEnrollForm = (email, acceptTerms = true) => {
    const fd = new FormData();
    fd.append('full_name', 'Karthik Raja');
    fd.append('opportunity_type', 'Internship');
    fd.append('experience_level', 'Fresher');
    fd.append('domain', 'AI/ML');
    fd.append('candidate_type', 'College');
    fd.append('organization', 'Anna University');
    fd.append('department_or_role', 'CSE Final Year');
    fd.append('education_level', 'UG');
    fd.append('education_details', 'B.Tech AI & DS');
    fd.append('skills', 'Python, SQL, Machine Learning');
    fd.append('preferred_joining', '15 Days');
    fd.append('reference_name', 'Suresh');
    fd.append('mobile', '9876543210');
    fd.append('email', email);
    fd.append('payment_scanner', 'Scanner 2 (rgmprasanth-5@okicici)');
    fd.append('transaction_id', 'UTR4123456789');
    if (acceptTerms) fd.append('terms_accepted', 'true');
    fd.append('payment_proof', new Blob([pngBytes], { type: 'image/png' }), 'upi-proof.png');
    fd.append('resume', new Blob([pdfBytes], { type: 'application/pdf' }), 'karthik-resume.pdf');
    return fd;
  };

  // Without terms_accepted must fail with 400
  const noTermsRes = await fetch(`${base}/api/enroll`, {
    method: 'POST',
    body: buildEnrollForm('noterms@example.com', false)
  });
  assert.equal(noTermsRes.status, 400, 'Missing terms acceptance must fail with 400');

  // Invalid resume extension must return clean JSON 400 without socket reset
  const badResumeFd = buildEnrollForm('badresume@example.com', true);
  badResumeFd.set('resume', new Blob(['hello'], { type: 'text/plain' }), 'notes.txt');
  const badResumeRes = await fetch(`${base}/api/enroll`, {
    method: 'POST',
    body: badResumeFd
  });
  assert.equal(badResumeRes.status, 400);
  const badResumeJson = await badResumeRes.json();
  assert.ok(badResumeJson.error.includes('Resume must be PDF'));

  const enrollRes = await fetch(`${base}/api/enroll`, {
    method: 'POST',
    body: buildEnrollForm('karthik@example.com', true)
  });
  assert.equal(enrollRes.status, 201, 'Enrollment should return 201');
  const enrollData = await enrollRes.json();
  assert.equal(enrollData.ok, true);
  assert.equal(enrollData.enrollment.fee_amount, 299);
  assert.equal(enrollData.enrollment.opportunity_type, 'Internship');
  assert.equal(enrollData.enrollment.domain, 'AI/ML');
  assert.equal(enrollData.emailStatus, 'local_preview');

  // Duplicate email rejected
  const dupRes = await fetch(`${base}/api/enroll`, {
    method: 'POST',
    body: buildEnrollForm('karthik@example.com', true)
  });
  assert.equal(dupRes.status, 409, 'Duplicate email should return 409');

  // 4. Assessment verification gate
  const badVerify = await fetch(`${base}/api/assessment/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'unknown@example.com' })
  });
  assert.equal(badVerify.status, 404);

  const okVerify = await fetch(`${base}/api/assessment/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'karthik@example.com' })
  });
  assert.equal(okVerify.status, 200);
  const okVerifyData = await okVerify.json();
  assert.equal(okVerifyData.status, 'not_started');

  // 5. Start assessment & verify 40 questions (10 per round), 25-min timer, and zero leaked answers
  const startRes = await fetch(`${base}/api/assessment/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'karthik@example.com' })
  });
  assert.equal(startRes.status, 200);
  const startData = await startRes.json();
  assert.equal(startData.questions.length, 40);
  assert.ok(
    startData.remainingSeconds > 1400 && startData.remainingSeconds <= 1500,
    `Expected 25-minute timer (1400..1500s), got ${startData.remainingSeconds}`
  );

  for (const r of [1, 2, 3, 4]) {
    const count = startData.questions.filter((q) => q.round_number === r).length;
    assert.equal(count, 10, `Round ${r} must have 10 questions`);
  }
  for (const q of startData.questions) {
    assert.equal('correct_option' in q, false, 'correct_option must never leak to candidate');
  }

  // Save a sample answer & verify resume
  const firstQ = startData.questions[0];
  const expectedFirstCorrect = SEED_QUESTIONS[0].correct;
  const saveRes = await fetch(`${base}/api/assessment/save-answer`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'karthik@example.com',
      attemptId: startData.attemptId,
      questionId: firstQ.id,
      selectedOption: expectedFirstCorrect,
      flagged: false
    })
  });
  assert.equal(saveRes.status, 200);

  const resumeRes = await fetch(`${base}/api/assessment/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'karthik@example.com' })
  });
  const resumeData = await resumeRes.json();
  assert.equal(resumeData.savedAnswers[firstQ.id]?.selectedOption, expectedFirstCorrect);

  // Submit known answers: Round 1 = 8 right, Round 2 = 6 right, Round 3 = 5 right, Round 4 = 4 right (Total 23/40)
  const targetRight = { 1: 8, 2: 6, 3: 5, 4: 4 };
  const roundSeen = { 1: 0, 2: 0, 3: 0, 4: 0 };
  const answersMap = {};

  for (const q of startData.questions) {
    const seedMatch = SEED_QUESTIONS.find(
      (s) => s.round === q.round_number && s.order === q.question_order
    );
    roundSeen[q.round_number] += 1;
    const shouldAnswerRight = roundSeen[q.round_number] <= targetRight[q.round_number];
    const wrongOption = ['A', 'B', 'C', 'D'].find((opt) => opt !== seedMatch.correct);
    answersMap[q.id] = {
      selectedOption: shouldAnswerRight ? seedMatch.correct : wrongOption,
      flagged: false
    };
  }

  const submitRes = await fetch(`${base}/api/assessment/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'karthik@example.com',
      attemptId: startData.attemptId,
      answers: answersMap,
      timedOut: false
    })
  });
  assert.equal(submitRes.status, 200);
  const submitData = await submitRes.json();
  assert.equal(submitData.status, 'completed');
  assert.equal(submitData.answeredCount, 40);

  // Second start must be blocked (409)
  const secondStartRes = await fetch(`${base}/api/assessment/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'karthik@example.com' })
  });
  assert.equal(secondStartRes.status, 409);

  // 6. Admin auth checks
  const goodLogin = await fetch(`${base}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'aadhyrainnovations@gmail.com',
      password: process.env.ADMIN_PASSWORD
    })
  });
  assert.equal(goodLogin.status, 200);
  const setCookie = goodLogin.headers.get('set-cookie');
  const cookieHeader = setCookie.split(';')[0];

  const enrollListRes = await fetch(`${base}/api/admin/enrollments`, {
    headers: { Cookie: cookieHeader }
  });
  const enrollListData = await enrollListRes.json();
  assert.equal(enrollListData.enrollments.length, 1);
  const proofFilename = enrollListData.enrollments[0].payment_proof_filename;

  const unauthFile = await fetch(`${base}/api/admin/files/payment-proofs/${encodeURIComponent(proofFilename)}`);
  assert.equal(unauthFile.status, 401);

  const authFile = await fetch(`${base}/api/admin/files/payment-proofs/${encodeURIComponent(proofFilename)}`, {
    headers: { Cookie: cookieHeader }
  });
  assert.equal(authFile.status, 200);
  assert.equal(authFile.headers.get('content-type'), 'image/png');
  const authBuf = Buffer.from(await authFile.arrayBuffer());
  assert.equal(authBuf.length, pngBytes.length);

  // Verify admin results & exact round scores + domain/opportunity
  const resultsRes = await fetch(`${base}/api/admin/results`, {
    headers: { Cookie: cookieHeader }
  });
  const resultsData = await resultsRes.json();
  const r = resultsData.results[0];
  assert.equal(r.opportunity_type, 'Internship');
  assert.equal(r.domain, 'AI/ML');
  assert.equal(r.round1_score, 8);
  assert.equal(r.round2_score, 6);
  assert.equal(r.round3_score, 5);
  assert.equal(r.round4_score, 4);
  assert.equal(r.total_score, 23);

  // 7. Excel export check — verify EVERY new field reflects in Excel
  const xlsxRes = await fetch(`${base}/api/admin/export-excel`, {
    headers: { Cookie: cookieHeader }
  });
  assert.equal(xlsxRes.status, 200);
  const xlsxBuf = Buffer.from(await xlsxRes.arrayBuffer());
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(xlsxBuf);

  assert.equal(wb.creator, 'aadhyrainnovations@gmail.com');
  const enrollSheet = wb.getWorksheet('Enrollments');
  assert.ok(enrollSheet, 'Missing Enrollments sheet');
  const row2Values = enrollSheet.getRow(2).values;

  for (const expectedVal of [
    'Karthik Raja',
    'Internship',
    'Fresher',
    'AI/ML',
    'College',
    'Anna University',
    'UG',
    'B.Tech AI & DS',
    'Python, SQL, Machine Learning',
    '15 Days',
    'Suresh',
    'karthik@example.com',
    '₹299',
    'Scanner 2 (rgmprasanth-5@okicici)',
    'Yes'
  ]) {
    assert.ok(
      row2Values.includes(expectedVal),
      `Expected Excel Enrollments row to contain "${expectedVal}"`
    );
  }

  const resultsSheet = wb.getWorksheet('Assessment Results');
  assert.ok(resultsSheet, 'Missing Assessment Results sheet');
  const resRow2 = resultsSheet.getRow(2);
  assert.ok(resRow2.values.includes('Internship'));
  assert.ok(resRow2.values.includes('AI/ML'));
  assert.equal(resRow2.getCell(13).value, 8);
  assert.equal(resRow2.getCell(14).value, 6);
  assert.equal(resRow2.getCell(15).value, 5);
  assert.equal(resRow2.getCell(16).value, 4);
  assert.equal(resRow2.getCell(17).value, 23);

  console.log('ALL VERIFICATION CHECKS PASSED!');
} finally {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await db.close();
  cleanupTestArtifacts();
}
