import type { Card, Deck, ReviewLog, SRSData } from '../types/srs';
const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const text = (v: unknown): v is string => typeof v === 'string';
export function validateData(value: unknown): SRSData {
  if (!obj(value) || value.version !== 1 || !Array.isArray(value.decks) || !Array.isArray(value.cards) || !Array.isArray(value.reviews)) throw new Error('Choose a valid Recall JSON backup.');
  const decks = value.decks as Deck[]; const cards = value.cards as Card[]; const reviews = value.reviews as ReviewLog[];
  if (decks.some(d => !obj(d) || !text(d.id) || !text(d.name) || !d.name.trim() || !text(d.description) || !num(d.createdAt))) throw new Error('Invalid deck in backup.');
  const ids = new Set(decks.map(d => d.id));
  if (ids.size !== decks.length) throw new Error('Duplicate deck IDs in backup.');
  const schedule = (c: Record<string, unknown>) => num(c.interval) && num(c.repetitions) && Number.isInteger(c.repetitions) && num(c.easeFactor) && c.easeFactor >= 1.3 && num(c.nextReviewDate) && [1,2,3,4,5].includes(c.box as number);
  if (cards.some(c => !obj(c) || !text(c.id) || !ids.has(c.deckId) || !text(c.front) || !c.front.trim() || !text(c.back) || !num(c.createdAt) || !schedule(c as unknown as Record<string, unknown>))) throw new Error('Invalid card or schedule in backup.');
  const cardIds = new Set(cards.map(c => c.id));
  if (cardIds.size !== cards.length) throw new Error('Duplicate card IDs in backup.');
  if (reviews.some(r => !obj(r) || !text(r.id) || !cardIds.has(r.cardId) || !ids.has(r.deckId) || cards.find(c => c.id === r.cardId)?.deckId !== r.deckId || ![1,2,3,4].includes(r.grade) || !num(r.reviewedAt) || !obj(r.previousState) || !schedule(r.previousState))) throw new Error('Invalid review history in backup.');
  if (new Set(reviews.map(r => r.id)).size !== reviews.length) throw new Error('Duplicate review IDs in backup.');
  return structuredClone({ version: 1, decks, cards, reviews });
}
export function parseDelimited(source: string): [string, string][] {
  const input = source.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const delimiter = input.split('\n')[0].includes('\t') ? '\t' : ',';
  const rows: string[][] = []; let row: string[] = []; let cell = ''; let quoted = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === '"') { if (quoted && input[i+1] === '"') { cell += '"'; i++; } else if (quoted || !cell) quoted = !quoted; else cell += ch; }
    else if (ch === delimiter && !quoted) { row.push(cell); cell = ''; }
    else if (ch === '\n' && !quoted) { row.push(cell); if (row.some(x => x.trim())) rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (quoted) throw new Error('Unclosed quotation mark in import.');
  row.push(cell); if (row.some(x => x.trim())) rows.push(row);
  const first = rows[0] ?? [];
  const hasTwoColHeader = /^(front|question)$/i.test(first[0]?.trim() ?? '') && /^(back|answer)$/i.test(first[1]?.trim() ?? '') && first.length === 2;
  const hasThreeColTagsHeader = /^(front|question)$/i.test(first[0]?.trim() ?? '') && /^(back|answer)$/i.test(first[1]?.trim() ?? '') && /^tags?$/i.test(first[2]?.trim() ?? '') && first.length === 3;
  if (hasTwoColHeader || hasThreeColTagsHeader) rows.shift();
  const expectedCols = hasThreeColTagsHeader ? 3 : 2;
  if (!rows.length || rows.some(r => r.length !== expectedCols || !r[0].trim())) throw new Error('Each row must have exactly two columns: front and back.');
  return rows.map(r => [r[0].trim(), r[1].trim()]);
}
