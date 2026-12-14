(function () {
  const loginView = document.getElementById('loginView');
  const dashboardView = document.getElementById('dashboardView');
  const loginForm = document.getElementById('loginForm');
  const loginError = document.getElementById('loginError');
  const adminEmailInput = document.getElementById('adminEmail');
  const adminPasswordInput = document.getElementById('adminPassword');
  const loginBtn = document.getElementById('loginBtn');
  const logoutBtn = document.getElementById('logoutBtn');
  const loggedAdminEmail = document.getElementById('loggedAdminEmail');
  const refreshAllBtn = document.getElementById('refreshAllBtn');

  const kpiGrid = document.getElementById('kpiGrid');
  const roundBars = document.getElementById('roundBars');
  const syncedExcelPath = document.getElementById('syncedExcelPath');
  const dbStorageBadge = document.getElementById('dbStorageBadge');
  const smtpBadge = document.getElementById('smtpBadge');

  const enrollSearch = document.getElementById('enrollSearch');
  const enrollFilter = document.getElementById('enrollFilter');
  const enrollmentsTbody = document.getElementById('enrollmentsTbody');

  const resultsSearch = document.getElementById('resultsSearch');
  const resultsTbody = document.getElementById('resultsTbody');

  const questionRoundFilter = document.getElementById('questionRoundFilter');
  const questionsTbody = document.getElementById('questionsTbody');

  const smtpInstructionBox = document.getElementById('smtpInstructionBox');
  const emailsTbody = document.getElementById('emailsTbody');

  const adminModal = document.getElementById('adminModal');
  const modalTitle = document.getElementById('modalTitle');
  const modalBody = document.getElementById('modalBody');
  const closeModalBtn = document.getElementById('closeModalBtn');

  let cache = {
    enrollments: [],
    results: [],
    questions: [],
    emails: []
  };

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatDuration(seconds) {
    const s = Math.max(0, Number(seconds) || 0);
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  function openModal(title, html) {
    modalTitle.textContent = title;
    modalBody.innerHTML = html;
    adminModal.classList.remove('hidden');
  }

  closeModalBtn.addEventListener('click', () => {
    adminModal.classList.add('hidden');
    modalBody.innerHTML = '';
  });

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const target = btn.dataset.tab;
      ['overview', 'enrollments', 'results', 'questions', 'emails'].forEach((name) => {
        document.getElementById(`tab-${name}`).classList.toggle('hidden', name !== target);
      });
    });
  });

  async function checkSession() {
    const res = await fetch('/api/admin/me');
    const data = await res.json();
    if (data.authenticated) {
      showDashboard(data.email);
    } else {
      loginView.classList.remove('hidden');
      dashboardView.classList.add('hidden');
      logoutBtn.classList.add('hidden');
    }
  }

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginError.classList.add('hidden');
    loginBtn.disabled = true;
    loginBtn.textContent = 'Signing in...';

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: adminEmailInput.value.trim(),
          password: adminPasswordInput.value
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Login failed.');
      showDashboard(data.email);
    } catch (err) {
      loginError.textContent = err.message;
      loginError.classList.remove('hidden');
    } finally {
      loginBtn.disabled = false;
      loginBtn.textContent = 'Sign In to Admin View';
    }
  });

  logoutBtn.addEventListener('click', async () => {
    await fetch('/api/admin/logout', { method: 'POST' });
    loginView.classList.remove('hidden');
    dashboardView.classList.add('hidden');
    logoutBtn.classList.add('hidden');
    adminPasswordInput.value = '';
  });

  async function showDashboard(email) {
    loggedAdminEmail.textContent = email;
    loginView.classList.add('hidden');
    dashboardView.classList.remove('hidden');
    logoutBtn.classList.remove('hidden');
    await loadAllData();
  }

  refreshAllBtn.addEventListener('click', loadAllData);

  async function loadAllData() {
    const [dashRes, enrollRes, resultsRes, qRes, emailRes] = await Promise.all([
      fetch('/api/admin/dashboard'),
      fetch('/api/admin/enrollments'),
      fetch('/api/admin/results'),
      fetch('/api/admin/questions'),
      fetch('/api/admin/emails')
    ]);

    if (dashRes.status === 401) {
      loginView.classList.remove('hidden');
      dashboardView.classList.add('hidden');
      return;
    }

    const dash = await dashRes.json();
    const enroll = await enrollRes.json();
    const results = await resultsRes.json();
    const questions = await qRes.json();
    const emails = await emailRes.json();

    cache.enrollments = enroll.enrollments || [];
    cache.results = results.results || [];
    cache.questions = questions.questions || [];
    cache.emails = emails.emails || [];

    renderOverview(dash);
    renderEnrollments();
    renderResults();
    renderQuestions();
    renderEmails(emails.smtpConfigured);
  }

  function renderOverview(dash) {
    const s = dash.stats || {};
    kpiGrid.innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">Total Enrollments</div>
        <div class="kpi-value">${s.totalEnrollments ?? 0}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Verified Payments (${escapeHtml(dash.registrationFee || '₹299')})</div>
        <div class="kpi-value">${s.verifiedPayments ?? 0}</div>
        <div class="muted">Collected: ₹${dash.verifiedFeeTotal ?? 0}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Tests Completed</div>
        <div class="kpi-value">${s.completedAttempts ?? 0}</div>
        <div class="muted">${s.inProgressAttempts ?? 0} in progress</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Average Score (/80)</div>
        <div class="kpi-value">${s.avgTotal ?? 0}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Highest Score (/80)</div>
        <div class="kpi-value">${s.highestTotal ?? 0}</div>
      </div>
    `;

    const rounds = [
      ['Round 1 — Numerical', s.avgRound1 || 0],
      ['Round 2 — Verbal', s.avgRound2 || 0],
      ['Round 3 — Logical', s.avgRound3 || 0],
      ['Round 4 — Reasoning', s.avgRound4 || 0]
    ];
    roundBars.innerHTML = rounds
      .map(([name, val]) => {
        const pct = Math.min(100, Math.round((Number(val) / 20) * 100));
        return `
          <div class="bar-row">
            <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:600;">
              <span>${name}</span>
              <span>${val} / 20</span>
            </div>
            <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
          </div>
        `;
      })
      .join('');

    syncedExcelPath.textContent = dash.excelPath || '';
    if (dbStorageBadge) {
      dbStorageBadge.innerHTML = dash.isPersistent
        ? '<span class="pill pill-success">Permanent PostgreSQL (Cloud Persistent)</span>'
        : '<span class="pill pill-warning">Local SQLite (ephemeral on Render free tier — set DATABASE_URL)</span>';
    }
    smtpBadge.innerHTML = dash.smtpConfigured
      ? '<span class="pill pill-success">Live Gmail SMTP Enabled</span>'
      : '<span class="pill pill-warning">Local Preview Mode (set SMTP_PASS in .env for live Gmail)</span>';
  }

  function renderEnrollments() {
    const query = enrollSearch.value.trim().toLowerCase();
    const filter = enrollFilter.value;
    const filtered = cache.enrollments.filter((e) => {
      if (filter !== 'all' && e.payment_status !== filter) return false;
      if (!query) return true;
      return [
        e.full_name,
        e.email,
        e.mobile,
        e.organization,
        e.transaction_id,
        e.domain,
        e.skills,
        e.opportunity_type,
        e.experience_level,
        e.reference_name,
        e.preferred_joining
      ]
        .join(' ')
        .toLowerCase()
        .includes(query);
    });

    if (!filtered.length) {
      enrollmentsTbody.innerHTML =
        '<tr><td colspan="10" class="muted" style="text-align:center;padding:24px;">No enrollments match your filter.</td></tr>';
      return;
    }

    enrollmentsTbody.innerHTML = filtered
      .map((e) => {
        const testPill = e.attempt_status
          ? `<span class="pill ${e.attempt_status === 'in_progress' ? 'pill-warning' : 'pill-success'}">${escapeHtml(e.attempt_status)}</span>`
          : '<span class="pill pill-muted">not_started</span>';
        const proofUrl = `/api/admin/files/payment-proofs/${encodeURIComponent(e.payment_proof_filename)}`;
        const resumeUrl = `/api/admin/files/resumes/${encodeURIComponent(e.resume_filename)}`;
        return `
          <tr>
            <td>#${e.id}</td>
            <td>
              <strong>${escapeHtml(e.full_name)}</strong><br/>
              <span class="muted">${escapeHtml(e.candidate_type)} · ${escapeHtml(e.organization)}</span><br/>
              <span class="muted">${new Date(e.created_at).toLocaleString()}</span>
            </td>
            <td>
              <span class="pill">${escapeHtml(e.opportunity_type || 'Job')}</span>
              <span class="pill pill-muted">${escapeHtml(e.experience_level || 'Fresher')}</span><br/>
              <strong>${escapeHtml(e.domain || '-')}</strong>
            </td>
            <td>
              <strong>${escapeHtml(e.education_level || 'UG')}</strong>
              ${e.education_details ? `<div class="muted">${escapeHtml(e.education_details)}</div>` : ''}
              <div class="muted">Join: ${escapeHtml(e.preferred_joining || 'Immediate')}</div>
            </td>
            <td>
              ${escapeHtml(e.email)}<br/>
              <span class="muted">${escapeHtml(e.mobile)}</span>
              ${e.reference_name ? `<div class="muted">Ref: ${escapeHtml(e.reference_name)}</div>` : ''}
            </td>
            <td>
              <strong>₹${e.fee_amount || 299}</strong><br/>
              <span class="muted">${escapeHtml(e.payment_scanner || 'Scanner 1')}</span><br/>
              <span class="muted">${escapeHtml(e.transaction_id || 'No UTR')}</span>
            </td>
            <td>
              <select class="pay-status-select" data-id="${e.id}" style="width:120px;padding:6px 8px;">
                <option value="Pending" ${e.payment_status === 'Pending' ? 'selected' : ''}>Pending</option>
                <option value="Verified" ${e.payment_status === 'Verified' ? 'selected' : ''}>Verified</option>
                <option value="Rejected" ${e.payment_status === 'Rejected' ? 'selected' : ''}>Rejected</option>
              </select>
            </td>
            <td>
              <div style="display:flex;flex-direction:column;gap:5px;">
                <button type="button" class="btn btn-secondary btn-sm view-proof-btn" data-url="${proofUrl}" data-name="${escapeHtml(e.payment_proof_original)}">View Proof</button>
                <a href="${resumeUrl}" target="_blank" class="btn btn-secondary btn-sm">Resume</a>
              </div>
            </td>
            <td>${testPill}</td>
            <td>
              <div style="display:flex;flex-direction:column;gap:5px;">
                <button type="button" class="btn btn-secondary btn-sm full-details-btn" data-id="${e.id}">Full Details</button>
                <button type="button" class="btn btn-primary btn-sm resend-email-btn" data-id="${e.id}">Resend Mail</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');

    enrollmentsTbody.querySelectorAll('.pay-status-select').forEach((sel) => {
      sel.addEventListener('change', async () => {
        const id = sel.dataset.id;
        await fetch(`/api/admin/enrollments/${id}/payment-status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ payment_status: sel.value })
        });
        await loadAllData();
      });
    });

    enrollmentsTbody.querySelectorAll('.full-details-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const e = cache.enrollments.find((item) => String(item.id) === btn.dataset.id);
        if (!e) return;
        openModal(
          `Candidate Profile — ${e.full_name}`,
          `
            <div class="table-wrap">
              <table>
                <tbody>
                  <tr><th>Full Name</th><td>${escapeHtml(e.full_name)}</td></tr>
                  <tr><th>Applying For</th><td>${escapeHtml(e.opportunity_type)} (${escapeHtml(e.experience_level)})</td></tr>
                  <tr><th>Domain</th><td>${escapeHtml(e.domain || '-')}</td></tr>
                  <tr><th>College / Working</th><td>${escapeHtml(e.candidate_type)} — ${escapeHtml(e.organization)} ${e.department_or_role ? `(${escapeHtml(e.department_or_role)})` : ''}</td></tr>
                  <tr><th>Education</th><td>${escapeHtml(e.education_level)} ${e.education_details ? `— ${escapeHtml(e.education_details)}` : ''}</td></tr>
                  <tr><th>Skills</th><td>${escapeHtml(e.skills || '-')}</td></tr>
                  <tr><th>Preferred Joining</th><td>${escapeHtml(e.preferred_joining || 'Immediate')}</td></tr>
                  <tr><th>Reference Name</th><td>${escapeHtml(e.reference_name || '-')}</td></tr>
                  <tr><th>Email / Mobile</th><td>${escapeHtml(e.email)} | ${escapeHtml(e.mobile)}</td></tr>
                  <tr><th>Payment Scanner</th><td>${escapeHtml(e.payment_scanner || '-')}</td></tr>
                  <tr><th>Registration Fee / UTR</th><td>₹${e.fee_amount || 299} | ${escapeHtml(e.transaction_id || '-')}</td></tr>
                  <tr><th>Terms Accepted (Non-Refundable)</th><td>${e.terms_accepted ? 'Yes' : 'No'}</td></tr>
                </tbody>
              </table>
            </div>
          `
        );
      });
    });

    enrollmentsTbody.querySelectorAll('.view-proof-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const url = btn.dataset.url;
        const name = btn.dataset.name;
        const isPdf = /\.pdf$/i.test(name);
        if (isPdf) {
          window.open(url, '_blank');
        } else {
          openModal(
            `Payment Proof — ${name}`,
            `<div style="text-align:center;"><img src="${url}" style="max-width:100%;border-radius:10px;border:1px solid var(--border);" /><div style="margin-top:12px;"><a href="${url}" target="_blank" class="btn btn-secondary btn-sm">Open Full Size</a></div></div>`
          );
        }
      });
    });

    enrollmentsTbody.querySelectorAll('.resend-email-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        btn.textContent = 'Sending...';
        const id = btn.dataset.id;
        const res = await fetch(`/api/admin/enrollments/${id}/resend-email`, { method: 'POST' });
        const data = await res.json();
        btn.disabled = false;
        btn.textContent = 'Resend Mail';
        alert(
          data.emailOutcome?.status === 'sent'
            ? 'Assessment 1 email sent via Gmail SMTP!'
            : 'Email logged in Email Logs (local preview mode — check Email Logs tab).'
        );
        await loadAllData();
      });
    });
  }

  enrollSearch.addEventListener('input', renderEnrollments);
  enrollFilter.addEventListener('change', renderEnrollments);

  function renderResults() {
    const query = resultsSearch.value.trim().toLowerCase();
    const filtered = cache.results.filter((r) => {
      if (!query) return true;
      return [r.full_name, r.email, r.organization, r.domain, r.opportunity_type]
        .join(' ')
        .toLowerCase()
        .includes(query);
    });

    if (!filtered.length) {
      resultsTbody.innerHTML =
        '<tr><td colspan="10" class="muted" style="text-align:center;padding:24px;">No candidates found.</td></tr>';
      return;
    }

    resultsTbody.innerHTML = filtered
      .map((r) => {
        const done = r.status === 'completed' || r.status === 'timed_out';
        const pillClass = done
          ? 'pill-success'
          : r.status === 'in_progress'
          ? 'pill-warning'
          : 'pill-muted';
        return `
          <tr>
            <td>
              <strong>${escapeHtml(r.full_name)}</strong><br/>
              <span class="muted">${escapeHtml(r.email)}</span><br/>
              <span class="pill">${escapeHtml(r.opportunity_type || 'Job')}</span>
              <span class="muted">${escapeHtml(r.domain || '')}</span>
            </td>
            <td><span class="pill ${pillClass}">${escapeHtml(r.status)}</span></td>
            <td>${r.attempt_id ? formatDuration(r.time_taken_seconds) : '-'}</td>
            <td>${done ? `${r.round1_score} / 20` : '-'}</td>
            <td>${done ? `${r.round2_score} / 20` : '-'}</td>
            <td>${done ? `${r.round3_score} / 20` : '-'}</td>
            <td>${done ? `${r.round4_score} / 20` : '-'}</td>
            <td><strong>${done ? `${r.total_score} / 80` : '-'}</strong></td>
            <td>${done ? `${Number(r.percentage || 0).toFixed(1)}%` : '-'}</td>
            <td>
              ${
                r.attempt_id
                  ? `<div style="display:flex;gap:6px;flex-wrap:wrap;">
                      <button type="button" class="btn btn-secondary btn-sm inspect-attempt-btn" data-id="${r.attempt_id}">Inspect</button>
                      <button type="button" class="btn btn-danger btn-sm reset-attempt-btn" data-id="${r.attempt_id}" data-email="${escapeHtml(r.email)}">Reset</button>
                    </div>`
                  : '<span class="muted">Not started</span>'
              }
            </td>
          </tr>
        `;
      })
      .join('');

    resultsTbody.querySelectorAll('.inspect-attempt-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.id;
        const res = await fetch(`/api/admin/results/${id}`);
        const data = await res.json();
        if (!res.ok) return alert(data.error || 'Failed to load breakdown.');
        const a = data.attempt;
        const rowsHtml = (data.breakdown || [])
          .map((q) => {
            const isCorrect = q.selected_option && q.selected_option === q.correct_option;
            const badge = !q.selected_option
              ? '<span class="pill pill-muted">Skipped</span>'
              : isCorrect
              ? '<span class="pill pill-success">Correct</span>'
              : '<span class="pill pill-danger">Wrong</span>';
            return `
              <tr>
                <td>R${q.round_number} Q${q.question_order}</td>
                <td>${escapeHtml(q.question_text)}</td>
                <td><strong>${q.selected_option || '-'}</strong></td>
                <td><strong>${q.correct_option}</strong></td>
                <td>${badge}</td>
              </tr>
            `;
          })
          .join('');
        openModal(
          `Result Breakdown — ${a.full_name} (${a.total_score}/80)`,
          `<p style="margin-top:0;">
            <strong>R1 Numerical:</strong> ${a.round1_score}/20 &nbsp;|&nbsp;
            <strong>R2 Verbal:</strong> ${a.round2_score}/20 &nbsp;|&nbsp;
            <strong>R3 Logical:</strong> ${a.round3_score}/20 &nbsp;|&nbsp;
            <strong>R4 Reasoning:</strong> ${a.round4_score}/20
          </p>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Q#</th><th>Question</th><th>Selected</th><th>Answer</th><th>Result</th></tr></thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>`
        );
      });
    });

    resultsTbody.querySelectorAll('.reset-attempt-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.id;
        const email = btn.dataset.email;
        if (!confirm(`Reset Assessment 1 attempt for ${email}? This lets them retake the test.`)) return;
        await fetch(`/api/admin/results/${id}`, { method: 'DELETE' });
        await loadAllData();
      });
    });
  }

  resultsSearch.addEventListener('input', renderResults);

  function renderQuestions() {
    const roundFilter = questionRoundFilter.value;
    const filtered =
      roundFilter === 'all'
        ? cache.questions
        : cache.questions.filter((q) => String(q.round_number) === roundFilter);

    questionsTbody.innerHTML = filtered
      .map(
        (q) => `
        <tr>
          <td><span class="pill">${escapeHtml(q.round_label)}</span></td>
          <td>#${q.question_order}</td>
          <td>
            <strong>${escapeHtml(q.question_text)}</strong>
            <div class="muted" style="margin-top:4px;">
              A: ${escapeHtml(q.option_a)} | B: ${escapeHtml(q.option_b)} | C: ${escapeHtml(q.option_c)} | D: ${escapeHtml(q.option_d)}
            </div>
          </td>
          <td><span class="pill pill-success">${q.correct_option}</span></td>
          <td><button type="button" class="btn btn-secondary btn-sm edit-q-btn" data-id="${q.id}">Edit</button></td>
        </tr>
      `
      )
      .join('');

    questionsTbody.querySelectorAll('.edit-q-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const q = cache.questions.find((item) => String(item.id) === btn.dataset.id);
        if (!q) return;
        openModal(
          `Edit ${q.round_label} — Q#${q.question_order}`,
          `
            <form id="editQuestionForm">
              <div class="field">
                <label>Question Text</label>
                <textarea id="eqText" rows="3" required>${escapeHtml(q.question_text)}</textarea>
              </div>
              <div class="form-grid">
                <div class="field"><label>Option A</label><input type="text" id="eqA" value="${escapeHtml(q.option_a)}" required /></div>
                <div class="field"><label>Option B</label><input type="text" id="eqB" value="${escapeHtml(q.option_b)}" required /></div>
                <div class="field"><label>Option C</label><input type="text" id="eqC" value="${escapeHtml(q.option_c)}" required /></div>
                <div class="field"><label>Option D</label><input type="text" id="eqD" value="${escapeHtml(q.option_d)}" required /></div>
              </div>
              <div class="field">
                <label>Correct Option</label>
                <select id="eqCorrect">
                  <option value="A" ${q.correct_option === 'A' ? 'selected' : ''}>A</option>
                  <option value="B" ${q.correct_option === 'B' ? 'selected' : ''}>B</option>
                  <option value="C" ${q.correct_option === 'C' ? 'selected' : ''}>C</option>
                  <option value="D" ${q.correct_option === 'D' ? 'selected' : ''}>D</option>
                </select>
              </div>
              <div style="display:flex;justify-content:flex-end;gap:10px;">
                <button type="submit" class="btn btn-primary">Save Changes</button>
              </div>
            </form>
          `
        );

        document.getElementById('editQuestionForm').addEventListener('submit', async (ev) => {
          ev.preventDefault();
          const res = await fetch(`/api/admin/questions/${q.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              question_text: document.getElementById('eqText').value.trim(),
              option_a: document.getElementById('eqA').value.trim(),
              option_b: document.getElementById('eqB').value.trim(),
              option_c: document.getElementById('eqC').value.trim(),
              option_d: document.getElementById('eqD').value.trim(),
              correct_option: document.getElementById('eqCorrect').value
            })
          });
          if (res.ok) {
            adminModal.classList.add('hidden');
            await loadAllData();
          } else {
            const err = await res.json();
            alert(err.error || 'Could not update question.');
          }
        });
      });
    });
  }

  questionRoundFilter.addEventListener('change', renderQuestions);

  function renderEmails(smtpConfigured) {
    smtpInstructionBox.innerHTML = smtpConfigured
      ? '<strong>Gmail SMTP is active!</strong> Emails are automatically sent from <code>aadhyrainnovations@gmail.com</code> upon form submission.'
      : `<strong>Local Preview Mode:</strong> To enable live Gmail sending from <code>aadhyrainnovations@gmail.com</code>, generate a Google <strong>App Password</strong> (Google Account &rarr; Security &rarr; 2-Step Verification &rarr; App Passwords), set <code>SMTP_PASS=your-16-char-app-password</code> in <code>.env</code>, and restart the server. Meanwhile, all generated Assessment 1 invitation emails appear below.`;

    if (!cache.emails.length) {
      emailsTbody.innerHTML =
        '<tr><td colspan="5" class="muted" style="text-align:center;padding:24px;">No emails logged yet.</td></tr>';
      return;
    }

    emailsTbody.innerHTML = cache.emails
      .map((em) => {
        const pillClass =
          em.status === 'sent'
            ? 'pill-success'
            : em.status === 'local_preview'
            ? 'pill-warning'
            : 'pill-danger';
        return `
          <tr>
            <td>${new Date(em.created_at).toLocaleString()}</td>
            <td>
              <strong>${escapeHtml(em.recipient_name)}</strong><br/>
              <span class="muted">${escapeHtml(em.recipient_email)}</span>
            </td>
            <td>${escapeHtml(em.subject)}</td>
            <td>
              <span class="pill ${pillClass}">${escapeHtml(em.status)}</span>
              ${em.error_message ? `<div class="muted">${escapeHtml(em.error_message)}</div>` : ''}
            </td>
            <td><button type="button" class="btn btn-secondary btn-sm preview-email-btn" data-id="${em.id}">Preview</button></td>
          </tr>
        `;
      })
      .join('');

    emailsTbody.querySelectorAll('.preview-email-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const em = cache.emails.find((x) => String(x.id) === btn.dataset.id);
        if (!em) return;
        openModal(
          `Email Preview — ${em.recipient_email}`,
          `<p style="margin-top:0;"><strong>Test URL:</strong> <a href="${escapeHtml(em.test_url)}" target="_blank">${escapeHtml(em.test_url)}</a></p>
           <iframe srcdoc="${escapeHtml(em.html_body)}" style="width:100%;height:430px;border:1px solid var(--border);border-radius:8px;"></iframe>`
        );
      });
    });
  }

  checkSession();
})();
