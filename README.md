# study.glucoguide-xai

Full-stack **MERN + TypeScript** clinical AI user study website prepared from the HUPA-UCM dataset and v1.2 model results specification.

## Live Website

- **Participant Study:** https://study-glucoguide-xai.onrender.com
- **Researcher Dashboard:** https://study-glucoguide-xai.onrender.com/admin

## What’s included

- **Participant Study Flow** (`/`)
  1. **Welcome & Consent** — study summary, privacy notice (no names saved), consent checkbox, and `"I agree"` button (auto-assigns anonymous ID `P01`, `P02`, ... and counterbalanced Latin-square group `1`, `2`, or `3`).
  2. **About You** — role, year of training/experience, and how often they read glucose data.
  3. **Practice (3 cases)** — one per screen version (A, B, C), clearly marked as not scored.
  4. **Cases 1–15** — one case per screen, grouped into 3 blocks of 5 cases using Latin-square ordering:
     - **Group 1**: A → B → C
     - **Group 2**: B → C → A
     - **Group 3**: C → A → B
     - **Strict blinding**: participants **never** see `Version A/B/C` labels, raw dataset identifiers, model metrics (AUROC/AUPRC), outcomes, or future glucose readings (stripped on the server before returning JSON).
  5. **Post-block Survey** (after cases 5, 10, and 15) — 3 trust questions (1–5) and full 6-subscale NASA-TLX workload sliders (0–100).
  6. **Final Page** — favourite section selector (plain-word descriptions, no A/B/C label leakage), optional comment, and thank-you message.
  - **Auto-save & resume**: every answer, confidence rating (1–5), time taken (`ms`), trust rating, NASA-TLX rating, and preference is saved automatically to the backend.

- **Researcher Dashboard** (`/admin`)
  - Protected by `ADMIN_KEY` (must be set in `server/.env` or Render environment variables; admin access is refused if unset).
  - Live **Version A vs B vs C** comparison: accuracy, agree rate, average confidence, average time taken, trust average, NASA-TLX overall score, and favourite counts.
  - **Participant table** with per-participant scored breakdown (including `near miss` flags for peak glucose 170–179 mg/dL).
  - **Case Bank viewer** displaying all 18 cases (3 practice + 15 study) with hidden scoring fields and visual preview.
  - **CSV Case Import** to load your real HUPA-UCM / v1.2 prepared cases directly from the browser.
  - **One-click exports**: `glucoguide-responses.csv`, `glucoguide-participants.csv`, `glucoguide-surveys.csv`, and `glucoguide-study-export.json`.

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, React Router, Lucide Icons, custom responsive SVG Glucose Chart
- **Backend**: Node.js, Express, TypeScript, Mongoose
- **Database**: **MongoDB** (via `MONGODB_URI`). If MongoDB is not running locally or `MONGODB_URI` is unset, the server **automatically falls back to a persistent local JSON database** (`server/data/local-db.json`) with the exact same repository interface so the site works out of the box immediately.

## Setup & Run Locally

1. Install dependencies (root, server, and client):
   ```bash
   npm run install:all
   ```
2. Optional: copy `server/.env.example` to `server/.env` and configure:
   ```env
   PORT=4000
   MONGODB_URI=mongodb://127.0.0.1:27017/glucoguide_xai_study
   ADMIN_KEY=your-secret-admin-key
   GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
   PARTICIPANT_HASH_SECRET=replace-with-long-random-secret-string
   ```
   And set `VITE_GOOGLE_CLIENT_ID` (same value as `GOOGLE_CLIENT_ID`) in `client/.env` or Render environment variables.

   > **Note:** On Render, set `GOOGLE_CLIENT_ID`, `VITE_GOOGLE_CLIENT_ID`, and `PARTICIPANT_HASH_SECRET` under **Environment** and trigger a deploy. In Google Cloud Console, add `https://study-glucoguide-xai.onrender.com` to **Authorized JavaScript origins** on your OAuth 2.0 Client ID. For testing without Google Sign-In, open `/?test=1`.
3. Run development servers (Express API on `:4000`, Vite frontend on `:5173`):
   ```bash
   npm run dev
   ```
4. Build and run in production (single server serving both API and built React app):
   ```bash
   npm run build
   npm start
   ```

## Re-seeding the Case Bank

The server automatically seeds **3 practice cases + 15 study cases** (including the exact PDF example **Patient 02 · 17:20**, `about 30%`, rising from ~45 to ~114 mg/dL as Case 4) whenever the database is empty. To re-seed manually:

```bash
npm run seed
```

## Importing Real Thesis Data (CSV)

Open `/admin` → **Import CSV Cases**, download the CSV template, and upload your merged file prepared from:
- `HUPA-UCM patient file` (`glucose` column — 90 min before alert, plus max peak after alert)
- `alerts.csv` (`risk_display`, `top_reasons`, `outcome`)
- `shap_reasons.csv`
- `day_flags.csv` (normal days only → `usual_days`)
- `patient_reliability.csv` (`badge_text`)
- `data_completeness.csv` (`cannot_conclude`)
- `missed_crossings.csv` (`outcome`)
- `fair_study_case` column (glucose under 170, at least 20 min before spike)
