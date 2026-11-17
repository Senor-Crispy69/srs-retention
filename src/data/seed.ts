import type { SRSData, Card, Deck } from '../types/srs';

export const MOCK_DECK_IDS = new Set(['quant', 'cognition', 'seed-deck-quant', 'seed-deck-cognition']);
export const MOCK_DECK_NAMES = new Set(['The quantitative mind', 'Learning how to learn']);

export function isMockDeck(deck: Pick<Deck, 'id' | 'name'>): boolean {
  return (
    MOCK_DECK_IDS.has(deck.id) ||
    deck.id.startsWith('seed-') ||
    deck.id.startsWith('mock-') ||
    MOCK_DECK_NAMES.has(deck.name)
  );
}

export function isMockCard(card: Pick<Card, 'id' | 'deckId'>): boolean {
  return (
    card.id.startsWith('seed-') ||
    card.id.startsWith('mock-') ||
    MOCK_DECK_IDS.has(card.deckId) ||
    card.deckId.startsWith('seed-') ||
    card.deckId.startsWith('mock-')
  );
}

export function createSeed(now: number): SRSData {
  const decks: Deck[] = [
    {
      id: 'seed-deck-quant',
      name: 'The quantitative mind',
      description: 'Mental math, probability & the beautiful logic of numbers.',
      createdAt: now,
    },
    {
      id: 'seed-deck-cognition',
      name: 'Learning how to learn',
      description: 'Cognitive science, memory & the art of remembering.',
      createdAt: now,
    },
  ];
  const content: Array<[string, string, string]> = [
    ['seed-deck-quant', 'What is **15% of 240**? Find a mental shortcut.', 'Split it into 10% and 5%: $24 + 12 = 36$.\n\n**Answer: 36.**'],
    ['seed-deck-quant', 'State **Bayes’ theorem**.', '$$P(A\\mid B)=\\frac{P(B\\mid A)P(A)}{P(B)}$$\n\nUpdate your prior belief in $A$ using the evidence $B$.'],
    ['seed-deck-quant', 'A fair coin is flipped **three times**. What is the probability of exactly two heads?', '$$P(X=2)=\\binom{3}{2}(1/2)^3=3/8$$\n\nThere are three favorable sequences: HHT, HTH, THH.'],
    ['seed-deck-quant', 'Find $49 \\times 51$ without long multiplication.', 'Use the difference of squares:\n\n$$(50-1)(50+1)=50^2-1=2499$$'],
    ['seed-deck-quant', 'For independent events $A$ and $B$, what is $P(A \\cap B)$?', '$$P(A\\cap B)=P(A)P(B)$$\n\nIndependence means observing one event does not change the probability of the other.'],
    ['seed-deck-quant', 'A price rises **20%**, then falls **20%**. Is it back where it started?', 'No. $1.2 \\times 0.8 = 0.96$.\n\nThe final price is **4% lower**. The percentages apply to different bases.'],
    ['seed-deck-quant', 'What is the expected value of a fair six-sided die?', '$$E[X]=\\frac{1+2+3+4+5+6}{6}=3.5$$\n\nAn expectation need not be a possible individual outcome.'],
    ['seed-deck-quant', 'Convert $0.125$ into a fraction.', '$$0.125=\\frac{125}{1000}=\\frac{1}{8}$$'],
    ['seed-deck-cognition', 'The {{c1::testing effect}} describes improved long-term memory from retrieving information rather than rereading it.', '**Retrieval strengthens memory.**\n\nTry to reconstruct an answer before checking it; the effort is part of the learning.'],
    ['seed-deck-cognition', 'Spaced repetition counters the ==forgetting curve== by revisiting material at increasing intervals.', 'Review just as recall becomes effortful. Successful retrieval allows a longer interval before the next review.'],
    ['seed-deck-cognition', 'What distinguishes **recognition** from **recall**?', '**Recognition:** identifying a familiar answer among options.\n\n**Recall:** producing an answer without seeing it.\n\nFlashcards should practice the second.'],
    ['seed-deck-cognition', 'Mixing related problem types during practice is called {{c1::interleaving}}.', 'Interleaving trains you to select the right strategy, rather than simply repeat the last one.'],
    ['seed-deck-cognition', 'Explain the **generation effect**.', 'Information you produce yourself is often remembered better than information you passively receive.\n\n**Make a prediction before revealing an answer.**'],
    ['seed-deck-cognition', 'A good flashcard tests ==one clear idea== at a time.', 'Atomic cards make it possible to grade honestly and identify the precise idea that needs another review.'],
    ['seed-deck-cognition', 'Why can **desirable difficulty** improve learning?', 'Effortful, achievable practice can strengthen later retention even when immediate performance feels worse.\n\nDifficulty is useful when it supports successful learning, not when it overwhelms it.'],
    ['seed-deck-cognition', 'The {{c1::Feynman technique}} asks you to explain an idea simply to expose gaps in understanding.', 'Explain it in plain language, identify gaps, revisit the source, and simplify again.'],
  ];
  const cards: Card[] = content.map(([deckId, front, back], i) => ({
    id: `seed-${i}-${now}`,
    deckId,
    front,
    back,
    interval: 0,
    repetitions: 0,
    easeFactor: 2.5,
    nextReviewDate: now,
    box: 1,
    createdAt: now,
  }));
  return { version: 1, decks, cards, reviews: [] };
}
