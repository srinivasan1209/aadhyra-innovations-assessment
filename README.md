# Aadhyra Innovations — Assessment 1 Platform

All-in-one web application for **Assessment 1** enrollment (Job / Internship), UPI fee payment (**₹299**, 2 selectable scanners), automatic email invitation, email-gated **30-minute** 80-MCQ exam portal, complete Excel (`.xlsx`) export, and Admin Dashboard.

## URLs
- **Enrollment Form**: `http://localhost:3000/`
- **Separate Assessment 1 Test Portal**: `http://localhost:3000/assessment`
- **Admin Dashboard**: `http://localhost:3000/admin`

## Common Account & Defaults
- **Admin / Excel / Sender Email**: `aadhyrainnovations@gmail.com`
- **Default Admin Password**: `Aadhyra@2026` (configured in `.env` `ADMIN_PASSWORD`)
- **Registration Fee**: `₹299` (non-refundable) — two selectable UPI scanners (`rgmprasanth-2@okicici` & `rgmprasanth-5@okicici`)

## Assessment 1 Structure (30 Minutes · 80 MCQs)
- **Round 1 — Numerical**: 20 Questions
- **Round 2 — Verbal**: 20 Questions
- **Round 3 — Logical**: 20 Questions
- **Round 4 — Reasoning**: 20 Questions

## Free Hosting on a Company-Name Domain (Render)
This project includes `render.yaml` and `Dockerfile` configured for the free HTTPS URL:
**`https://aadhyra-innovations-assessment.onrender.com`**

### 3-Step Free Deployment
1. Push this folder (`aadhyra-assessment-1`) to a GitHub repository (e.g. `aadhyra-innovations-assessment`).
2. Sign in to [Render](https://render.com) (free account) → **New +** → **Blueprint** → select your GitHub repository. Render reads `render.yaml` automatically and creates `https://aadhyra-innovations-assessment.onrender.com`.
3. In Render → **Environment**, set `SMTP_PASS` to your 16-character Gmail App Password for `aadhyrainnovations@gmail.com` (and optionally change `ADMIN_PASSWORD`).

> Note: On Render's free tier, container storage resets when the service sleeps/redeploys, so remember to download your `.xlsx` Excel sheet from `/admin` regularly (or attach a Render Persistent Disk / external DB if upgrading later).

## Enabling Live Gmail Sending (`aadhyrainnovations@gmail.com`)
1. Open Google Account settings for `aadhyrainnovations@gmail.com` → **Security** → enable **2-Step Verification**.
2. Create an **App Password** under 2-Step Verification → App passwords.
3. Set `SMTP_PASS=your-16-char-app-password` in `.env` (or Render Environment Variables) and restart the server.

## Excel Export
- Every enrollment and assessment submission automatically updates:
  `data/aadhyra-assessment-1-records.xlsx`
- Download anytime from `/admin` (`Download Excel (.xlsx)`), containing:
  1. `Enrollments` (all 24 fields: Job/Internship, Fresher/Experienced, Domain, College/Working, Education Level & Details, Skills, Preferred Joining, Reference Name, Scanner Used, Non-Refundable Terms Accepted, Proofs, Resumes, etc.)
  2. `Assessment Results` (Role, Domain, Round 1–4 scores, Total /80, Percentage, Time Taken)
  3. `Summary`
