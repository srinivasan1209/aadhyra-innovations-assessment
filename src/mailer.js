const nodemailer = require('nodemailer');

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isSmtpConfigured() {
  return Boolean(process.env.SMTP_PASS && process.env.SMTP_PASS.trim().length > 0);
}

/**
 * Send (or locally log if SMTP_PASS is unset) the Assessment 1 invitation email.
 * @param {{ db: import('node:sqlite').DatabaseSync, enrollment: object, baseUrl: string }} opts
 */
async function sendAssessmentEmail({ db, enrollment, baseUrl }) {
  const senderEmail = (process.env.SMTP_USER || 'aadhyrainnovations@gmail.com').trim();
  const feeDisplay = process.env.REGISTRATION_FEE || '₹299';
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const portalUrl = `${cleanBase}/assessment`;
  const directUrl = `${cleanBase}/assessment?email=${encodeURIComponent(enrollment.email)}`;
  const subject = 'Aadhyra Innovations — Assessment 1 Enrollment Confirmed & Test Link';
  const opportunity = enrollment.opportunity_type || 'Job';
  const domain = enrollment.domain || 'General';

  const htmlBody = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:24px;background:#f4f6fb;font-family:Segoe UI,Arial,sans-serif;color:#1e293b;">
  <div style="max-width:620px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
    <div style="background:#1e3a8a;color:#ffffff;padding:24px 28px;">
      <p style="margin:0;font-size:12px;letter-spacing:1.2px;text-transform:uppercase;opacity:0.85;">Aadhyra Innovations</p>
      <h1 style="margin:6px 0 0;font-size:22px;">Assessment 1 — Test Invitation</h1>
    </div>
    <div style="padding:28px;">
      <p style="margin:0 0 14px;font-size:15px;">Dear <strong>${escapeHtml(enrollment.full_name)}</strong>,</p>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">
        Thank you for enrolling in <strong>Assessment 1</strong> for <strong>${escapeHtml(opportunity)} — ${escapeHtml(domain)}</strong>
        (Assessment &amp; Registration Fee: <strong>${escapeHtml(feeDisplay)}</strong>, non-refundable).
        Your enrollment and uploaded documents have been received.
      </p>

      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:16px 18px;margin:18px 0;">
        <p style="margin:0 0 8px;font-weight:700;font-size:14px;color:#0f172a;">Assessment 1 Structure (80 MCQs · 30 Minutes)</p>
        <ul style="margin:0;padding-left:18px;font-size:14px;line-height:1.7;color:#334155;">
          <li><strong>Round 1 — Numerical:</strong> 20 Questions</li>
          <li><strong>Round 2 — Verbal:</strong> 20 Questions</li>
          <li><strong>Round 3 — Logical:</strong> 20 Questions</li>
          <li><strong>Round 4 — Reasoning:</strong> 20 Questions</li>
        </ul>
      </div>

      <p style="margin:0 0 14px;font-size:14px;line-height:1.6;">
        To start your test, open the separate Assessment 1 Portal below and enter your registered email ID:
        <strong style="color:#1e3a8a;">${escapeHtml(enrollment.email)}</strong>
      </p>

      <div style="text-align:center;margin:24px 0;">
        <a href="${escapeHtml(directUrl)}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 26px;border-radius:8px;font-size:15px;">
          Open Assessment 1 Portal
        </a>
      </div>

      <p style="margin:0 0 8px;font-size:13px;color:#475569;">
        Portal URL: <a href="${escapeHtml(portalUrl)}" style="color:#2563eb;">${escapeHtml(portalUrl)}</a>
      </p>
      <p style="margin:0;font-size:13px;color:#475569;">
        Direct link with your email: <a href="${escapeHtml(directUrl)}" style="color:#2563eb;word-break:break-all;">${escapeHtml(directUrl)}</a>
      </p>

      <hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0 16px;" />
      <p style="margin:0;font-size:12px;color:#64748b;line-height:1.5;">
        Important: Once you start the test, the 30-minute timer begins immediately and the exam allows only one attempt.<br/>
        Sent by Aadhyra Innovations (<a href="mailto:${escapeHtml(senderEmail)}" style="color:#475569;">${escapeHtml(senderEmail)}</a>)
      </p>
    </div>
  </div>
</body>
</html>`.trim();

  const textBody = [
    `Dear ${enrollment.full_name},`,
    '',
    `Thank you for enrolling in Aadhyra Innovations — Assessment 1 for ${opportunity} (${domain}), Assessment & Registration Fee: ${feeDisplay}.`,
    '',
    'Assessment Format: 30 Minutes | 80 MCQs across 4 rounds:',
    '- Round 1 - Numerical: 20 questions',
    '- Round 2 - Verbal: 20 questions',
    '- Round 3 - Logical: 20 questions',
    '- Round 4 - Reasoning: 20 questions',
    '',
    `Enter your registered email ID (${enrollment.email}) at the Assessment 1 Portal:`,
    directUrl,
    '',
    'Regards,',
    `Aadhyra Innovations (${senderEmail})`
  ].join('\n');

  let status = 'local_preview';
  let errorMessage = '';

  if (isSmtpConfigured()) {
    try {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST || 'smtp.gmail.com',
        port: Number(process.env.SMTP_PORT || 465),
        secure: String(process.env.SMTP_SECURE || 'true') === 'true',
        connectionTimeout: 8000,
        greetingTimeout: 8000,
        socketTimeout: 10000,
        auth: {
          user: senderEmail,
          pass: process.env.SMTP_PASS.trim()
        }
      });

      await transporter.sendMail({
        from: `"Aadhyra Innovations" <${senderEmail}>`,
        to: enrollment.email,
        subject,
        text: textBody,
        html: htmlBody
      });
      status = 'sent';
    } catch (err) {
      status = 'failed';
      errorMessage = err && err.message ? err.message : 'SMTP delivery failed';
    }
  }

  const now = new Date().toISOString();
  const logId = await db.insertReturningId(
    `
      INSERT INTO email_logs (
        enrollment_id, recipient_email, recipient_name, subject,
        html_body, test_url, status, error_message, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      enrollment.id ?? null,
      enrollment.email,
      enrollment.full_name,
      subject,
      htmlBody,
      directUrl,
      status,
      errorMessage,
      now
    ]
  );

  return {
    logId,
    status,
    errorMessage,
    testUrl: directUrl,
    portalUrl,
    senderEmail
  };
}

module.exports = { sendAssessmentEmail, isSmtpConfigured };
