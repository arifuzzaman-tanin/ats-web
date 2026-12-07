# ATS Resume Scanner

Production-oriented React + TypeScript resume scanner UI inspired by the provided reference screens.

## Stack

- React, TypeScript, Vite
- React Router
- SCSS
- Axios
- React Hook Form + Zod
- TanStack Query
- Zustand
- Lucide React
- Vitest + React Testing Library

## Scripts

```bash
npm install
npm run dev
npm run build
npm run lint
npm test
```

## GitHub Pages deployment

Pushes to `main` are built and deployed automatically by
`.github/workflows/deploy-pages.yml`. The production site is available at:

<https://arifuzzaman-tanin.github.io/ats-web/>

Before the first deployment, open the repository on GitHub and select
**Settings → Pages → Build and deployment → Source → GitHub Actions**. You can
also start a deployment manually from the repository's **Actions** tab.

## Routes

- `/` - Resume scanner page
- `/analysis` - Analysis result page

Opening `/analysis` without analysis data redirects the user back to the scanner flow.

## Backend API

The scanner posts resume text and job description to `/extract_skills` using an
environment-aware API base URL:

- Development and tests: `http://localhost:5000`
- Production builds: `https://arifuzzamantanin.pythonanywhere.com`

```http
POST /extract_skills
Content-Type: application/json
```

```json
{
  "job_description": "We need a Python developer with Flask and Docker.",
  "resume": "I am a Python developer with Flask experience."
}
```

To override the default for a deployment or local machine, define
`VITE_API_BASE_URL` in the corresponding Vite environment file (for example,
`.env.local`). Axios configuration lives in `src/services/apiClient.ts`, the API
environment configuration lives in `src/config/api.ts`, and endpoint constants
live in `src/services/endpoints.ts`.

The Word-style resume editor accepts a Syncfusion license key through
`VITE_SYNCFUSION_LICENSE_KEY`. Eligible individuals and small organizations can
generate a free Community License key from their Syncfusion account. Copy
`.env.example` to `.env.local` and add the generated key before deployment.

## Architecture

- `src/app` - Providers, router, query client
- `src/components/ui` - Reusable UI primitives
- `src/features/resume-scanner` - Scanner inputs, validation, file text extraction adapter
- `src/features/resume-analysis` - API integration, response normalization, score/status/skills UI
- `src/features/resume-optimization` - Tailored resume-improvement prompt generation
- `src/store` - Zustand workflow state
- `src/styles` - SCSS tokens, base styles, component styles, page styles
- `src/types` - Shared domain models

## Notes

PDF/DOC/DOCX parsing is intentionally isolated in `resumeTextExtractor.ts`. The current frontend accepts TXT directly and exposes a clear adapter point for backend or vetted client-side parsing.

The result page includes a free prompt builder grounded in the submitted resume, job description, and scan results.
