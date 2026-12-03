# Staffroom: project brief for Claude Code

> Working name: **Staffroom**. A personal all-in-one helper app for a UK secondary teacher.
> This file is the source of truth for what we're building. Read it fully before starting any task,
> and keep it updated when decisions change (add to the Decisions log at the bottom).

---

## 0. How this project is built (read first)

- **The owner installs nothing.** No Node, no Rust, no local tools. All coding, building and testing happens
  in **Claude Code on the web** (cloud sessions) working on this **GitHub repository**.
- **Version 1 is an installable web app (PWA)**, hosted free on **GitHub Pages**, used in **Chrome or Edge**,
  installed with the browser's "Install app" button so it gets its own window and icon.
- **It will often run on a school-managed Windows laptop.** Assume: no admin rights, no installers,
  possibly blocked sites, a browser profile that may be reset, and OneDrive (school account) available.
  Everything must work within those limits.
- **Deployment:** a GitHub Actions workflow builds the app and deploys to GitHub Pages on every push to `main`.
  The owner checks each milestone on the live Pages URL.
- **Later:** the same code gets wrapped as a desktop app with Tauri, built by GitHub Actions in the cloud
  (the owner just downloads the installer). Design with this in mind: keep platform-specific code behind
  small adapter modules (`src/platform/`).
- **Repository is public** (free GitHub Pages needs that). So **never commit secrets, API keys,
  personal data, timetables or school details.** Users' data lives only in their browser and their own cloud folder.

## 1. Who this is for

- **Owner and first user:** a UK secondary teacher (England) who teaches several year groups and subjects,
  including KS3 ICT, GCSE and A level Computer Science, a vocational IT qualification and PSHE.
  Some classes include many EAL and SEN pupils, so resources need an easy-language option.
  Lessons are 60 minutes by default (make this a setting).
- **Later, maybe:** friends and colleagues in any subject. So **nothing may be hard-coded to the owner**:
  classes, subjects, specs, timetable and theme all come from settings and setup.
- **Staff only.** Pupils never install, sign in to or use the app. They only see what is on the board or exported.
- **Never add personal details to this repo:** no names, school name, class lists, timetables or locations.

## 2. Product in one paragraph

An installable web app that brings planning, resources, presenting and admin into one place. It works offline,
uses AI to **draft** (never decide), and looks however the teacher wants: the app and every exported resource
are fully themeable. It keeps itself up to date (bank holidays now, spec changes later) whenever the device is online.

## 3. Non-negotiable rules

1. **No pupil data, ever.** No fields for pupil names, pupil work, per-pupil grades, photos or anything
   identifying. Classes are codes (e.g. `10D`, `12CS`). Mark tracking is class-level averages per topic only.
   Pasted marks are averaged in memory and the rows discarded at once (owner-approved "paste, then forget").
   If a feature seems to need pupil data, stop and ask.
2. **Only topic and spec text goes to AI.** Never send notes, class codes, timetable, calendar contents or
   anything personal. Every AI call goes through one `sanitiseForAI()` gate, with unit tests.
   Owner-approved exceptions (Dec 2026): whole-class feedback's mistake/strength bullets, and class-level
   percentages per spec point and skill for assessment strategies (never names or class codes).
3. **AI output is always a draft**, labelled "AI draft" until the teacher approves it. Never auto-send anything.
4. **Never invent curriculum content.** Spec points come only from official exam board documents: JSON files in
   `public/data/specs/`, or specs the user adds in the app (Specifications page) from the official PDF/Word/text,
   which they check before saving. If one is missing, say so; don't make one up. AI may write teaching content
   for chosen points but never creates spec points or references.
5. **Only legal images.** Use bundled icon sets or free-licence images with the credit stored and added
   automatically. Never hotlink random web images.
6. **Board-safe presenting.** Nothing private (notes, app menus, other windows' content) is shown on the board view.
7. **Offline first.** Everything except AI and update checks works with no internet (service worker + local storage).
8. **British English** in all UI text and generated content.
9. **Accessible:** keyboard navigable, visible focus, WCAG AA contrast, touch targets of 44px or more
   (56px or more in board views), never colour alone for status.
10. **No secrets in the repo.** API keys are entered by the user in the app and stored only in their browser.

## 4. Tech stack (version 1, web)

- **React + TypeScript + Vite**, built as a **PWA** (vite-plugin-pwa or a hand-written service worker and manifest).
- **State:** Zustand.
- **Local storage:** IndexedDB via **Dexie**. Request persistent storage (`navigator.storage.persist()`).
- **Styling:** CSS custom properties for every design token (see §7). **No hard-coded colours, fonts or radii in
  components.** CSS Modules or plain CSS.
- **Exports (all in the browser):** PptxGenJS (PowerPoint), the `docx` package (Word), PDF via a print window.
- **Import of old resources:** JSZip to read .pptx and .docx (text and images); pdf.js for PDFs. Folder import via
  `showDirectoryPicker()` with an `<input webkitdirectory>` fallback.
- **Tests:** Vitest + React Testing Library. Test data, sync, sanitiser, scheduling and export logic.
- **CI/CD:** GitHub Actions: lint + test on every pull request; build and deploy to GitHub Pages on `main`.
- **Browser target:** current Chrome and Edge on Windows (the school laptop). Other browsers are nice to have.

Before adding any dependency, say what it's for and check it's maintained. Prefer fewer dependencies.

## 5. Folder structure (target)

```
staffroom/
  CLAUDE.md
  .github/workflows/      # ci.yml (lint/test), deploy.yml (Pages), update-data.yml (§10)
  public/
    manifest.webmanifest
    data/
      specs/              # spec JSON supplied by the owner
      presets/            # built-in theme presets
      bank-holidays.json  # refreshed by the update robot (§10)
    icons/                # bundled, licence-checked icon sets
  src/
    app/                  # shell, routing, layout, notifications
    platform/             # adapters: storage, files, notifications, displays (web now, Tauri later)
    features/
      today/  planner/  library/  themes/  present/
      emergency/  feedback/  setup/  settings/
    ai/                   # provider layer, sanitiser, prompts, schemas
    export/               # pptx, docx, pdf builders (theme-aware)
    sync/                 # backup and restore to the user's cloud folder
    data/                 # Dexie schema, migrations, repositories
    ui/                   # shared components
```

## 6. Data model (first version)

Keep it simple; add Dexie migrations when it changes.

- **settings**: firstName, role, phase, subjects[], workingHours {start, end}, stopWorkingTime, morningBriefTime,
  emailProvider ("outlook" | "gmail"), aiProviders[], appThemeId, defaultResourceThemeId, timetableMode
  ("weekly" | "weekAB"), weekAStartDate, bankHolidayRegion.
- **classes**: id, code, yearGroup, subject, specId?, resourceThemeId?, colour.
- **timetable_slots**: id, week ("A" | "B" | "both"), day (1–5), period, start, end, classId?, room?,
  type ("lesson" | "duty" | "meeting" | "free").
- **calendar_events**: id, title, start, end, source ("ics" | "manual" | "bankHoliday"),
  kind ("term" | "holiday" | "inset" | "deadline" | "meeting" | "other").
- **lessons**: id, classId, date, period, title, specPointIds[], resourceIds[], status
  ("planned" | "ready" | "taught"), nextTimeNote?.
- **resources**: id, type ("slides" | "worksheet" | "feedback" | "emergency" | "other"), title, tags[], classIds[],
  topic, specPointIds[], themeId, content (JSON), sourceFileName?, version, createdAt, updatedAt, aiDraft,
  imageCredits[]. Large binaries (images, original files) go in a separate `files` table as Blobs.
- **tasks**: id, title, due?, done, linkedLessonId?.
- **specs** (bundled `public/data/specs/*.json` or added in the app): id, board, qualification, code, version,
  points [{id, ref, title, parentRef?}].
- **assessments**: id, title, specId?, questions [{id, label, maxMarks, specRefs[], skill}].
- **classResults** (class-level only): id, assessmentId, classId, date, averages {questionId: mark}, sat?, method.
- **schemes**: id, classId, specId, blocks [{id, name, refs[]}].
- **themes**: see §7.

No table may contain pupil-level data.

## 7. Theming (heavy customisation is a core feature)

Two layers: **app theme** (how Staffroom looks) and **resource themes / theme kits** (how exported slides and
worksheets look; can differ per class or key stage). Both use one token schema:

```json
{
  "id": "plum-olive",
  "name": "Calm (Plum & Olive)",
  "mode": "light",
  "colours": {
    "dark": "#3E1A40", "primary": "#5B2A5E", "primaryTint": "#EADFEB",
    "accent": "#6B7A2E", "accentLight": "#C9D38E",
    "paper": "#F7F6F3", "surface": "#FFFFFF", "text": "#241B26", "muted": "#5E5563",
    "border": "#E4DDE5", "warn": "#7A4A00", "warnBg": "#FFF1DB"
  },
  "fonts": { "heading": "Lexend", "body": "Lexend", "slide": "Lexend" },
  "shape": { "radius": 16, "radiusSmall": 10, "borderWidth": 1, "shadow": "none" },
  "density": "comfortable",
  "graphics": { "iconSet": "line", "illustrations": "none", "decoration": "rings" },
  "headings": "numbered-dot",
  "motion": true
}
```

- **Presets** (`public/data/presets/`): Calm (Plum & Olive, default), Clean & sleek (Inter, black and white,
  sharp), Warm & friendly (Nunito, peach and teal, very rounded), Bold & playful (Space Grotesk, bright blocks,
  thick borders), Classic academic (Source Serif 4, navy and cream), Dark focus (DM Sans, dark mode).
- **Fonts:** Google Fonts **self-hosted in the build** for the presets (works offline and if Google is blocked);
  any other Google Font fetched and cached on demand; uploaded font files stored in IndexedDB. Mark
  readability-friendly fonts (Lexend, Atkinson Hyperlegible, OpenDyslexic).
- **Theme studio:** edit every token with a live slide and worksheet preview; import and export theme kits
  as `.staffroom-theme` JSON files.
- **Contrast checker:** warn on WCAG AA failures, and when colours that must be told apart are too close in
  lightness (colour-blind safety).
- **Later:** "describe a theme" (AI → tokens) and "feed one in" (extract palette and fonts from a .pptx, image or logo).
- **Owner's default resource style:** fun for teens but not babyish, calm, colour-blind friendly, consistent
  across every resource. **No plain headings in boxes**: headings sit on the page with a numbered accent dot.
  Soft concentric rings as decoration.

## 8. AI provider layer

- One interface: `generate({ task, input, schema? }) → draft`.
- Providers are **OpenAI-compatible endpoints** configured in settings: name, baseUrl, apiKey, model, enabled, priority.
  Ship ready-made entries the user just pastes a key into (Google Gemini via its OpenAI-compatible endpoint,
  Groq, OpenRouter), plus "Custom" (e.g. the owner's **freellmapi**).
- **Fallback:** on HTTP 429, timeout or error, try the next provider. Show which provider answered.
- **Browser realities:** calls go straight from the browser, so the provider must allow CORS. Test each preset.
  If one blocks CORS, document it and (later) route it through a tiny free Cloudflare Worker relay.
  Note: a public HTTPS site calling `http://localhost` (e.g. freellmapi on the owner's own laptop) may be blocked
  by the browser; treat freellmapi as "works on the owner's own laptop if allowed", and don't depend on it
  on the school laptop.
- **Keys** are stored only in IndexedDB on that device, never synced, never in backups, never in the repo.
  Settings has "Remove all keys".
- **Everything goes through `sanitiseForAI()`.**
- Ask for **structured JSON** with a schema per task; validate; retry once if invalid; then a friendly error.
- Cache results by (task + input hash).
- No AI available: AI features say "Needs internet and an AI key"; everything else works.

## 9. Sync and backup (decided)

- The user picks a folder inside their **own OneDrive or Google Drive** (on the school laptop, the synced
  OneDrive folder) using `showDirectoryPicker()`. Store the folder handle in IndexedDB and re-request
  permission when the browser asks (it may ask once per session; make that a single friendly click).
- **Version 1:** automatic backup (all data except API keys) as a single `staffroom-backup-YYYY-MM-DD.json`
  plus a `files/` folder, on first open each day and from a "Back up now" button; keep the last 14.
  **Restore** in one step from Settings or the setup wizard ("I've used Staffroom before").
- Because a school laptop's browser profile can be wiped, **backups are essential, not optional**: nag gently
  if there's no backup folder or the last backup is over 2 days old.
- **Later:** live sync across devices (change log + last-write-wins with conflict prompt), phone access via the
  Microsoft Graph / Google Drive APIs.

## 10. Live data (whenever online)

- **Update robot (version 1):** a scheduled GitHub Actions workflow (`update-data.yml`, weekly plus manual run)
  downloads `https://www.gov.uk/bank-holidays.json` and commits it to `public/data/bank-holidays.json`, then
  redeploys. The app reads it from its own site (no CORS problems) and caches it for offline use.
  The robot's own commits keep scheduled workflows active (GitHub pauses them after 60 days of no activity
  on public repos).
- **School calendar:** v1 imports an `.ics` **file** the user downloads from the school calendar
  (fetching a calendar URL from the browser is usually blocked by CORS). Later: URL import via a relay.
- **Later:** the robot also checks exam board spec pages and GOV.UK guidance and publishes "what changed"
  files; the app shows changes for approval, never applying them silently.

## 11. Version 1 scope

### Core app
1. **Setup wizard** (6 steps, all skippable, editable later): welcome (first name, role; plus "Restore from
   backup") → what you teach → specs (tick from available spec files) → classes and calendar (class codes,
   timetable grid with Week A/B, .ics file import) → make it yours (app preset + resource theme) → connect
   (AI providers with a "show me how to get a free key" guide, Outlook or Gmail, backup folder). Finish → Today.
2. **Today hub:** greeting, today's lessons with status, duties, to-dos, "stop working at" chip, quick links
   (Outlook web or Gmail, Google Classroom, Teams; open in a new tab), "what's changed" panel; widgets can be
   reordered and hidden.
3. **Planner:** week view (Week A/B aware), term dates, holidays, INSET, bank holidays; add lessons, tasks and
   deadlines; link resources to lessons. No lessons shown on holidays or INSET days.
4. **Library:** import a file or a **whole folder** of .pptx, .docx and .pdf (extract text and thumbnails);
   tags, class, topic, spec point; search; favourites; version history; duplicate detection.
5. **Themes:** engine, six presets, theme studio (§7).
6. **Presenter mode:**
   - Presenter view (laptop) shows current and next slide, notes, timer and tools; **pupil view** opens in a
     separate window.
   - Use the **Window Management API** (Chrome/Edge) when permitted to place the pupil view full screen on the
     second display; otherwise open it as a window the user drags to the board and presses F11.
   - Duplicate or single-screen mode: full-screen lesson, hideable toolbar, notes never shown.
   - The pupil view never shows menus, notes or app chrome. Show a one-time tip to turn on Windows
     "Do not disturb" while presenting (a web app can't silence system notifications).
   - Board tools: timer, random teams by number, "show me 3·2·1" mini-whiteboard screen, reveal answer.
7. **Exports:** slides to .pptx, worksheets to .docx and PDF, all using the chosen resource theme.
8. **PWA:** installable, offline, update prompt ("New version ready, reload").

### Starred features (build in this order)
1. **Emergency lesson button** (on Today and in presenter mode). Input: class and topic, pre-filled from the
   current timetable slot and planned lesson. Output in seconds: a **no-tech** 60-minute plan (do-now, main
   paired/group task, plenary) with teacher instructions and timings, shown on screen and exportable.
   **Must work offline:** a built-in bank of generic no-tech templates (card sort, diamond 9, think-pair-share,
   5-4-3-2-1 recall, quiz-quiz-trade, odd one out) filled with the topic's keywords; AI improves it when online.
2. **Whole-class feedback.** Input: class, assessment name, topic, common mistakes and strengths as short
   bullets (**no pupil names**). Output: a themed slide and sheet with what went well, misconceptions with
   corrections, a model answer, and 2–3 "fix it" tasks. Editable before export.
3. **Morning brief.** Shown as a **card at the top of Today the first time the app opens each school day**, plus
   a browser notification at the set time **if the app is open** (default 07:30, school days only, never in
   holidays): today's lessons, duties, anything not ready, deadlines in the next 3 days. Explain in Settings
   how to make the app open at sign-in if the browser offers it.
4. **End-of-day wrap-up.** At the "stop working" time on school days (card + notification if open): tomorrow's
   lessons and what's missing, a one-click "make it" for each, and a prompt to add "next time" notes for today.

### Not in version 1 (backlog, rough priority)
Desktop app via Tauri (built in GitHub Actions), lesson generator (full) and modernise-a-PowerPoint,
differentiation (EAL/SEN and stretch), questions and topic practice papers with mark schemes, smart starters,
board quiz with phone remote, spec tracker and scheme of work builder, cover work generator, out-of-office drafting,
class-level mark tracker, evidence portfolio, observation prep, workload tracker, wins folder, CPD log,
research nuggets, comment bank builder, exemplar bank, email templates, letter translation, meeting notes →
actions, policy finder, trip helper, entry screens, behaviour script cards, video → questions, resource
accessibility checker, subject packs (Computing first: Python challenges via Pyodide, OCR pseudocode converter,
trace tables, unplugged activities), print list, command bar, voice notes, phone layout, live sync, spec-change
robot, sharing (file export/import, department folder, community library), HoD overview, "describe a theme",
"feed one in".

## 12. Milestones and acceptance checks

One milestone per session or pull request. At the end of each: run tests, make sure the Pages build deploys,
summarise what changed in plain English, list assumptions, and tell the owner exactly what to click to check it
on the live site.

- **M0 Scaffold + deploy (done 2026-12):** Vite + React + TS app, PWA manifest, CI and Pages deploy workflows. ✅ when the
  live Pages URL shows a "Hello, Staffroom" page that installs as an app.
- **M1 Data + settings (done 2026-12):** Dexie schema and repositories, settings screen. ✅ when data survives closing the app.
- **M2 Theme engine (done 2026-12):** tokens as CSS variables, six presets with self-hosted fonts, live switching, contrast
  checker. ✅ when switching presets restyles everything and a grep finds no hard-coded colours in components.
- **M3 Backup + restore (done 2026-12)** to a chosen folder. ✅ when clearing site data then restoring brings everything back.
- **M4 Setup wizard (done 2026-12).** ✅ when a brand-new user reaches a populated Today screen.
- **M5 Planner + calendar (done 2026-12):** Week A/B timetable, .ics file import, update robot for bank holidays.
  ✅ when holidays and INSET show correctly with no lessons on them.
- **M6 Today hub (done 2026-12).** ✅ when everything on it comes from real data.
- **M7 Library + import (done 2026-12).** ✅ when importing a folder of 20 files works without freezing.
- **M8 AI layer (done 2026-12):** providers, fallback, sanitiser tests, JSON validation, cache. ✅ when a failing provider
  falls back automatically, and an offline device shows the friendly message.
- **M9 Exports + theme studio (done 2026-12).** ✅ when the same content exports in two presets and looks clearly different.
- **M10 Presenter mode (done 2026-12).** ✅ when tested with a second screen (Extend) and in duplicate mode, with nothing
  private visible on the pupil view.
- **M11 Emergency lesson (done 2026-12)** (offline first). ✅ when it works with wifi off.
- **M12 Whole-class feedback (done 2026-12).**
- **M13 Morning brief + end-of-day wrap-up (done 2026-12).** ✅ when they appear on school days only, at the right times.

## 13. UI and design guidelines

- Left sidebar navigation (option for top navigation), cards using token radius, roomy by default.
- Default type: Lexend; body 16px; captions 13px; never below 12px.
- Status always uses an icon, a word and colour together ("✓ Ready", "! Needs EAL version").
- Board views: very large type (questions 48px or more), 56px+ touch targets, high contrast.
- Empty states explain what to do next. Errors are friendly and say how to fix them.
- No emoji as icons; use the bundled line icon set.
- Plain, warm, short copy. No jargon.

## 14. How to work with me (the owner)

- I'm a teacher, not a developer, and I install nothing. You do all building and testing in your cloud session.
  At the end of each task, explain briefly in plain English what you did and how to check it on the live site.
- Work in **small, testable steps**: one milestone per pull request with a clear description. I merge it, and
  the site updates.
- Ask before: adding big dependencies, breaking changes to the data model, or anything touching the
  no-pupil-data, AI or no-secrets rules.
- Don't build backlog features unless I ask.
- Keep this file updated: add decisions to the log below.

## 15. Decisions log

- 2026-11: Personal use first; built so friends and colleagues can try it later (nothing hard-coded).
- 2026-11: Staff only. No pupil data. Board quiz uses teams on mini-whiteboards, not pupil devices.
- 2026-11: Backup (and later sync) through the user's own OneDrive or Google Drive folder.
- 2026-11: Only legal, credited images in generated resources.
- 2026-11: Board-safe presenting: nothing private on the pupil view.
- 2026-11: Version 1 = core app + emergency lesson, whole-class feedback, morning brief, end-of-day wrap-up.
  Evidence portfolio later.
- 2026-12: Repository is public; this file is kept free of personal details.
- 2026-11: **No-install route:** built with Claude Code on the web, public GitHub repo, hosted on GitHub Pages,
  installable web app for Chrome/Edge; often used on a school-managed laptop. Desktop app (Tauri) later,
  built in GitHub Actions.
- 2026-11: AI via user-supplied free keys (Gemini, Groq, OpenRouter) with fallback; freellmapi as an optional
  custom provider on the owner's own laptop.
- 2026-12: **M0 scaffold.** Vite 8 + React 19 + TypeScript 6.0 (pinned below 6.1 because typescript-eslint
  doesn't support TS 7 yet), Vitest, ESLint, vite-plugin-pwa. The web app manifest is generated at build time
  from `vite.config.ts` (so it gets the right base path) instead of a hand-written `public/manifest.webmanifest`.
  The PWA uses "prompt" mode: a "New version ready, reload" toast instead of silent updates.
  `BASE_PATH` env var sets the site path (`/staffroom/` on Pages, `/` locally and for Tauri later).
  Design tokens already live as CSS variables in `src/ui/tokens.css` (Calm preset values); M2 makes them themeable.
- 2026-12: **M1 data + settings.** Dexie schema v1 (`src/data/db.ts`) with all §6 tables; features use small
  repositories (`src/data/repositories.ts`), never Dexie directly. Settings is a single record (`id: "main"`);
  missing fields are filled from defaults on load, so adding a setting later needs no migration.
  Added `lessonLengthMinutes` (default 60) to settings. Zustand holds settings in memory.
  Navigation uses a tiny hash router (`#/settings`) so it works on GitHub Pages and offline with no extra dependency.
  A schema test fails if a table or index ever mentions pupils/students, as a guard for rule 1.
- 2026-12: **M2 theme engine (expanded at the owner's request).** 18 presets (the six from §7 plus Forest, Ocean,
  Sunset, High contrast, Easy reading, Soft pastel, Midnight, Slate, Chalkboard, Playful pop, Code club, Editorial),
  each tested to pass WCAG AA text contrast and a primary/accent lightness gap of 15+ L* (colour-blind safety).
  Preset JSON lives in `public/data/presets/` and is bundled at build time (`import.meta.glob`) so there is no
  loading flash and it works offline. 26 OFL fonts self-hosted via Fontsource (variable versions where available);
  only Latin font files are precached, other alphabets cached on first use. Users can also add any Google Font by name
  (fetched once, then runtime-cached by the service worker) or upload font files (stored in IndexedDB).
  "Make it yours" editor (live preview, save as own theme, export/import `.staffroom-theme`) covers every app token;
  the fuller theme studio with slide/worksheet previews is still M9. Theme schema gained `textSize`, shadow styles
  (none/soft/strong/block), heading styles (numbered-dot/underline/plain) and background decoration (rings/dots/none).
  Dexie v2 adds `themes` and `fonts` tables; settings gained `extraGoogleFonts`. The applied theme's CSS variables are
  cached in localStorage so the app starts in the right look.
- 2026-12: **Working style change:** the owner prefers several milestones per pull request (one commit per
  milestone). M3–M6 were delivered together.
- 2026-12: **M3 backup.** `src/sync/`: backups are an allow-list of tables (`BACKUP_TABLES` + blob tables `files`,
  `fonts`); the `meta` table (device-only: folder handle, last backup time) and future AI keys are never included.
  Folder layout: `staffroom-backup-YYYY-MM-DD.json` (one per day, newest 14 kept) + `files/<table>-<id>` blobs
  written once and pruned when no kept backup uses them. Single-file download (blobs embedded as data URLs) for
  browsers without `showDirectoryPicker`. Auto-backup on first open each day when the browser still grants
  permission; otherwise a one-click banner. Restore replaces all backed-up tables and reloads.
- 2026-12: **M5 planner.** Dates are local `YYYY-MM-DD` strings (`src/features/planner/dates.ts`). Week A/B counts
  calendar weeks from `weekAStartDate`; optional `weekABSkipsHolidays` stops weeks with no school days from
  advancing the rotation. No lessons on weekends, bank holidays, or `holiday`/`inset` calendar events. Periods
  (including breaks) live in `settings.periods`. `.ics` import guesses each event's kind from its title and the user
  confirms before saving; repeating events are taken at their first date only. Class colours use the Okabe–Ito
  palette and are always shown with the class code. Bank holidays: `update-data.yml` (weekly, Mondays) commits
  `public/data/bank-holidays.json` + `data-updated.json` and calls `deploy.yml` (now also `workflow_call`, checks out
  `main`, and refreshes bank holidays at build time as well).
- 2026-12: **M6 Today.** Widgets: lessons, duties, to-dos, coming up (7 days), quick links, what's new
  (`src/app/changelog.ts`, shown since `settings.lastSeenVersion`). Layout saved in `settings.todayWidgets`.
  `settingsStore.update()` now applies changes immediately, then saves.
- 2026-12: **M4 setup.** Route `#/setup`; brand-new users (no saved settings) are sent there automatically. Six
  skippable steps reuse the real editors (classes, timetable, calendar import, theme gallery, backup panel).
  Spec list reads `public/data/specs/index.json` (empty until the owner adds official spec files).
- 2026-12: **M7–M13 delivered together** (version 0.9.0). Order built: M9, M8, M7, M10, M11, M12, M13.
- 2026-12: **Content model** (`src/data/content.ts`): everything Staffroom makes is `MadeContent` (slides + sheet +
  the editor's `input`); imports are `ImportedContent` (file id, thumbnail id, text per page, SHA-256 hash). One set of
  views (`src/ui/ContentViews.tsx`) renders slides/sheets in any theme for previews, the board and printing.
- 2026-12: **Exports** (`src/export/`): PptxGenJS and docx are lazy-loaded; PDF = print window showing only the sheet
  (printed from the app page, so self-hosted fonts are already loaded). Office files name the theme font; if it isn't
  installed, Office substitutes. Slide answers (`reveal`) go on a following slide in .pptx.
- 2026-12: **AI** (`src/ai/`): `askAi()` → `generate()` always runs `sanitiseForAI()` first (per-task field
  allow-list; strips the user's class codes, first name, emails, links, phone numbers). Whole-class feedback sends the
  mistake/strength bullet points as subject text (they describe misconceptions, never pupils), with a "never type
  names" warning. **Owner to confirm this is OK under rule 2.** Providers + keys live in the device-only `aiProviders`
  table (not in settings, which is backed up). Preset model names are editable defaults; CORS for each preset is
  untested from the build environment, so Settings has a Test button.
- 2026-12: **Library**: imports run one file at a time with a yield between files (no freezing); duplicates skipped
  by hash; re-importing a changed file with the same name and folder makes a new version (old one restorable); folder
  names become tags; PDFs read with pdf.js (worker bundled); first 60 PDF pages indexed.
- 2026-12: **Presenter**: the pupil view (`#/board`) renders only `BoardState`, built by `boardState()`, which strips
  notes and only includes an answer once revealed. Sync via BroadcastChannel. Window Management API places the pupil
  window on the second screen when permitted.
- 2026-12: **Brief/wrap-up**: cards and notifications on school days only; notifications fire within 30 minutes after
  the set time, once a day, only while the app is open. Dismissed/notified dates live in `meta`.
- 2026-12: **Specs in the app + Create from spec** (v0.10.0, owner asked for "general content from the spec").
  Rule 4 updated: besides bundled `public/data/specs/*.json`, users add specs on the Specifications page by uploading
  the official PDF/Word file or pasting text; `parseSpecText()` keeps the document's own references and wording
  (1, 1.1, 1.1.1, 3.1a, (a)…; later duplicates win, e.g. contents list then content), and the user reviews/edits before
  saving. Stored in the `specs` table (Dexie v5, included in backups); shareable as `.json`. Classes have `specId`;
  lessons and resources store spec point ids as `"<specId>:<ref>"`. `#/create` makes lesson / worksheet / quiz /
  starter / homework / knowledge organiser at standard, easy-language (EAL/SEN) or stretch level. AI task
  `spec-content` sends only qualification name, chosen point wording, the options and an optional subject "focus"
  (sanitised); one JSON schema (`Generated`) for every kind, turned into slides + sheet. Without AI, "Make an
  outline" builds a structure using only the spec wording plus fixed scaffolding (tested to contain nothing else).
- 2026-12: **Week names and "which week is it?"** Schools say Week 1/2, A/B or their own names, so
  `settings.weekLabels` ({A, B}, presets "1/2" and "A/B" or custom) is used for every label via `weekName()`;
  internally weeks stay `'A' | 'B'`. Instead of asking for "a date in Week A", the Week pattern card asks "Which week is
  it this week?" and `referenceFor()` works out `weekAStartDate` (respecting "holiday weeks don't count"). The
  timetable grid opens on the current week (either week can be filled first) and can copy one week to the other.
  Week settings live only on the Timetable page (Settings links there) and Settings' Save no longer touches them.
- 2026-12: **Curriculum, assessments and search** (v0.11.0, owner asked to combine spec features and for test/data
  analysis). Owner decisions: results enter either as typed class averages or "paste, then forget" (`summarisePaste()`
  ignores text columns, returns only per-column averages and a row count; the textarea is cleared at once); AI
  strategies may see class percentages per spec point/skill plus spec wording (`assessment-strategies` task);
  feedback AI stays as is. Dexie v6: `assessments`, `classResults` (schema test pins its fields to class-level ones),
  `schemes`, all backed up. `#/curriculum` merges Specifications (tab) and Create (opened from "Make" buttons) with
  coverage per class (lesson spec tags: taught = past date or status taught; headings roll up from leaves), test
  strength per point (`latestStrength`) and a scheme-of-work editor (suggest = leaves in spec order over six half
  terms; Planner's lesson dialog suggests `nextInScheme`). `#/assess`: question maps (marks, spec refs, skill),
  results entry, analysis (by question/spec point/skill; marks split evenly across a question's refs; bands ≥70
  secure, ≥40 developing, else gap, always with ✓ ○ ! words), built-in strategies by skill and band, follow-ups.
  `#/report`: class-level meeting report (overview, per-class charts, strengths, gaps, next steps). New content
  block `chart` (SVG on screen/print, real chart in .pptx, table in .docx). Sidebar grouped (Plan/Teach/You); Ctrl+K
  command palette searches pages, classes, spec points, resources and tests.
