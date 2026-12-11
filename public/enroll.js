(function () {
  const form = document.getElementById('enrollForm');
  const formError = document.getElementById('formError');
  const submitBtn = document.getElementById('submitBtn');
  const successCard = document.getElementById('successCard');
  const successSummary = document.getElementById('successSummary');
  const emailNotice = document.getElementById('emailNotice');
  const goToTestBtn = document.getElementById('goToTestBtn');
  const enrollAnotherBtn = document.getElementById('enrollAnotherBtn');
  const orgLabel = document.getElementById('orgLabel');
  const orgInput = document.getElementById('organization');
  const deptLabel = document.getElementById('deptLabel');
  const deptInput = document.getElementById('departmentOrRole');
  const paymentProofInput = document.getElementById('paymentProof');
  const proofPreview = document.getElementById('proofPreview');
  const copyUpiBtn = document.getElementById('copyUpiBtn');
  const upiIdText = document.getElementById('upiIdText');
  const scannerImg = document.getElementById('scannerImg');
  const feeBadge = document.getElementById('feeBadge');
  const termsAccepted = document.getElementById('termsAccepted');

  // Sync fee display from /api/config
  fetch('/api/config')
    .then((r) => r.json())
    .then((cfg) => {
      if (cfg && cfg.registrationFee) {
        feeBadge.textContent = `Assessment & Registration Fee: ${cfg.registrationFee}`;
      }
    })
    .catch(() => {});

  // Toggle labels between College and Working
  document.querySelectorAll('input[name="candidate_type"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      if (radio.value === 'Working' && radio.checked) {
        orgLabel.innerHTML = 'Company / Organization Name <span class="req">*</span>';
        orgInput.placeholder = 'Enter your company name';
        deptLabel.textContent = 'Job Role / Designation (Optional)';
        deptInput.placeholder = 'e.g. Software Engineer';
      } else if (radio.value === 'College' && radio.checked) {
        orgLabel.innerHTML = 'College Name <span class="req">*</span>';
        orgInput.placeholder = 'Enter your college name';
        deptLabel.textContent = 'Department / Year (Optional)';
        deptInput.placeholder = 'e.g. CSE - Final Year';
      }
    });
  });

  // Switch between Scanner 1 and Scanner 2
  document.querySelectorAll('input[name="payment_scanner"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      if (radio.checked) {
        scannerImg.src = radio.dataset.img;
        upiIdText.textContent = radio.dataset.upi;
      }
    });
  });

  // Live image preview for payment proof
  paymentProofInput.addEventListener('change', () => {
    const file = paymentProofInput.files && paymentProofInput.files[0];
    if (file && file.type && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (e) => {
        proofPreview.src = e.target.result;
        proofPreview.classList.remove('hidden');
      };
      reader.readAsDataURL(file);
    } else {
      proofPreview.src = '';
      proofPreview.classList.add('hidden');
    }
  });

  // Copy active UPI ID
  copyUpiBtn.addEventListener('click', async () => {
    const upi = upiIdText.textContent.trim();
    try {
      await navigator.clipboard.writeText(upi);
      copyUpiBtn.textContent = 'Copied!';
      setTimeout(() => {
        copyUpiBtn.textContent = 'Copy UPI';
      }, 1800);
    } catch {
      copyUpiBtn.textContent = upi;
    }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    formError.classList.add('hidden');
    formError.textContent = '';

    if (!termsAccepted.checked) {
      formError.textContent = 'Please accept the non-refundable Terms & Conditions to continue.';
      formError.classList.remove('hidden');
      termsAccepted.focus();
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Submitting Enrollment...';

    try {
      const fd = new FormData(form);
      fd.set('terms_accepted', termsAccepted.checked ? 'true' : 'false');

      const res = await fetch('/api/enroll', {
        method: 'POST',
        body: fd
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Submission failed.');
      }

      form.classList.add('hidden');
      successCard.classList.remove('hidden');

      successSummary.innerHTML = `
        Thank you, <strong>${escapeHtml(data.enrollment.full_name)}</strong>.
        Your <strong>${escapeHtml(data.enrollment.opportunity_type)}</strong> application for
        <strong>${escapeHtml(data.enrollment.domain)}</strong> (Fee: <strong>₹${data.enrollment.fee_amount || 299}</strong>)
        under <strong>${escapeHtml(data.enrollment.email)}</strong> has been saved.
      `;

      if (data.emailStatus === 'sent') {
        emailNotice.className = 'alert alert-success';
        emailNotice.innerHTML = `Assessment 1 invitation email has been sent to <strong>${escapeHtml(data.enrollment.email)}</strong> from <strong>aadhyrainnovations@gmail.com</strong>.`;
      } else {
        emailNotice.className = 'alert alert-info';
        emailNotice.innerHTML = `
          Your Assessment 1 portal link has been generated and logged for <strong>${escapeHtml(data.enrollment.email)}</strong>
          (local preview mode — configure Gmail App Password in <code>.env</code> for live Gmail dispatch).
          You can click below to open the test portal immediately and enter your Email ID.
        `;
      }

      goToTestBtn.href = data.testUrl || `/assessment?email=${encodeURIComponent(data.enrollment.email)}`;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      formError.textContent = err.message || 'Could not submit enrollment.';
      formError.classList.remove('hidden');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Submit Enrollment & Get Assessment 1 Link';
    }
  });

  enrollAnotherBtn.addEventListener('click', () => {
    form.reset();
    scannerImg.src = '/assets/payment-scanner-1.jpg';
    upiIdText.textContent = 'rgmprasanth-2@okicici';
    proofPreview.src = '';
    proofPreview.classList.add('hidden');
    successCard.classList.add('hidden');
    form.classList.remove('hidden');
  });

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
})();
