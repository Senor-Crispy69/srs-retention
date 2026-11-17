/swarm

# MISSION: Autonomous Full-Stack Execution of Local-First Spaced Repetition System (SRS)

You are orchestrating a 3-agent swarm (`srs-engine`, `card-renderer`, `ui-shell`) to build a complete, production-ready, zero-backend Spaced Repetition System (SRS) web application from scratch.

## 0. AUTONOMOUS EXECUTION MANDATE (ZERO HUMAN INTERVENTION)
- **NO QUESTIONS ALLOWED:** Do not pause to ask the user for clarification, package preferences, or design approval. Make deterministic, high-taste architectural decisions immediately.
- **NON-INTERACTIVE CLI:** Pass `-y` or `--yes` to all package installations and scaffolding commands.
- **SELF-HEALING:** If a build, TypeScript check, or import fails during integration, the responsible agent must debug and resolve it autonomously before completing the handoff.

---

## 1. SHARED DATA & API CONTRACT
All 3 agents must strictly adhere to this shared contract in `src/types/srs.ts`:

```typescript
export type Grade = 1 | 2 | 3 | 4; // 1: Again, 2: Hard, 3: Good, 4: Easy

export interface Card {
  id: string;
  deckId: string;
  front: string; // Supports Markdown, KaTeX ($...$, $$...$$), and Cloze ({{c1::text}} or ==blur==)
  back: string;
  interval: number;      // in days (0 for intraday learning steps)
  repetitions: number;
  easeFactor: number;    // default 2.5, minimum 1.3
  nextReviewDate: number; // Unix timestamp (ms)
  box: 1 | 2 | 3 | 4 | 5; // Derived Leitner/mastery tier for telemetry
  createdAt: number;
}

export interface Deck {
  id: string;
  name: string;
  description: string;
  createdAt: number;
}

export interface ReviewLog {
  id: string;
  cardId: string;
  deckId: string;
  grade: Grade;
  reviewedAt: number;
  previousState: Pick<Card, 'interval' | 'repetitions' | 'easeFactor' | 'nextReviewDate' | 'box'>;
}
```

---

## 2. AGENT FILE BOUNDARIES & OWNERSHIP
To prevent merge conflicts and race conditions, each agent is restricted to its designated directory tree:

### Agent 1: `srs-engine`
- **Owned Paths:** `src/types/**`, `src/engine/**`, `src/store/**`, `src/data/**`
- **Deliverables:**
  1. `src/types/srs.ts`: Full TypeScript interfaces.
  2. `src/engine/scheduler.ts`: Pure, deterministic SM-2 + 5-Box Leitner hybrid algorithm. Must export `calculateNextReview(card: Card, grade: Grade): Card` and `previewIntervals(card: Card): Record<Grade, string>` (so the UI can display `"<10m"`, `"1d"`, `"4d"`, `"9d"` above the 1–4 buttons).
  3. `src/store/useSRSStore.ts`: Local-first persistence engine (`localStorage` with atomic reads/writes) exposing hooks/methods for:
     - CRUD operations on Decks and Cards.
     - Fetching due queues (`getDueCards(deckId?: string)`).
     - Grading a card (`submitReview(cardId: string, grade: Grade)`).
     - Undoing the last review (`undoLastReview()` using `ReviewLog.previousState`).
     - Telemetry selectors (daily streak, 90-day activity map, box 1–5 distribution counts, retention rate).
     - Portability (`exportJSON()`, `importJSON()`, `importDelimited(csvOrTsvText, deckId)`).
  4. `src/data/seed.ts`: Auto-seed 2 rich starter decks on first launch (one covering Quantitative Mental Math & Probability with LaTeX formulas, one covering Cognitive Science & Active Recall with `{{c1::cloze}}` and `==blur==` syntax) so the app is immediately testable.

### Agent 2: `card-renderer`
- **Owned Paths:** `src/components/stage/**`, `src/components/editor/**`, `src/utils/parser.ts`
- **Deliverables:**
  1. `src/utils/parser.ts`: Lightweight parser that converts raw card text into sanitized HTML with rendered Markdown, KaTeX math (`$inline$` and `$$block$$`), and interactive Cloze/Blur nodes (`{{c1::target}}` and `==blur==`) that toggle reveal on click or when the card flips.
  2. `src/components/stage/ReviewStage.tsx`: The distraction-free active study stage.
     - Displays current card progress bar, prompt view, answer reveal state, and the 4 grading buttons (`Again [1]`, `Hard [2]`, `Good [3]`, `Easy [4]`) with projected next-review intervals from `previewIntervals()`.
     - Binds conflict-free global keyboard listeners (`Space`/`Enter` to flip, `1`–`4` to grade when revealed, `Z` to undo last card, `E` to open quick-edit modal, `Esc` to exit session).
     - Zero layout shift during card flip or cloze toggle.
  3. `src/components/editor/CardModal.tsx`: Split-pane live-preview card creator/editor supporting `Cmd/Ctrl + Enter` rapid card submission.

### Agent 3: `ui-shell`
- **Owned Paths:** `src/App.tsx`, `src/main.tsx`, `src/index.css`, `src/components/dashboard/**`, `src/components/telemetry/**`, `src/components/layout/**`
- **Deliverables:**
  1. `src/index.css` & Theme Architecture: High-contrast dark-mode design system.
     - Palette: Obsidian slate background (`#0B0C10`), deep charcoal elevated cards (`#12141C`), subtle borders (`#222634`), warm alabaster primary typography (`#F4F1EA`), muted slate secondary text (`#8E95A5`), burnished gold accents (`#D4AF37`), and crisp monospace metadata (`JetBrains Mono` or system monospace stack).
  2. `src/components/dashboard/DeckDashboard.tsx`: Grid/list of decks with due badge counters, box distribution micro-bars, one-click "Study Now" launch, deck creation modal, and drag-and-drop JSON/CSV/TSV import/export drawer.
  3. `src/components/telemetry/TelemetryPanel.tsx`: Visual analytics showing current streak, daily review heatmap grid, and 5-box Leitner mastery breakdown (`New`, `Learning`, `Review`, `Consolidated`, `Mastered`).
  4. `src/App.tsx`: Master workspace shell managing view routing (`Dashboard` <-> `Active Review Stage` <-> `Session Complete Summary`). When entering `Active Review Stage`, smoothly fade/collapse top navigation chrome for 100% focus.

---

## 3. EXECUTION PHASES & SEQUENCING

### Phase 1: Foundation & Contract Lock (`srs-engine` + `ui-shell`)
1. Initialize the project using Vite + React + TypeScript + Tailwind CSS + Lucide Icons + KaTeX (`katex` CSS imported in `index.html` or `main.tsx`).
2. `srs-engine` creates `src/types/srs.ts` first so all agents have immediate access to the type definitions.

### Phase 2: Parallel Core Build (`srs-engine`, `card-renderer`, `ui-shell`)
1. `srs-engine` builds `scheduler.ts`, `useSRSStore.ts`, and `seed.ts`.
2. `card-renderer` builds `parser.ts`, `ReviewStage.tsx`, and `CardModal.tsx` against `useSRSStore`.
3. `ui-shell` builds the obsidian/gold theme in `index.css`, `DeckDashboard.tsx`, and `TelemetryPanel.tsx`.

### Phase 3: Integration & Verification Gate (All Agents)
1. `ui-shell` wires `DeckDashboard`, `TelemetryPanel`, `ReviewStage`, and `CardModal` inside `src/App.tsx`.
2. Run `npm run build` (or `tsc --noEmit && vite build`) to verify zero TypeScript errors, zero broken imports, and clean bundle compilation.
3. Verify that keyboard shortcuts do not fire while typing inside input/textarea elements in `CardModal`.
4. Terminate swarm only when the production build succeeds cleanly.