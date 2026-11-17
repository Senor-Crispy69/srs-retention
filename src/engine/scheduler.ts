import type { Card, Grade } from '../types/srs';
const DAY = 86400000;
export function calculateNextReview(card: Card, grade: Grade, reviewedAt = card.nextReviewDate): Card {
  if (![1, 2, 3, 4].includes(grade) || !Number.isFinite(reviewedAt)) throw new Error('Invalid review.');
  const easeFactor = Math.max(1.3, card.easeFactor + ({ 1: -.2, 2: -.15, 3: 0, 4: .15 }[grade]));
  const repetitions = grade === 1 ? 0 : card.repetitions + 1;
  const interval = grade === 1 ? 0 : card.interval === 0 ? ({ 2: 1, 3: 1, 4: 4 }[grade]) : grade === 3 && card.repetitions === 1 ? Math.max(6, card.interval + 1) : Math.max(card.interval + 1, Math.round(card.interval * (grade === 2 ? 1.2 : grade === 4 ? easeFactor * 1.3 : easeFactor)));
  const box: Card['box'] = grade === 1 ? 1 : interval < 3 ? 2 : interval < 14 ? 3 : interval < 30 ? 4 : 5;
  return { ...card, easeFactor, repetitions, interval, box, nextReviewDate: reviewedAt + (grade === 1 ? 600000 : interval * DAY) };
}
export function previewIntervals(card: Card): Record<Grade, string> {
  return Object.fromEntries(([1, 2, 3, 4] as Grade[]).map(grade => [grade, grade === 1 ? '<10m' : `${calculateNextReview(card, grade).interval}d`])) as Record<Grade, string>;
}
