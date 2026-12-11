(function () {
  const ROUNDS = [
    { number: 1, name: 'Numerical', label: 'Round 1 - Numerical' },
    { number: 2, name: 'Verbal', label: 'Round 2 - Verbal' },
    { number: 3, name: 'Logical', label: 'Round 3 - Logical' },
    { number: 4, name: 'Reasoning', label: 'Round 4 - Reasoning' }
  ];

  const portalTopbar = document.getElementById('portalTopbar');
  const gateView = document.getElementById('gateView');
  const examView = document.getElementById('examView');
  const submittedView = document.getElementById('submittedView');

  const verifyForm = document.getElementById('verifyForm');
  const candidateEmailInput = document.getElementById('candidateEmail');
  const verifyBtn = document.getElementById('verifyBtn');
  const gateAlert = document.getElementById('gateAlert');
  const candidateReadyBox = document.getElementById('candidateReadyBox');
  const readyName = document.getElementById('readyName');
  const readyMeta = document.getElementById('readyMeta');
  const readyBadge = document.getElementById('readyBadge');
  const startTestBtn = document.getElementById('startTestBtn');

  const examCandidateLabel = document.getElementById('examCandidateLabel');
  const answeredProgress = document.getElementById('answeredProgress');
  const timerBox = document.getElementById('timerBox');
  const roundTabs = document.getElementById('roundTabs');
  const questionRoundBadge = document.getElementById('questionRoundBadge');
  const saveIndicator = document.getElementById('saveIndicator');
  const questionCounter = document.getElementById('questionCounter');
  const questionText = document.getElementById('questionText');
  const optionsContainer = document.getElementById('optionsContainer');
  const prevBtn = document.getElementById('prevBtn');
  const nextBtn = document.getElementById('nextBtn');
  const clearChoiceBtn = document.getElementById('clearChoiceBtn');
  const flagBtn = document.getElementById('flagBtn');
  const paletteTitle = document.getElementById('paletteTitle');
  const paletteGrid = document.getElementById('paletteGrid');

  const openSubmitModalBtn = document.getElementById('openSubmitModalBtn');
  const submitModal = document.getElementById('submitModal');
  const closeSubmitModalBtn = document.getElementById('closeSubmitModalBtn');
  const cancelSubmitBtn = document.getElementById('cancelSubmitBtn');
  const confirmSubmitBtn = document.getElementById('confirmSubmitBtn');
  const submitModalSummary = document.getElementById('submitModalSummary');

  const submittedMessage = document.getElementById('submittedMessage');
  const submittedStats = document.getElementById('submittedStats');

  let state = {
    email: '',
    candidate: null,
    attemptId: null,
    questions: [],
    answers: {},
    currentRound: 1,
    currentIndexInRound: 0,
    remainingSeconds: 1800,
    timerInterval: null,
    submitting: false
  };

  function showAlert(type, message) {
    gateAlert.className = `alert alert-${type}`;
    gateAlert.textContent = message;
    gateAlert.classList.remove('hidden');
  }

  function clearAlert() {
    gateAlert.classList.add('hidden');
    gateAlert.textContent = '';
  }

  async function verifyEmail(email) {
    clearAlert();
    candidateReadyBox.classList.add('hidden');
    verifyBtn.disabled = true;
    verifyBtn.textContent = 'Checking...';

    try {
      const res = await fetch('/api/assessment/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Verification failed.');
      }

      state.email = data.candidate.email;
      state.candidate = data.candidate;

      if (data.status === 'completed' || data.status === 'timed_out') {
        showSubmittedScreen({
          status: data.status,
          submittedAt: data.submittedAt,
          message: `Assessment 1 for ${data.candidate.email} has already been submitted.`
        });
        return;
      }

      readyName.textContent = `${data.candidate.full_name} (${data.candidate.email})`;
      const roleBits = [data.candidate.opportunity_type, data.candidate.domain, data.candidate.organization]
        .filter(Boolean)
        .join(' · ');
      readyMeta.textContent = roleBits || `${data.candidate.candidate_type} · ${data.candidate.organization}`;

      if (data.status === 'in_progress') {
        const mins = Math.floor(data.remainingSeconds / 60);
        const secs = data.remainingSeconds % 60;
        readyBadge.textContent = `In Progress (${mins}m ${secs}s left)`;
        readyBadge.className = 'pill pill-warning';
        startTestBtn.textContent = 'Resume Assessment 1';
      } else {
        readyBadge.textContent = 'Enrollment Verified';
        readyBadge.className = 'pill pill-success';
        startTestBtn.textContent = 'Start Assessment 1 (30 Minutes Timer)';
      }

      candidateReadyBox.classList.remove('hidden');
    } catch (err) {
      showAlert('error', err.message || 'Could not verify email.');
    } finally {
      verifyBtn.disabled = false;
      verifyBtn.textContent = 'Verify Email';
    }
  }

  verifyForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = candidateEmailInput.value.trim();
    if (!email) return;
    verifyEmail(email);
  });

  startTestBtn.addEventListener('click', async () => {
    if (!state.email) return;
    startTestBtn.disabled = true;
    startTestBtn.textContent = 'Loading Assessment...';

    try {
      const res = await fetch('/api/assessment/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: state.email })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to start assessment.');
      }

      state.attemptId = data.attemptId;
      state.candidate = data.candidate;
      state.questions = data.questions || [];
      state.answers = data.savedAnswers || {};
      state.remainingSeconds = Number(data.remainingSeconds || 0);
      state.currentRound = 1;
      state.currentIndexInRound = 0;

      portalTopbar.classList.add('hidden');
      gateView.classList.add('hidden');
      submittedView.classList.add('hidden');
      examView.classList.remove('hidden');

      examCandidateLabel.textContent = `${state.candidate.full_name} · ${state.candidate.email}`;
      renderExam();
      startTimer();
    } catch (err) {
      showAlert('error', err.message || 'Could not start assessment.');
      startTestBtn.disabled = false;
      startTestBtn.textContent = 'Start Assessment 1 (30 Minutes Timer)';
    }
  });

  function getRoundQuestions(roundNum) {
    return state.questions.filter((q) => q.round_number === roundNum);
  }

  function getAnsweredCount(roundNum = null) {
    const list = roundNum ? getRoundQuestions(roundNum) : state.questions;
    return list.filter((q) => state.answers[q.id] && state.answers[q.id].selectedOption).length;
  }

  function renderExam() {
    const totalAnswered = getAnsweredCount();
    answeredProgress.textContent = `Answered: ${totalAnswered} / ${state.questions.length}`;

    roundTabs.innerHTML = '';
    for (const r of ROUNDS) {
      const rQuestions = getRoundQuestions(r.number);
      const rAnswered = getAnsweredCount(r.number);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `round-tab ${state.currentRound === r.number ? 'active' : ''}`;
      btn.innerHTML = `
        <div class="round-tab-title">Round ${r.number}: ${r.name}</div>
        <div class="round-tab-sub">${rAnswered} / ${rQuestions.length} answered</div>
      `;
      btn.addEventListener('click', () => {
        state.currentRound = r.number;
        state.currentIndexInRound = 0;
        renderExam();
      });
      roundTabs.appendChild(btn);
    }

    const rQuestions = getRoundQuestions(state.currentRound);
    if (state.currentIndexInRound >= rQuestions.length) {
      state.currentIndexInRound = 0;
    }
    const q = rQuestions[state.currentIndexInRound];
    if (!q) return;

    const roundInfo = ROUNDS.find((r) => r.number === state.currentRound);
    questionRoundBadge.textContent = roundInfo ? roundInfo.label : q.round_label;
    paletteTitle.textContent = `Round ${state.currentRound}: ${roundInfo ? roundInfo.name : ''} (${rQuestions.length})`;
    questionCounter.textContent = `Question ${state.currentIndexInRound + 1} of ${rQuestions.length}`;
    questionText.textContent = q.question_text;

    const currentAns = state.answers[q.id] || { selectedOption: null, flagged: false };
    flagBtn.textContent = currentAns.flagged ? 'Unflag Question' : 'Flag for Review';
    flagBtn.className = currentAns.flagged ? 'btn btn-danger btn-sm' : 'btn btn-secondary btn-sm';

    const opts = [
      ['A', q.option_a],
      ['B', q.option_b],
      ['C', q.option_c],
      ['D', q.option_d]
    ];
    optionsContainer.innerHTML = '';
    for (const [key, text] of opts) {
      const item = document.createElement('div');
      item.className = `option-item ${currentAns.selectedOption === key ? 'selected' : ''}`;
      item.innerHTML = `
        <span class="option-key">${key}</span>
        <span style="flex:1;font-size:15px;">${escapeHtml(text)}</span>
      `;
      item.addEventListener('click', () => selectOption(q.id, key));
      optionsContainer.appendChild(item);
    }

    prevBtn.disabled = state.currentRound === 1 && state.currentIndexInRound === 0;
    const isLastOverall =
      state.currentRound === 4 && state.currentIndexInRound === rQuestions.length - 1;
    nextBtn.textContent = isLastOverall ? 'Review / Submit' : 'Save & Next';

    paletteGrid.innerHTML = '';
    rQuestions.forEach((rq, idx) => {
      const ans = state.answers[rq.id];
      const pBtn = document.createElement('button');
      pBtn.type = 'button';
      pBtn.textContent = String(idx + 1);
      const classes = ['palette-btn'];
      if (ans && ans.flagged) classes.push('flagged');
      else if (ans && ans.selectedOption) classes.push('answered');
      if (idx === state.currentIndexInRound) classes.push('current');
      pBtn.className = classes.join(' ');
      pBtn.addEventListener('click', () => {
        state.currentIndexInRound = idx;
        renderExam();
      });
      paletteGrid.appendChild(pBtn);
    });
  }

  async function persistAnswer(questionId, selectedOption, flagged) {
    saveIndicator.textContent = 'Saving...';
    try {
      const res = await fetch('/api/assessment/save-answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: state.email,
          attemptId: state.attemptId,
          questionId,
          selectedOption,
          flagged
        })
      });
      if (res.status === 409) {
        await submitAssessment(true);
        return;
      }
      saveIndicator.textContent = 'Saved';
    } catch {
      saveIndicator.textContent = 'Offline retry pending';
    }
  }

  function selectOption(questionId, key) {
    const prev = state.answers[questionId] || { selectedOption: null, flagged: false };
    state.answers[questionId] = { selectedOption: key, flagged: prev.flagged };
    renderExam();
    persistAnswer(questionId, key, prev.flagged);
  }

  clearChoiceBtn.addEventListener('click', () => {
    const rQuestions = getRoundQuestions(state.currentRound);
    const q = rQuestions[state.currentIndexInRound];
    if (!q) return;
    const prev = state.answers[q.id] || { selectedOption: null, flagged: false };
    state.answers[q.id] = { selectedOption: null, flagged: prev.flagged };
    renderExam();
    persistAnswer(q.id, null, prev.flagged);
  });

  flagBtn.addEventListener('click', () => {
    const rQuestions = getRoundQuestions(state.currentRound);
    const q = rQuestions[state.currentIndexInRound];
    if (!q) return;
    const prev = state.answers[q.id] || { selectedOption: null, flagged: false };
    const nextFlag = !prev.flagged;
    state.answers[q.id] = { selectedOption: prev.selectedOption, flagged: nextFlag };
    renderExam();
    persistAnswer(q.id, prev.selectedOption, nextFlag);
  });

  prevBtn.addEventListener('click', () => {
    if (state.currentIndexInRound > 0) {
      state.currentIndexInRound -= 1;
    } else if (state.currentRound > 1) {
      state.currentRound -= 1;
      state.currentIndexInRound = getRoundQuestions(state.currentRound).length - 1;
    }
    renderExam();
  });

  nextBtn.addEventListener('click', () => {
    const rQuestions = getRoundQuestions(state.currentRound);
    if (state.currentIndexInRound < rQuestions.length - 1) {
      state.currentIndexInRound += 1;
      renderExam();
    } else if (state.currentRound < 4) {
      state.currentRound += 1;
      state.currentIndexInRound = 0;
      renderExam();
    } else {
      openSubmitModal();
    }
  });

  function formatClock(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function startTimer() {
    if (state.timerInterval) clearInterval(state.timerInterval);
    updateTimerDisplay();
    state.timerInterval = setInterval(() => {
      state.remainingSeconds -= 1;
      updateTimerDisplay();
      if (state.remainingSeconds <= 0) {
        clearInterval(state.timerInterval);
        submitAssessment(true);
      }
    }, 1000);
  }

  function updateTimerDisplay() {
    timerBox.textContent = formatClock(state.remainingSeconds);
    if (state.remainingSeconds <= 180) {
      timerBox.classList.add('timer-warn');
    } else {
      timerBox.classList.remove('timer-warn');
    }
  }

  function openSubmitModal() {
    const answered = getAnsweredCount();
    const total = state.questions.length || 80;
    const perRound = ROUNDS.map(
      (r) => `Round ${r.number} (${r.name}): ${getAnsweredCount(r.number)} / ${getRoundQuestions(r.number).length}`
    ).join('<br/>');

    submitModalSummary.innerHTML = `
      You have answered <strong>${answered}</strong> out of <strong>${total}</strong> questions.<br/><br/>
      <span style="font-size:13px;color:var(--muted);">${perRound}</span>
    `;
    submitModal.classList.remove('hidden');
  }

  openSubmitModalBtn.addEventListener('click', openSubmitModal);
  closeSubmitModalBtn.addEventListener('click', () => submitModal.classList.add('hidden'));
  cancelSubmitBtn.addEventListener('click', () => submitModal.classList.add('hidden'));

  confirmSubmitBtn.addEventListener('click', () => {
    submitAssessment(false);
  });

  async function submitAssessment(timedOut) {
    if (state.submitting) return;
    state.submitting = true;
    if (state.timerInterval) clearInterval(state.timerInterval);
    confirmSubmitBtn.disabled = true;
    confirmSubmitBtn.textContent = 'Submitting...';

    try {
      const res = await fetch('/api/assessment/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: state.email,
          attemptId: state.attemptId,
          answers: state.answers,
          timedOut
        })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Submission failed.');
      }

      submitModal.classList.add('hidden');
      showSubmittedScreen(data);
    } catch (err) {
      alert(err.message || 'Could not submit assessment.');
      state.submitting = false;
      confirmSubmitBtn.disabled = false;
      confirmSubmitBtn.textContent = 'Submit Assessment Now';
    }
  }

  function showSubmittedScreen(data) {
    portalTopbar.classList.remove('hidden');
    gateView.classList.add('hidden');
    examView.classList.add('hidden');
    submittedView.classList.remove('hidden');

    submittedMessage.textContent =
      data.message || 'Your Assessment 1 responses have been recorded.';

    const parts = [];
    if (state.candidate) {
      parts.push(`<div><strong>Candidate:</strong> ${escapeHtml(state.candidate.full_name)} (${escapeHtml(state.candidate.email)})</div>`);
    }
    if (typeof data.answeredCount === 'number') {
      parts.push(`<div><strong>Questions Answered:</strong> ${data.answeredCount} / ${data.totalQuestions || 80}</div>`);
    }
    if (typeof data.timeTakenSeconds === 'number') {
      parts.push(`<div><strong>Time Taken:</strong> ${formatClock(data.timeTakenSeconds)}</div>`);
    }
    if (data.submittedAt) {
      parts.push(`<div><strong>Submitted At:</strong> ${new Date(data.submittedAt).toLocaleString()}</div>`);
    }
    parts.push(`<div><strong>Status:</strong> ${data.status === 'timed_out' ? 'Auto-Submitted (Time Expired)' : 'Completed'}</div>`);
    submittedStats.innerHTML = parts.join('');
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  const params = new URLSearchParams(window.location.search);
  const urlEmail = params.get('email');
  if (urlEmail) {
    candidateEmailInput.value = urlEmail;
    verifyEmail(urlEmail);
  }
})();
