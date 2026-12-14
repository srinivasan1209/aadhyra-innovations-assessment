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

## Permanent Cloud Storage on Render Free Tier (Recommended)
Render's free plan resets local container disk files after ~15–60 minutes of inactivity.
This app supports **PostgreSQL (`DATABASE_URL`)** out-of-the-box — storing **all enrollments, exam scores, email logs, AND uploaded payment proofs & resumes** permanently inside PostgreSQL!

### 3-Step Free Forever Database Setup (Neon or Supabase)
1. Create a free PostgreSQL database on [Neon.tech](https://neon.tech) or [Supabase.com](https://supabase.com) and copy the `postgresql://...` connection string.
2. In your Render Dashboard → **aadhyra-innovations-assessment** → **Environment** → click **Add Environment Variable**:
   - **Key:** `DATABASE_URL`
   - **Value:** paste your `postgresql://...` connection string
3. Click **Save, rebuild, and deploy**. The Admin Dashboard will show **Permanent PostgreSQL (Cloud Persistent)** and records will stay stored permanently even when Render sleeps!

## Enabling Live Gmail Sending (`aadhyrainnovations@gmail.com`)
1. Open Google Account settings for `aadhyrainnovations@gmail.com` → **Security** → enable **2-Step Verification**.
2. Create an **App Password** under 2-Step Verification → App passwords.
3. Set `SMTP_PASS=your-16-char-app-password` in `.env` (or Render Environment Variables) and restart/redeploy.

## Excel Export
- Locally, every enrollment and assessment submission automatically updates:
  `data/aadhyra-assessment-1-records.xlsx`
- On Render (and locally), download the formatted `.xlsx` workbook anytime from `/admin` (`Download Excel (.xlsx)`), containing:
  1. `Enrollments` (all 24 fields)
  2. `Assessment Results` (Role, Domain, Round 1–4 scores, Total /80, Percentage, Time Taken)
  3. `Summary`
