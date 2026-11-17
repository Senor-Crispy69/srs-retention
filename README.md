# Recall — knowledge, retained.

A zero-backend spaced repetition studio. React, TypeScript, Vite, Tailwind, Lucide, KaTeX, and Markdown; all application data lives in a single versioned localStorage snapshot.

## Run

```bash
npm install -y
npm run dev
```

Dependencies are already available in this workspace, so `npm run dev` can be run directly in your Terminal. Node 22 LTS is recommended.

```bash
npm test
npm run build
npm run preview
```

The production build is in `dist/`. Serve it from any static HTTPS host. There is no backend, account, environment variable, external font, or third-party asset request required at runtime. Use a local web server rather than opening `index.html` as a file. A stable origin is necessary to retain the same browser storage.

## Modules

- `src/types/srs.ts`: shared contract.
- `src/engine/`: deterministic scheduling and strict backup/delimited validation.
- `src/store/useSRSStore.ts`: external React store, atomic snapshot persistence, CRUD, review/undo, merging imports, and telemetry.
- `src/data/seed.ts`: sixteen rich cards in two starter decks.
- `src/utils/parser.ts`: escaped Markdown, KaTeX, cloze/blur rendering, allowlisted DOM sanitization.
- `src/components/stage/`: fixed-layout review faces and grading controls.
- `src/components/editor/`: rapid entry and live preview.
- `src/components/dashboard/`, `telemetry/`, `layout/`: library, imports, analytics, and accessible dialogs.

## Scheduling

`calculateNextReview(card, grade, reviewedAt = card.nextReviewDate)` is pure: identical inputs yield identical outputs, and the input is never mutated. The store passes the actual review timestamp explicitly. The two-argument function anchors calculations to the input card's scheduled timestamp, preserving determinism.

Again resets repetitions and schedules a 10-minute learning step. Successful initial reviews graduate to one day (Hard/Good) or four days (Easy). A second Good review graduates to six days. Subsequent intervals use the ease factor (minimum 1.3), with Hard and Easy multipliers. Boxes derive from intervals: New/relearning, Learning (<3 days), Review (<14), Consolidated (<30), Mastered (30+).

Sessions snapshot the current due queue. Again cards return to the global queue after ten minutes rather than immediately duplicating inside the same session. The progress bar tracks the current session. Undo is restricted to this session’s most recent log and restores all five scheduling fields. Retention measures successful grades (Hard/Good/Easy) divided by all recorded reviews; it is a practice metric rather than a prediction of recall probability.

## Keyboard

- Space / Enter: reveal answer.
- 1–4: Again / Hard / Good / Easy, only after reveal.
- Z: undo the previous review in the active session.
- E: edit the active card.
- Escape: exit review or close the active dialog.
- Cmd/Ctrl+Enter: save card; new-card mode stays open for rapid entry.
- `/`: search the library. `?`: shortcut help.

Native button keyboard activation is preserved. Global study shortcuts are ignored inside inputs, textareas, selects, editable content, and modal dialogs. Reduced-motion preferences are respected.

## Persistence and portability

A successful mutation writes one complete JSON snapshot before notifying subscribers. If a write fails, in-memory data is not advanced. Invalid stored data is preserved for recovery rather than silently overwritten with seed data. Import/export provides a raw recovery download and an explicit reset.

JSON imports validate all deck/card/review references and schedules before modifying anything. Imports merge as new decks with fresh IDs, preserving existing data. CSV/TSV imports require exactly two columns, front and back; an optional `front,back` or `question,answer` header is recognized. Quoted commas, escaped quotes, and multiline values are supported. Import files are limited to 10 MB in the UI.

Storage is local to the browser and origin. Export backups regularly; clearing site data removes the library. Keep editing in one tab at a time to avoid conflicting simultaneous writes. Other tabs receive storage notifications.

## Verification

The TypeScript check and production build pass. Scheduling, data validation, and delimited import regression tests pass. The workspace sandbox denies listening on a localhost port (`EPERM`), so interactive browser verification could not run here. Launch `npm run dev` from your own Terminal for the live application.

## Dependency availability

The npm registry was unreachable from the sandbox during creation. The verified build uses locally available copies of the declared libraries; KaTeX 0.16.22 and its font assets are bundled with the output. On a network-enabled machine, `npm install -y` installs the declared packages normally.
