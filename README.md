# GreenCompute

GreenCompute is a micro-SaaS starter that analyzes public GitHub repositories for inefficient code patterns, proposes greener refactors, and generates a readable carbon-footprint narrative.

## What is implemented

- Node.js + Express backend with async analysis lifecycle
- Repository ingestion via shallow clone of public GitHub repositories
- Static heuristic analyzer for JavaScript/TypeScript/Python hotspots
- Suggestion generation with a provider adapter:
  - GitHub Copilot CLI provider (best effort)
  - rule-based fallback provider
- Gemini report generator with deterministic fallback if API key is missing
- React dashboard for:
  - repo submission
  - progress tracking
  - findings and suggestions review
  - carbon report display

## Stack

- Frontend: React + TypeScript + Vite
- Backend: Node.js + Express + TypeScript
- AI: GitHub Copilot CLI adapter + Google Gemini API

## Repository structure

- frontend: React dashboard
- backend: analysis API and services
- shared: reserved for shared contracts in next iteration

## Local setup

1. Install dependencies from the project root:

```bash
npm install
```

2. Create backend environment file:

```bash
copy backend\.env.example backend\.env
```

3. Optionally set GEMINI_API_KEY in backend/.env.

4. Run backend and frontend together:

```bash
npm run dev
```

- Frontend: http://localhost:5173
- Backend: http://localhost:4000

## API endpoints

- POST /api/analyses with JSON body { "repoUrl": "https://github.com/owner/repo" }
- GET /api/analyses/:analysisId
- GET /api/health

## Notes and guardrails

- Public GitHub repos only in MVP
- Carbon numbers are directional engineering estimates, not certified accounting
- Suggestions must be human-reviewed and tested before production use

## Next implementation milestones

1. Add persistent storage (PostgreSQL) and queued jobs (Redis/BullMQ)
2. Add private repo OAuth and per-user quotas
3. Add export and shareable report links
4. Add support for additional language analyzers
