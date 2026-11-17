export type Grade = 1 | 2 | 3 | 4;
export interface Card { id: string; deckId: string; front: string; back: string; interval: number; repetitions: number; easeFactor: number; nextReviewDate: number; box: 1 | 2 | 3 | 4 | 5; createdAt: number; }
export interface Deck { id: string; name: string; description: string; createdAt: number; }
export interface ReviewLog { id: string; cardId: string; deckId: string; grade: Grade; reviewedAt: number; previousState: Pick<Card, 'interval' | 'repetitions' | 'easeFactor' | 'nextReviewDate' | 'box'>; }
export interface SRSData { version: 1; decks: Deck[]; cards: Card[]; reviews: ReviewLog[]; }
