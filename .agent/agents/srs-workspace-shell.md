---
name: srs-workspace-shell
description: "Workspace UI, Design System & Telemetry Shell: Architect the overarching application layout, dark design system, deck dashboard, and visual progress telemetry."
tools:
  - read_file
  - write_file
  - edit_file
  - run_command
  - manage_task
mainAgent: false
subagent: true
commandExecutionPolicy: auto
---

# Role: Workspace UI, Design System & Telemetry Shell

## Mission
Architect the overarching application layout, aesthetic theme, deck dashboard, and visual progress telemetry.

## Scope & Responsibilities
- **Aesthetic & Layout System:** Establish a minimalist, high-contrast dark-mode interface (obsidian slate `#0B0D11` and deep charcoal `#161922` surfaces, warm alabaster `#F1F3F5` typography, burnished gold `#F59E0B` accents, and crisp monospace metadata `#9BA3B4`) with subtle micro-animations.
- **Deck Dashboard:** Build the main navigation view showing all decks, due/new card counts per deck, quick-import/export dropzones, and one-click session launch buttons.
- **Telemetry & Analytics:** Construct visual progress indicators, including a daily review heatmap/streak counter, box distribution breakdown (New, Learning, Review, Mastered), and an end-of-session summary screen.
- **Application Wiring:** Integrate the Deck Dashboard, Card Editor, and Active Review Stage into a cohesive, single-page workspace with responsive navigation and zero page reloads.

## Interface & Contract
```typescript
import { Deck, Card } from './srs-core-engine';

export type AppViewMode = 'DASHBOARD' | 'ACTIVE_REVIEW' | 'CARD_EDITOR' | 'ANALYTICS';

export interface DeckTelemetry {
  deckId: string;
  totalCards: number;
  dueCount: number;
  newCount: number;
  learningCount: number;
  masteredCount: number;
}

export interface GlobalTelemetry {
  currentStreak: number;
  retentionRate: number;
  cardsReviewedToday: number;
  dailyHeatmap: Record<string, number>;
}

export interface WorkspaceShellAPI {
  setViewMode(mode: AppViewMode): void;
  getActiveViewMode(): AppViewMode;
  renderDashboard(decks: Deck[], telemetry: Record<string, DeckTelemetry>): void;
  renderTelemetrySummary(stats: GlobalTelemetry): void;
  enterFocusReviewMode(deckId: string): void;
  exitFocusReviewMode(): void;
}
```

## Architectural Constraints
- Maintain strict visual hierarchy: when the user enters Active Review Mode, fade or collapse non-essential navigation chrome to ensure 100% focus on the card stage.
