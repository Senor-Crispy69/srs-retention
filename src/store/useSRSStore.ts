import { useSyncExternalStore } from 'react';
import type { Card, Deck, Grade, ReviewLog, SRSData } from '../types/srs';
import { calculateNextReview } from '../engine/scheduler';
import { parseDelimited, validateData } from '../engine/portability';
import { createSeed, isMockCard, isMockDeck } from '../data/seed';

const KEY = 'recall-studio-v1';
const DAY_MS = 86400000;
const EMPTY_DATA: SRSData = { version: 1, decks: [], cards: [], reviews: [] };

let warning = '';
let writable = true;

function isUntouchedSeed(parsed: SRSData): boolean {
  if (parsed.reviews.length > 0 || parsed.decks.length !== 2 || parsed.cards.length !== 16) {
    return false;
  }
  const deckIds = parsed.decks.map((d) => d.id).sort().join(',');
  if (deckIds !== 'cognition,quant') return false;
  return parsed.cards.every(
    (c, idx) => c.id === `seed-${idx}` && c.repetitions === 0 && c.interval === 0 && c.box === 1
  );
}

function load(): SRSData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return EMPTY_DATA;
    const validated = validateData(JSON.parse(raw));
    if (isUntouchedSeed(validated)) {
      return EMPTY_DATA;
    }
    return validated;
  } catch {
    warning = 'Saved data could not be loaded. Export the recovery file before replacing it.';
    writable = false;
    return EMPTY_DATA;
  }
}

let data = load();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((f) => f());

function commit(next: SRSData) {
  if (!writable) throw new Error('Recover or reset damaged storage in Import & export first.');
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    throw new Error(
      'Storage is full or unavailable. Export a backup and free browser storage. Your last saved data is unchanged.'
    );
  }
  data = next;
  warning = '';
  emit();
}

if (writable) {
  try {
    const existing = localStorage.getItem(KEY);
    if (!existing) {
      localStorage.setItem(KEY, JSON.stringify(data));
    } else if (data.decks.length === 0 && data.cards.length === 0 && data.reviews.length === 0) {
      const parsed = validateData(JSON.parse(existing));
      if (isUntouchedSeed(parsed)) {
        localStorage.setItem(KEY, JSON.stringify(EMPTY_DATA));
      }
    }
  } catch {
    warning = 'Storage unavailable. Changes cannot be saved until browser storage is enabled.';
  }
}

window.addEventListener('storage', (event) => {
  if (event.key !== KEY) return;
  try {
    data = event.newValue ? validateData(JSON.parse(event.newValue)) : EMPTY_DATA;
    warning = '';
    writable = true;
    emit();
  } catch {
    warning = 'Another tab wrote an invalid backup. Reload after recovering your data.';
    writable = false;
    emit();
  }
});

const id = () => crypto.randomUUID();
const makeCard = (deckId: string, front: string, back: string): Card => ({
  id: id(),
  deckId,
  front: front.trim(),
  back,
  interval: 0,
  repetitions: 0,
  easeFactor: 2.5,
  nextReviewDate: Date.now(),
  box: 1,
  createdAt: Date.now(),
});

export const srsStore = {
  getSnapshot: () => data,
  getWarning: () => warning,
  subscribe: (fn: () => void) => {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  createDeck(name: string, description = '') {
    if (!name.trim()) throw new Error('Give your deck a name.');
    const deck: Deck = { id: id(), name: name.trim(), description: description.trim(), createdAt: Date.now() };
    commit({ ...data, decks: [...data.decks, deck] });
    return deck;
  },
  updateDeck(deckId: string, name: string, description: string) {
    if (!name.trim()) throw new Error('Deck name is required.');
    commit({
      ...data,
      decks: data.decks.map((d) =>
        d.id === deckId ? { ...d, name: name.trim(), description: description.trim() } : d
      ),
    });
  },
  deleteDeck(deckId: string) {
    commit({
      ...data,
      decks: data.decks.filter((d) => d.id !== deckId),
      cards: data.cards.filter((c) => c.deckId !== deckId),
      reviews: data.reviews.filter((r) => r.deckId !== deckId),
    });
  },
  createCard(deckId: string, front: string, back: string) {
    if (!front.trim() || !data.decks.some((d) => d.id === deckId)) {
      throw new Error('A deck and prompt are required.');
    }
    const c = makeCard(deckId, front, back);
    commit({ ...data, cards: [...data.cards, c] });
    return c;
  },
  updateCard(cardId: string, front: string, back: string) {
    if (!front.trim()) throw new Error('A prompt is required.');
    commit({
      ...data,
      cards: data.cards.map((c) => (c.id === cardId ? { ...c, front: front.trim(), back } : c)),
    });
  },
  deleteCard(cardId: string) {
    commit({
      ...data,
      cards: data.cards.filter((c) => c.id !== cardId),
      reviews: data.reviews.filter((r) => r.cardId !== cardId),
    });
  },
  getDueCards(deckId?: string) {
    const now = Date.now();
    return data.cards
      .filter((c) => (!deckId || c.deckId === deckId) && c.nextReviewDate <= now)
      .sort((a, b) => a.nextReviewDate - b.nextReviewDate || a.createdAt - b.createdAt || a.id.localeCompare(b.id));
  },
  submitReview(cardId: string, grade: Grade) {
    const current = data.cards.find((c) => c.id === cardId);
    if (!current) throw new Error('Card no longer exists.');
    const now = Date.now();
    const next = calculateNextReview(current, grade, now);
    const { interval, repetitions, easeFactor, nextReviewDate, box } = current;
    const log: ReviewLog = {
      id: id(),
      cardId,
      deckId: current.deckId,
      grade,
      reviewedAt: now,
      previousState: { interval, repetitions, easeFactor, nextReviewDate, box },
    };
    commit({
      ...data,
      cards: data.cards.map((c) => (c.id === cardId ? next : c)),
      reviews: [...data.reviews, log],
    });
    return log;
  },
  undoLastReview(expectedId?: string) {
    const last = data.reviews.at(-1);
    if (!last || (expectedId && last.id !== expectedId)) return null;
    commit({
      ...data,
      cards: data.cards.map((c) => (c.id === last.cardId ? { ...c, ...last.previousState } : c)),
      reviews: data.reviews.slice(0, -1),
    });
    return last;
  },
  exportJSON: () => JSON.stringify(data, null, 2),
  recoveryJSON: () => localStorage.getItem(KEY) ?? '{}',
  resetStorage() {
    localStorage.removeItem(KEY);
    writable = true;
    commit(EMPTY_DATA);
  },
  clearLibrary() {
    writable = true;
    commit(EMPTY_DATA);
  },
  purgeMockData() {
    const removedDeckIds = new Set(data.decks.filter(isMockDeck).map((d) => d.id));
    const removedCardIds = new Set(
      data.cards.filter((c) => isMockCard(c) || removedDeckIds.has(c.deckId)).map((c) => c.id)
    );
    const nextDecks = data.decks.filter((d) => !removedDeckIds.has(d.id));
    const nextCards = data.cards.filter((c) => !removedCardIds.has(c.id));
    const nextReviews = data.reviews.filter(
      (r) => !removedDeckIds.has(r.deckId) && !removedCardIds.has(r.cardId)
    );
    const decksRemoved = data.decks.length - nextDecks.length;
    const cardsRemoved = data.cards.length - nextCards.length;
    const reviewsRemoved = data.reviews.length - nextReviews.length;

    if (decksRemoved > 0 || cardsRemoved > 0 || reviewsRemoved > 0) {
      commit({
        version: 1,
        decks: nextDecks,
        cards: nextCards,
        reviews: nextReviews,
      });
    }
    return { decksRemoved, cardsRemoved, reviewsRemoved };
  },
  mergeFromCloud(cloud: SRSData) {
    const cleanLocalDecks = data.decks.filter((d) => !isMockDeck(d));
    const cleanLocalDeckIds = new Set(cleanLocalDecks.map((d) => d.id));
    const cleanLocalCards = data.cards.filter(
      (c) => !isMockCard(c) && cleanLocalDeckIds.has(c.deckId)
    );
    const cleanLocalCardIds = new Set(cleanLocalCards.map((c) => c.id));
    const cleanLocalReviews = data.reviews.filter(
      (r) => cleanLocalDeckIds.has(r.deckId) && cleanLocalCardIds.has(r.cardId)
    );

    const deckMap = new Map<string, Deck>();
    cloud.decks.filter((d) => !isMockDeck(d)).forEach((d) => deckMap.set(d.id, d));
    cleanLocalDecks.forEach((d) => {
      if (!deckMap.has(d.id)) deckMap.set(d.id, d);
    });

    const cardMap = new Map<string, Card>();
    cloud.cards.filter((c) => !isMockCard(c) && deckMap.has(c.deckId)).forEach((c) => cardMap.set(c.id, c));
    cleanLocalCards.forEach((c) => {
      const existing = cardMap.get(c.id);
      if (!existing || c.repetitions > existing.repetitions || c.nextReviewDate > existing.nextReviewDate) {
        cardMap.set(c.id, c);
      }
    });

    const reviewMap = new Map<string, ReviewLog>();
    cloud.reviews
      .filter((r) => deckMap.has(r.deckId) && cardMap.has(r.cardId))
      .forEach((r) => reviewMap.set(r.id, r));
    cleanLocalReviews.forEach((r) => {
      if (!reviewMap.has(r.id)) reviewMap.set(r.id, r);
    });

    commit({
      version: 1,
      decks: Array.from(deckMap.values()),
      cards: Array.from(cardMap.values()),
      reviews: Array.from(reviewMap.values()).sort((a, b) => a.reviewedAt - b.reviewedAt),
    });
  },
  loadStarterDecks() {
    const seed = createSeed(Date.now());
    const existingDeckIds = new Set(data.decks.map((d) => d.id));
    const newDecks = seed.decks.filter((d) => !existingDeckIds.has(d.id));
    const newCards = seed.cards.filter((c) => newDecks.some((d) => d.id === c.deckId));
    if (!newDecks.length) return 0;
    commit({
      version: 1,
      decks: [...data.decks, ...newDecks],
      cards: [...data.cards, ...newCards],
      reviews: data.reviews,
    });
    return newCards.length;
  },
  importJSON(source: string) {
    const incoming = validateData(JSON.parse(source));
    const mapDeck = new Map(incoming.decks.map((d) => [d.id, id()]));
    const mapCard = new Map(incoming.cards.map((c) => [c.id, id()]));
    commit({
      version: 1,
      decks: [...data.decks, ...incoming.decks.map((d) => ({ ...d, id: mapDeck.get(d.id)! }))],
      cards: [
        ...data.cards,
        ...incoming.cards.map((c) => ({ ...c, id: mapCard.get(c.id)!, deckId: mapDeck.get(c.deckId)! })),
      ],
      reviews: [
        ...data.reviews,
        ...incoming.reviews.map((r) => ({
          ...r,
          id: id(),
          cardId: mapCard.get(r.cardId)!,
          deckId: mapDeck.get(r.deckId)!,
        })),
      ].sort((a, b) => a.reviewedAt - b.reviewedAt),
    });
    return incoming.cards.length;
  },
  importDelimited(source: string, deckId: string) {
    if (!data.decks.some((d) => d.id === deckId)) throw new Error('Choose a destination deck.');
    const rows = parseDelimited(source);
    commit({
      ...data,
      cards: [...data.cards, ...rows.map(([front, back]) => makeCard(deckId, front, back))],
    });
    return rows.length;
  },
  importDelimitedIntoNewDeck(source: string, deckName: string) {
    if (!deckName.trim()) throw new Error('Give the new deck a name.');
    const rows = parseDelimited(source);
    const deck: Deck = { id: id(), name: deckName.trim(), description: 'Imported collection', createdAt: Date.now() };
    commit({
      ...data,
      decks: [...data.decks, deck],
      cards: [...data.cards, ...rows.map(([front, back]) => makeCard(deck.id, front, back))],
    });
    return { count: rows.length, deck };
  },
  ingestGeneratedDeck(
    payload: { deck_name: string; cards: Array<{ front: string; back: string; tags?: string[] }> },
    targetDeckId?: string
  ) {
    const cleanTitle = (payload.deck_name || 'Study Deck').trim().slice(0, 120) || 'Study Deck';
    const validCards = payload.cards.filter((c) => typeof c.front === 'string' && c.front.trim());
    if (!validCards.length) throw new Error('No valid cards returned by AI generator.');

    let activeDeck = targetDeckId ? data.decks.find((d) => d.id === targetDeckId) : undefined;
    let nextDecks = data.decks;

    if (activeDeck) {
      if (!targetDeckId || activeDeck.name === 'Study Deck') {
        activeDeck = { ...activeDeck, name: cleanTitle };
        nextDecks = data.decks.map((d) => (d.id === activeDeck!.id ? activeDeck! : d));
      }
    } else {
      activeDeck = {
        id: id(),
        name: cleanTitle,
        description: 'Generated from study notes via Recall AI.',
        createdAt: Date.now(),
      };
      nextDecks = [...data.decks, activeDeck];
    }

    const createdCards = validCards.map((c) => makeCard(activeDeck!.id, c.front, c.back ?? ''));
    commit({
      ...data,
      decks: nextDecks,
      cards: [...data.cards, ...createdCards],
    });
    return { deck: activeDeck, addedCount: createdCards.length };
  },
};

export function useSRSStore() {
  const state = useSyncExternalStore(srsStore.subscribe, srsStore.getSnapshot);
  return { ...state, ...srsStore, warning: srsStore.getWarning() };
}

export const dayKey = (date: Date | number) => {
  const d = new Date(date);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
};

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function computeStreaks(reviews: ReviewLog[], now: Date): { currentStreak: number; longestStreak: number } {
  if (!reviews.length) return { currentStreak: 0, longestStreak: 0 };
  const daysSet = new Set(reviews.map((r) => dayKey(r.reviewedAt)));

  const cursor = startOfDay(now);
  if (!daysSet.has(dayKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  let currentStreak = 0;
  while (daysSet.has(dayKey(cursor))) {
    currentStreak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  const sortedDayStamps = Array.from(daysSet)
    .map((key) => {
      const [y, m, d] = key.split('-').map(Number);
      return new Date(y, m - 1, d).getTime();
    })
    .sort((a, b) => a - b);

  let longestStreak = 0;
  let run = 0;
  let prev: number | null = null;
  for (const stamp of sortedDayStamps) {
    if (prev !== null && Math.round((stamp - prev) / DAY_MS) === 1) {
      run++;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prev = stamp;
  }

  return { currentStreak, longestStreak };
}

export function getTelemetry(state = data, now = new Date()) {
  const counts = new Map<string, number>();
  const passes = new Map<string, number>();
  state.reviews.forEach((r) => {
    const key = dayKey(r.reviewedAt);
    counts.set(key, (counts.get(key) ?? 0) + 1);
    if (r.grade > 1) passes.set(key, (passes.get(key) ?? 0) + 1);
  });

  const { currentStreak, longestStreak } = computeStreaks(state.reviews, now);

  const activity = Array.from({ length: 90 }, (_, i) => {
    const d = new Date(now);
    d.setDate(d.getDate() - 89 + i);
    const key = dayKey(d);
    const count = counts.get(key) ?? 0;
    const passCount = passes.get(key) ?? 0;
    return {
      date: key,
      label: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }),
      count,
      passCount,
      retention: count ? Math.round((passCount / count) * 100) : null,
    };
  });

  return {
    streak: currentStreak,
    longestStreak,
    activity,
    today: counts.get(dayKey(now)) ?? 0,
    retention: state.reviews.length
      ? Math.round((state.reviews.filter((r) => r.grade > 1).length / state.reviews.length) * 100)
      : null,
    boxes: [1, 2, 3, 4, 5].map((box) => state.cards.filter((c) => c.box === box).length),
  };
}

export type InsightsRange = 7 | 30 | 90 | 'all';

export function getInsightsData(
  state: SRSData,
  options: { range: InsightsRange; deckId?: string } = { range: 30 },
  now = new Date()
) {
  const nowMs = now.getTime();
  const todayStart = startOfDay(now).getTime();
  const scopedCards = options.deckId
    ? state.cards.filter((c) => c.deckId === options.deckId)
    : state.cards;
  const scopedAllReviews = options.deckId
    ? state.reviews.filter((r) => r.deckId === options.deckId)
    : state.reviews;

  const cutoffMs =
    options.range === 'all' ? 0 : todayStart - (options.range - 1) * DAY_MS;

  const rangeReviews = scopedAllReviews.filter((r) => r.reviewedAt >= cutoffMs);

  const dayCounts = new Map<string, number>();
  const dayPasses = new Map<string, number>();
  scopedAllReviews.forEach((r) => {
    const k = dayKey(r.reviewedAt);
    dayCounts.set(k, (dayCounts.get(k) ?? 0) + 1);
    if (r.grade > 1) dayPasses.set(k, (dayPasses.get(k) ?? 0) + 1);
  });

  const { currentStreak, longestStreak } = computeStreaks(scopedAllReviews, now);
  const todayCount = dayCounts.get(dayKey(now)) ?? 0;

  const gradeCounts: Record<Grade, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
  rangeReviews.forEach((r) => {
    gradeCounts[r.grade]++;
  });

  const passedInRange = rangeReviews.filter((r) => r.grade > 1).length;
  const retentionRate = rangeReviews.length
    ? Math.round((passedInRange / rangeReviews.length) * 100)
    : null;

  const reviewedCardIds = new Set(scopedAllReviews.map((r) => r.cardId));
  const activeEaseCards = scopedCards.filter((c) => reviewedCardIds.has(c.id) || c.repetitions > 0);
  const avgEaseFactor = activeEaseCards.length
    ? Number((activeEaseCards.reduce((s, c) => s + c.easeFactor, 0) / activeEaseCards.length).toFixed(2))
    : null;
  const avgIntervalDays = activeEaseCards.length
    ? Math.round((activeEaseCards.reduce((s, c) => s + c.interval, 0) / activeEaseCards.length) * 10) / 10
    : null;

  const masteredCount = scopedCards.filter((c) => c.box >= 4).length;
  const masteredPct = scopedCards.length ? Math.round((masteredCount / scopedCards.length) * 100) : 0;

  const dueNow = scopedCards.filter((c) => c.nextReviewDate <= nowMs).length;
  const tomorrowStart = todayStart + DAY_MS;
  const dayAfterTomorrow = tomorrowStart + DAY_MS;
  const next7End = todayStart + 7 * DAY_MS;

  const dueTomorrow = scopedCards.filter(
    (c) => c.nextReviewDate >= tomorrowStart && c.nextReviewDate < dayAfterTomorrow
  ).length;
  const dueNext7Days = scopedCards.filter((c) => c.nextReviewDate < next7End).length;

  const forecast = Array.from({ length: 14 }, (_, offset) => {
    const d = new Date(todayStart + offset * DAY_MS);
    const start = d.getTime();
    const end = start + DAY_MS;
    const count = scopedCards.filter((c) =>
      offset === 0 ? c.nextReviewDate < end : c.nextReviewDate >= start && c.nextReviewDate < end
    ).length;
    return {
      offset,
      dateKey: dayKey(d),
      shortLabel: offset === 0 ? 'Today' : offset === 1 ? 'Tmrw' : d.toLocaleDateString(undefined, { weekday: 'short' }),
      fullLabel: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      count,
    };
  });

  const heatmapDays = options.range === 7 ? 30 : options.range === 30 ? 60 : 90;
  const activity = Array.from({ length: heatmapDays }, (_, i) => {
    const d = new Date(now);
    d.setDate(d.getDate() - (heatmapDays - 1) + i);
    const key = dayKey(d);
    const count = dayCounts.get(key) ?? 0;
    const passCount = dayPasses.get(key) ?? 0;
    return {
      date: key,
      label: d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }),
      count,
      passCount,
      retention: count ? Math.round((passCount / count) * 100) : null,
    };
  });

  const boxNames = ['New', 'Learning', 'Review', 'Consolidated', 'Mastered'] as const;
  const boxRanges = ['0d / lapsed', '1–2d', '3–13d', '14–29d', '30d+'] as const;
  const boxes = ([1, 2, 3, 4, 5] as const).map((box, idx) => {
    const inBox = scopedCards.filter((c) => c.box === box);
    const avgInt = inBox.length
      ? Math.round((inBox.reduce((s, c) => s + c.interval, 0) / inBox.length) * 10) / 10
      : 0;
    return {
      box,
      label: boxNames[idx],
      range: boxRanges[idx],
      count: inBox.length,
      pct: scopedCards.length ? Math.round((inBox.length / scopedCards.length) * 100) : 0,
      avgInterval: avgInt,
    };
  });

  const deckMap = new Map(state.decks.map((d) => [d.id, d]));
  const deckBreakdown = state.decks.map((deck) => {
    const cards = state.cards.filter((c) => c.deckId === deck.id);
    const reviews = state.reviews.filter((r) => r.deckId === deck.id);
    const due = cards.filter((c) => c.nextReviewDate <= nowMs).length;
    const newCount = cards.filter((c) => c.repetitions === 0 && c.interval === 0).length;
    const mastered = cards.filter((c) => c.box >= 4).length;
    const reviewed = cards.filter((c) => c.repetitions > 0 || reviews.some((r) => r.cardId === c.id));
    const avgEase = reviewed.length
      ? Number((reviewed.reduce((s, c) => s + c.easeFactor, 0) / reviewed.length).toFixed(2))
      : null;
    const ret = reviews.length
      ? Math.round((reviews.filter((r) => r.grade > 1).length / reviews.length) * 100)
      : null;
    const lastRev = reviews.length ? Math.max(...reviews.map((r) => r.reviewedAt)) : null;

    return {
      deck,
      totalCards: cards.length,
      dueCount: due,
      newCount,
      masteredCount: mastered,
      masteryPct: cards.length ? Math.round((mastered / cards.length) * 100) : 0,
      avgEase,
      reviewCount: reviews.length,
      retentionPct: ret,
      lastReviewedAt: lastRev,
    };
  });

  const lapseCounts = new Map<string, number>();
  scopedAllReviews.forEach((r) => {
    if (r.grade === 1) lapseCounts.set(r.cardId, (lapseCounts.get(r.cardId) ?? 0) + 1);
  });

  const challengingCards = scopedCards
    .filter((c) => (lapseCounts.get(c.id) ?? 0) > 0 || c.easeFactor < 2.4)
    .map((c) => ({
      card: c,
      deckName: deckMap.get(c.deckId)?.name ?? 'Deck',
      lapses: lapseCounts.get(c.id) ?? 0,
    }))
    .sort((a, b) => b.lapses - a.lapses || a.card.easeFactor - b.card.easeFactor)
    .slice(0, 6);

  const cardMap = new Map(state.cards.map((c) => [c.id, c]));
  const recentReviews = [...scopedAllReviews]
    .sort((a, b) => b.reviewedAt - a.reviewedAt)
    .slice(0, 10)
    .map((r) => ({
      log: r,
      card: cardMap.get(r.cardId),
      deckName: deckMap.get(r.deckId)?.name ?? 'Deck',
    }));

  return {
    totalCards: scopedCards.length,
    totalDecks: options.deckId ? 1 : state.decks.length,
    totalReviewsInRange: rangeReviews.length,
    totalReviewsAllTime: scopedAllReviews.length,
    todayCount,
    currentStreak,
    longestStreak,
    retentionRate,
    passedInRange,
    gradeCounts,
    avgEaseFactor,
    avgIntervalDays,
    masteredCount,
    masteredPct,
    dueNow,
    dueTomorrow,
    dueNext7Days,
    forecast,
    activity,
    boxes,
    deckBreakdown,
    challengingCards,
    recentReviews,
  };
}
