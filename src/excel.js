const path = require('path');
const fs = require('fs');
const ExcelJS = require('exceljs');

const EXCEL_FILENAME = 'aadhyra-assessment-1-records.xlsx';

function formatDuration(seconds) {
  const sec = Math.max(0, Number(seconds) || 0);
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function styleHeaderRow(row) {
  row.height = 24;
  row.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1E3A8A' }
    };
    cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } }
    };
  });
}

/**
 * Build an ExcelJS workbook containing Enrollments, Assessment Results, and Summary.
 * @param {import('node:sqlite').DatabaseSync} db
 */
async function buildWorkbook(db) {
  const adminEmail = (process.env.ADMIN_EMAIL || 'aadhyrainnovations@gmail.com').trim();
  const feeAmount = Number(process.env.REGISTRATION_FEE_AMOUNT || 299);
  const feeDisplay = process.env.REGISTRATION_FEE || `₹${feeAmount}`;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = adminEmail;
  workbook.lastModifiedBy = adminEmail;
  workbook.created = new Date();
  workbook.modified = new Date();

  const rows = await db.queryAll(`
      SELECT
        e.*,
        a.id AS attempt_id,
        a.status AS attempt_status,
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
      ORDER BY e.id DESC
    `);

  // Sheet 1: Enrollments (24 columns reflecting every form detail)
  const enrollSheet = workbook.addWorksheet('Enrollments', {
    views: [{ state: 'frozen', ySplit: 1 }]
  });
  enrollSheet.columns = [
    { header: 'ID', key: 'id', width: 8 },
    { header: 'Enrolled At', key: 'created_at', width: 22 },
    { header: 'Full Name', key: 'full_name', width: 24 },
    { header: 'Job / Internship', key: 'opportunity_type', width: 16 },
    { header: 'Fresher / Experienced', key: 'experience_level', width: 20 },
    { header: 'Domain', key: 'domain', width: 24 },
    { header: 'College / Working', key: 'candidate_type', width: 18 },
    { header: 'College / Company Name', key: 'organization', width: 28 },
    { header: 'Dept / Role', key: 'department_or_role', width: 22 },
    { header: 'Education Level', key: 'education_level', width: 16 },
    { header: 'Education / Specialisation Details', key: 'education_details', width: 30 },
    { header: 'Skills', key: 'skills', width: 32 },
    { header: 'Preferred Joining', key: 'preferred_joining', width: 18 },
    { header: 'Reference Name', key: 'reference_name', width: 20 },
    { header: 'Mobile', key: 'mobile', width: 16 },
    { header: 'Email ID', key: 'email', width: 30 },
    { header: 'Registration Fee', key: 'fee', width: 16 },
    { header: 'Payment Scanner Used', key: 'payment_scanner', width: 32 },
    { header: 'UPI Ref / UTR', key: 'transaction_id', width: 20 },
    { header: 'Terms Accepted (Non-Refundable)', key: 'terms_accepted', width: 24 },
    { header: 'Payment Status', key: 'payment_status', width: 16 },
    { header: 'Payment Proof File', key: 'payment_proof', width: 26 },
    { header: 'Resume File', key: 'resume', width: 26 },
    { header: 'Assessment Status', key: 'assessment_status', width: 18 }
  ];
  styleHeaderRow(enrollSheet.getRow(1));
  enrollSheet.autoFilter = 'A1:X1';

  for (const r of rows) {
    enrollSheet.addRow({
      id: r.id,
      created_at: r.created_at,
      full_name: r.full_name,
      opportunity_type: r.opportunity_type || 'Job',
      experience_level: r.experience_level || 'Fresher',
      domain: r.domain || '-',
      candidate_type: r.candidate_type,
      organization: r.organization,
      department_or_role: r.department_or_role || '-',
      education_level: r.education_level || 'UG',
      education_details: r.education_details || '-',
      skills: r.skills || '-',
      preferred_joining: r.preferred_joining || 'Immediate',
      reference_name: r.reference_name || '-',
      mobile: r.mobile,
      email: r.email,
      fee: `₹${r.fee_amount || feeAmount}`,
      payment_scanner: r.payment_scanner || 'Scanner 1 (rgmprasanth-2@okicici)',
      transaction_id: r.transaction_id || '-',
      terms_accepted: r.terms_accepted ? 'Yes' : 'No',
      payment_status: r.payment_status,
      payment_proof: r.payment_proof_original || r.payment_proof_filename,
      resume: r.resume_original || r.resume_filename,
      assessment_status: r.attempt_status || 'not_started'
    });
  }

  // Sheet 2: Assessment Results (18 columns)
  const resultsSheet = workbook.addWorksheet('Assessment Results', {
    views: [{ state: 'frozen', ySplit: 1 }]
  });
  resultsSheet.columns = [
    { header: 'Candidate Name', key: 'full_name', width: 24 },
    { header: 'Email ID', key: 'email', width: 30 },
    { header: 'Mobile', key: 'mobile', width: 16 },
    { header: 'Job / Internship', key: 'opportunity_type', width: 16 },
    { header: 'Fresher / Experienced', key: 'experience_level', width: 20 },
    { header: 'Domain', key: 'domain', width: 24 },
    { header: 'College / Working', key: 'candidate_type', width: 18 },
    { header: 'Organization', key: 'organization', width: 28 },
    { header: 'Status', key: 'status', width: 15 },
    { header: 'Started At', key: 'started_at', width: 22 },
    { header: 'Submitted At', key: 'submitted_at', width: 22 },
    { header: 'Time Taken (mm:ss)', key: 'time_taken', width: 18 },
    { header: 'Round 1 Numerical (/20)', key: 'r1', width: 22 },
    { header: 'Round 2 Verbal (/20)', key: 'r2', width: 20 },
    { header: 'Round 3 Logical (/20)', key: 'r3', width: 20 },
    { header: 'Round 4 Reasoning (/20)', key: 'r4', width: 22 },
    { header: 'Total Score (/80)', key: 'total', width: 18 },
    { header: 'Percentage (%)', key: 'pct', width: 16 }
  ];
  styleHeaderRow(resultsSheet.getRow(1));
  resultsSheet.autoFilter = 'A1:R1';

  for (const r of rows) {
    const isFinished = r.attempt_status === 'completed' || r.attempt_status === 'timed_out';
    resultsSheet.addRow({
      full_name: r.full_name,
      email: r.email,
      mobile: r.mobile,
      opportunity_type: r.opportunity_type || 'Job',
      experience_level: r.experience_level || 'Fresher',
      domain: r.domain || '-',
      candidate_type: r.candidate_type,
      organization: r.organization,
      status: r.attempt_status || 'not_started',
      started_at: r.started_at || '-',
      submitted_at: r.submitted_at || '-',
      time_taken: r.attempt_id ? formatDuration(r.time_taken_seconds) : '-',
      r1: isFinished ? r.round1_score : '-',
      r2: isFinished ? r.round2_score : '-',
      r3: isFinished ? r.round3_score : '-',
      r4: isFinished ? r.round4_score : '-',
      total: isFinished ? r.total_score : '-',
      pct: isFinished ? Number(r.percentage || 0).toFixed(2) : '-'
    });
  }

  // Sheet 3: Summary
  const summarySheet = workbook.addWorksheet('Summary');
  summarySheet.columns = [
    { header: 'Metric', key: 'metric', width: 38 },
    { header: 'Value', key: 'value', width: 36 }
  ];
  styleHeaderRow(summarySheet.getRow(1));

  const verifiedCount = rows.filter((r) => r.payment_status === 'Verified').length;
  const completedRows = rows.filter(
    (r) => r.attempt_status === 'completed' || r.attempt_status === 'timed_out'
  );
  const inProgressCount = rows.filter((r) => r.attempt_status === 'in_progress').length;
  const notStartedCount = rows.filter((r) => !r.attempt_status).length;

  const avg = (arr, field) =>
    arr.length ? (arr.reduce((sum, x) => sum + Number(x[field] || 0), 0) / arr.length).toFixed(2) : '0.00';

  const highestScore = completedRows.length
    ? Math.max(...completedRows.map((r) => Number(r.total_score || 0)))
    : 0;

  const summaryData = [
    ['Organization', 'Aadhyra Innovations'],
    ['Admin / Excel Account', adminEmail],
    ['Test Timing', '30 Minutes (80 MCQs)'],
    ['Registration Fee', feeDisplay],
    ['Generated At', new Date().toISOString()],
    ['Total Enrollments', rows.length],
    ['Verified Payments', verifiedCount],
    ['Total Fee Collected (Verified)', `₹${verifiedCount * feeAmount}`],
    ['Tests Completed (incl. Timed Out)', completedRows.length],
    ['Tests In Progress', inProgressCount],
    ['Tests Not Started', notStartedCount],
    ['Average Total Score (/80)', avg(completedRows, 'total_score')],
    ['Highest Total Score (/80)', completedRows.length ? highestScore : '-'],
    ['Round 1 Average — Numerical (/20)', avg(completedRows, 'round1_score')],
    ['Round 2 Average — Verbal (/20)', avg(completedRows, 'round2_score')],
    ['Round 3 Average — Logical (/20)', avg(completedRows, 'round3_score')],
    ['Round 4 Average — Reasoning (/20)', avg(completedRows, 'round4_score')]
  ];

  for (const [metric, value] of summaryData) {
    summarySheet.addRow({ metric, value });
  }

  return workbook;
}

async function generateExcelBuffer(db) {
  const workbook = await buildWorkbook(db);
  return workbook.xlsx.writeBuffer();
}

function getSyncedExcelPath() {
  return process.env.EXCEL_PATH || path.join(__dirname, '..', 'data', EXCEL_FILENAME);
}

async function syncExcelFile(db) {
  if (db.kind === 'postgres') {
    return null;
  }
  const targetPath = getSyncedExcelPath();
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  const workbook = await buildWorkbook(db);
  await workbook.xlsx.writeFile(targetPath);
  return targetPath;
}

module.exports = {
  generateExcelBuffer,
  syncExcelFile,
  getSyncedExcelPath,
  EXCEL_FILENAME
};
