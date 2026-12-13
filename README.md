# Vachan

**Turn a voice note, notice, or agreement into a record you can act on.**

[Open Vachan](https://vachan-eight.vercel.app/) · [Walk through a repair](https://vachan-eight.vercel.app/#repair-demo) · [Try the Gnani insurance demo](https://vachan-eight.vercel.app/insurance) · [Open your workspace](https://vachan-eight.vercel.app/workspace)

## The ₹800 repair

When Asha’s washing machine stops working, a technician sends her a voice note. She hears ₹800 and tells her family the repair is sorted. The technician remembers saying ₹800 for labour, with parts quoted separately. Both remember the same number. It’s the few words around it that will decide what Asha pays.

The original note is still in her messages. So is her reply, a photo of the appliance label, and eventually a receipt. If the details change, she has to piece together which version each person accepted. That same work shows up when a parent opens a school notice, or when someone tries to prepare a service request from instructions scattered across messages and PDFs. People already have much of the information. They need to find the part that matters, understand it in context, and remember what to do next.

Vachan gives those pieces a home. Asha can review the amount next to the technician’s exact words, ask what the part costs, and keep the revised terms with the original quote. Each person reviews the same revision. After the work, Asha can record the receipt reference alongside the earlier conversation.

## What you can do

| Bring to Vachan | What you can do with it |
| --- | --- |
| A repair quote, voice note, or conversation | Find amounts, responsibilities, and conditions. Open the source behind each extracted term and compare conflicting wording. |
| A notice or text PDF | Find deadlines and required documents. Turn them into tasks and download an ICS file for your calendar. |
| Instructions for requesting a service | Collect the required details and download a draft for review and later submission. |
| A revised agreement or receipt reference | Share the current revision for review, track each person’s confirmation, and save the reference you received. |

The homepage walkthrough uses an illustrative repair. A new signed-in workspace starts empty.

## Why the architecture works this way

A case has to answer three questions over time. **Where did that detail come from? Who agreed to it? What happened afterward?** Each answer has its own record, so a revised term, a pending confirmation, and a receipt can all be visible together.

```mermaid
flowchart TD
    Input["Paste text, import a document, or record audio"] --> Browser["React workspace"]
    Browser -->|"Text or browser-extracted PDF text"| Workspace["Authenticated workspace API"]
    Browser -->|"Audio"| Voice["Authenticated voice API"]
    Voice <-->|"Prisma transcription and Timbre readback"| Speech["Gnani"]
    Voice -->|"Transcript for user review"| Browser
    Workspace --> Analyze["Extract terms, tasks, questions and conflicts"]
    Analyze -->|"AI route"| Provider["Featherless or configured provider"]
    Provider --> Validate["Validate response and check quotations against the source"]
    Analyze -->|"Basic English rules"| Case["Case with original sources and revision history"]
    Validate --> Case
    Case --> DB[("Neon Postgres")]
    Browser -->|"Clarify, amend, confirm or record completion"| Workspace
    Reviewer["Second signed-in account"] --> Review["Review API checks link expiry and case revision"]
    Review --> DB
```

### 1. Keep the original words

The browser reads TXT, Markdown, or up to 15 pages of a text PDF. Audio goes to Gnani Prisma through the server, and you can correct the transcript before analysing it. Where available, Gnani Timbre reads back the text displayed in the workspace. Readback uses the displayed wording in its existing language.

### 2. Check each finding against the source

The workspace API sends source text to the selected server-side analysis route. Vachan validates the returned structure and checks that its quotations appear in the submitted text before saving. A missing detail becomes a question the owner can answer. Basic mode uses limited English rules and runs on the server without a model call.

### 3. Give each revision its own confirmations

The owner can clarify terms and share a review link. A second signed-in user can confirm the current revision. Review links expire after seven days, and changes to the terms clear prior confirmations and invalidate old links. The server derives the owner from their session and uses version checks on saves to prevent concurrent overwrites.

### 4. Keep a record of what happened

A case can produce a calendar file, a service-request draft, and a downloadable record. The user submits any request themselves and records the receipt or completion reference they received. Vachan stores that reference as a user report.

## Stack and deployment

| Layer | Technology and purpose |
| --- | --- |
| Web app | Next.js App Router, React, TypeScript, and CSS |
| Input and exports | PDF.js for text PDFs, browser recording and WAV conversion, Markdown records, and ICS calendar files |
| Voice | Gnani Prisma v3.0 for transcription and Timbre for readback |
| Analysis | Featherless for structured extraction, Zod for validation, and an English rules engine as an alternative |
| Hosted workspace | Vercel for the Next.js app, Neon Postgres for workspaces, accounts, sessions and review links |
| Alternative runtime | Vinext and Cloudflare D1 for the separate ChatGPT Sites build |

Prune and Adaption are optional adapters. Prune requires a configured provider in its vault. Adaption requires a trained model and a compatible endpoint on an official Adaption host. The recorded repair demonstration used Gnani and Featherless. [Synthetic Hindi-English audio](public/editorial/voice-repair.wav) · [Recorded transcript and analysis](app/repair-voice-result.json)

Vercel builds the public deployment from GitHub’s `main` branch using `npm run build:vercel`. Set `DATABASE_URL` or `POSTGRES_URL` to a Neon connection string and supply the enabled provider credentials as server environment variables. The app creates its database tables on first use. The Sites build uses a separate identity and database. [Vercel build configuration](vercel.json)

## Run locally

Requires Node.js 22.13 or later.

1. Run `npm install`.
2. Create a private `.dev.vars` using the variable names in [config.example](config.example). The file is ignored by Git.
3. Run `node scripts/dev-local.mjs` for a local preview with SQLite and a loopback test identity.

To develop with the Cloudflare runtime, initialise local D1 and start the dev server.

```sh
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config wrangler.local.jsonc --persist-to .wrangler/state --file drizzle/0000_workspace.sql
npm run dev
```

```sh
npm test
npx tsc --noEmit
npm run build:vercel
```

[Case and revision types](lib/domain.ts) · [Source validation](lib/ai.ts) · [Workspace API](app/api/workspace/route.ts) · [Voice API](app/api/voice/route.ts) · [Neon storage](lib/postgres.ts)

## Project notes

Vachan began at HackOdisha 6.0. Teamski helped brainstorm the repair scenario and plan the demo. The deployed app was scanned through ArgosX. The example audio is synthetic. Document import reads selectable text from PDFs, and due dates use the India time zone.

## Gnani PS2 motor claim intake

A caller at the roadside may remember the accident clearly but struggle to enter a vehicle number, time, and location on a phone. Vachan lets them speak those details, hear what the app captured, and correct a single field before downloading the draft.

[Open the live insurance demo](https://vachan-eight.vercel.app/insurance) · [Jump to the MX → MK script](https://vachan-eight.vercel.app/insurance#correction-demo) · [HackOdisha on Devfolio](https://hackodisha-6a.devfolio.co/overview)

### Judge walkthrough

Sign in, allow microphone access, and choose Hindi for this code-mixed example. Use the fictional details below. For each turn, tap **Start speaking**, speak, then tap **Finish speaking**. Use **Listen** if your browser requires a tap to play the readback.

1. **Describe the accident.** “Kisi ko chot nahi lagi. Policy P S Two Test Zero Zero One. Vehicle K A Zero Five M X Four Three Two One. Thirteen December 2026, morning nine forty, at Demo Junction. A blue car hit my bike from behind. The rear mudguard broke.”
2. **Check the draft.** Answer any missing-field question. Check for policy **PS2TEST001** and registration **KA05MX4321** when the app reads the draft back. If it misses part of an identifier, say the full value again one character at a time.
3. **Correct and confirm.** Say “MX nahi, MK. Vehicle number K A Zero Five M K Four Three Two One.” Check that the registration changes to **KA05MK4321**. Say “I confirm all the details” and choose **Download claim draft**.
4. **Check the injury pause separately.** Choose **Start over** and say “My passenger is bleeding.” The demo should pause intake and show the emergency call action. For the test, observe the action without activating it.

### How the voice flow works

| Step | Implementation |
| --- | --- |
| Listen | The browser streams 16 kHz mono PCM over an authenticated WebSocket to Prisma v3.0. [Browser audio](public/insurance-pcm.js) · [Prisma route](app/api/insurance/stream/route.ts) · [Gnani streaming docs](https://docs.gnani.ai/api/STT/stt-websocket) |
| Understand and correct | Evon v3.5 extracts claim fields and updates them after each turn. The server validates the returned JSON, checks the registration format, and pauses intake when an injury is reported. [Claim turn route](app/api/insurance/turn/route.ts) · [Claim rules](lib/insurance.ts) |
| Read back | Timbre speaks the questions and the completed draft. The readback spells out identifiers so the caller can compare them with what they said. [Voice route](app/api/voice/route.ts) · [Readback code](lib/insurance.ts) |
| Review and export | The draft stays in the current browser session, and the user can download it after confirming the details. Provider credentials stay on the server. [Insurance interface](app/insurance/intake.tsx) |

Production checks covered microphone streaming in a mobile-sized browser, Hindi readback, registration correction, and the injury pause. In a noisy Hindi-English test, Prisma misheard part of a registration and the app asked for the complete number again. [Local claim tests](tests/insurance.test.mjs)
