# Vachan

Voice-friendly assistance for understanding documents, agreeing on terms, and following through on everyday tasks. Built for HackOdisha 6.0.

## Product

One case connects original sources, extracted terms, unresolved questions, proposed actions, revision-specific confirmations, and self-reported completion references. Three example journeys cover service agreements, household paperwork, and digital-service preparation.

The public **Try the repair case** demo walks through a fictional ₹800 quote, shows the exact wording behind its terms, and lets visitors confirm the sample terms and file a sample receipt without signing in.

## Voice evidence for the submission

A live test used a [synthetic Hindi-English repair clip](public/editorial/voice-repair.wav). Gnani Timbre generated the clip and Gnani Prisma v3.0 transcribed it in 4.7 seconds. The existing Vachan analysis path sent that transcript to Featherless using Qwen3.8-27B. It returned in 19.8 seconds and cited the original wording for the ₹800 service cost, parts charged separately, and approval before replacement. It also flagged the disagreement about whether parts were included. These timings describe this one run. The [captured transcript and extraction](app/repair-voice-result.json) are shown on the homepage.

## Run locally

Requires Node 22.13 or newer. Install dependencies with `npm install`.

1. Configure `.dev.vars` privately using the variable names in `config.example`. This file is ignored by Git.
2. Initialize the development database:

   `node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config wrangler.local.jsonc --persist-to .wrangler/state --file drizzle/0000_workspace.sql`

3. Run `npm run dev`. Open the printed localhost address, then follow **Sign in to continue**. Local authentication uses the supplied Sites loopback-only test identity. Hosted identity comes from Sites.

`npm test` runs domain checks. `node node_modules/typescript/bin/tsc --noEmit` checks TypeScript. `npm run build` creates the Cloudflare Worker build through the supplied Vinext/Sites integration.

For a lightweight Windows preview, run `node scripts/dev-local.mjs`. It uses the same API handlers with persistent local SQLite and the supplied loopback-only sign-in helper. Client changes refresh automatically; restart this preview after changing API code or `.dev.vars`. Production still uses D1 and the Vinext/Sites build.

## Vercel

`npm run build:vercel` builds the interactive homepage into `dist-vercel/`. Vercel reads the build command and output directory from `vercel.json` when importing this repository. The **Workspace** links open the authenticated ChatGPT Sites workspace, with the selected sample if one was chosen. Workspace data and AI provider credentials stay on the ChatGPT Sites deployment.

## Provider routes

- Gnani Prisma v3.0: recorded speech transcription. Microphone recordings are converted to WAV in the browser and capped at 25 seconds. Imported clips must be under 30 seconds and 8 MB.
- Gnani Timbre v3.0: spoken readback. Device readback is explicitly labeled when no Gnani key is configured. AI-generated explanations can be requested in a supported language. Readback speaks the displayed text; it does not independently translate it.
- Featherless: structured extraction, questions, tasks, and disagreement identification. Model responses are schema-validated; unsupported source citations reject the result before saving.
- Prune: separate optional OpenAI-compatible analysis route. It needs a Prune key with a funded supported provider configured in its vault. No Featherless-through-Prune compatibility is assumed.
- Adaption: optional custom-model adapter. It requires actual training plus a verified compatible HTTPS endpoint on an official Adaption host. The adapter alone is not evidence of training or sponsor usage.
- Basic extraction: limited English text patterns, labeled on every case. It does not call an AI provider.

Credential presence is shown as **Configured**, not as verified connectivity. Real provider, model, latency, token count, and returned gateway receipt are attached to an analyzed case when available. Configure hosted values using Sites secrets; local `.dev.vars` is never deployed.

## Storage and security

Cloudflare D1 stores a workspace per authenticated user. Queries use bound parameters. Owner identity comes from the hosted authentication boundary, never a browser-supplied owner field. Mutations reject cross-origin browser requests. Processing routes have an hourly per-user limit. Workspace writes use optimistic version checks to prevent concurrent overwrites. Source text is untrusted input and rendered as text, never HTML.

Review links contain a random capability; only its SHA-256 hash is stored. Links expire in seven days and are tied to a case revision. They expose only review terms, not the full workspace. The owner cannot confirm as the other party. Recipient access to the Site is still required: a link does not bypass owner-private hosting. Changing terms resets confirmations and invalidates older review links.

This is a functional hackathon foundation, not a security certification. Security scan results and custom-model improvements must be demonstrated separately.

## Current boundaries

- Text PDFs up to 15 pages, TXT/Markdown, typed text, and supported short audio are accepted. Scanned-PDF/image OCR is not implemented.
- Calendar export generates an actual `.ics` file; it does not claim to have synchronized an external calendar.
- Service-request forms produce reviewed local drafts. External websites are not automatically operated or submitted to.
- Completion and receipt references are recorded by the user. They are not externally verified receipts.
- The initial workspace contains fictional, visibly labeled examples. **Start fresh** replaces the workspace after explicit confirmation.
- Teamski, Graphify, ArgosX, and portfolio benefits have useful development roles, but their usage is not claimed by merely listing them.

## Architecture

React client → authenticated API routes → source-linked domain model → D1 workspace storage. Server-only adapters call AI providers. PDF text extraction and audio-to-WAV conversion happen in the browser. API routes validate inputs, authorization, and citations before persisting results.

Key implementation files: `lib/domain.ts`, `lib/ai.ts`, `lib/server.ts`, `app/api/`, `app/page.tsx`, and `drizzle/0000_workspace.sql`.
