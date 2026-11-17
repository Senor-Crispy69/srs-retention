import { useSyncExternalStore } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { collection, doc, getDoc, getDocs, writeBatch } from 'firebase/firestore';
import { auth, db, googleProvider } from './client';
import { srsStore } from '../store/useSRSStore';
import { prefsStore } from '../store/usePrefs';
import { isMockCard, isMockDeck } from '../data/seed';
import type { Card, Deck, ReviewLog, SRSData } from '../types/srs';

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

export interface CloudState {
  user: User | null;
  authReady: boolean;
  signingIn: boolean;
  syncStatus: SyncStatus;
  lastSyncedAt: number | null;
  dirty: boolean;
  error: string;
  mockPurgedCount: number;
}

let state: CloudState = {
  user: null,
  authReady: false,
  signingIn: false,
  syncStatus: 'idle',
  lastSyncedAt: null,
  dirty: false,
  error: '',
  mockPurgedCount: 0,
};

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((fn) => fn());
const setState = (patch: Partial<CloudState>) => {
  state = { ...state, ...patch };
  emit();
};

const BATCH_LIMIT = 400;

async function commitOperations(
  ops: Array<{ type: 'set'; ref: ReturnType<typeof doc>; data: Record<string, unknown> } | { type: 'delete'; ref: ReturnType<typeof doc> }>
) {
  for (let i = 0; i < ops.length; i += BATCH_LIMIT) {
    const chunk = ops.slice(i, i + BATCH_LIMIT);
    const batch = writeBatch(db);
    for (const op of chunk) {
      if (op.type === 'set') {
        batch.set(op.ref, op.data);
      } else {
        batch.delete(op.ref);
      }
    }
    await batch.commit();
  }
}

async function fetchUserCloudData(uid: string): Promise<{
  srs: SRSData;
  prefs?: { displayName: string; dailyGoal: number; reducedMotion: boolean };
  hasRemoteMockDocs: boolean;
}> {
  const userRef = doc(db, 'users', uid);
  const [userSnap, decksSnap, cardsSnap, reviewsSnap] = await Promise.all([
    getDoc(userRef),
    getDocs(collection(db, 'users', uid, 'decks')),
    getDocs(collection(db, 'users', uid, 'cards')),
    getDocs(collection(db, 'users', uid, 'reviews')),
  ]);

  let hasRemoteMockDocs = false;

  const decks: Deck[] = [];
  decksSnap.forEach((d) => {
    const val = d.data() as Deck;
    if (isMockDeck(val)) {
      hasRemoteMockDocs = true;
    } else {
      decks.push(val);
    }
  });

  const validDeckIds = new Set(decks.map((d) => d.id));
  const cards: Card[] = [];
  cardsSnap.forEach((c) => {
    const val = c.data() as Card;
    if (isMockCard(val) || !validDeckIds.has(val.deckId)) {
      hasRemoteMockDocs = true;
    } else {
      cards.push(val);
    }
  });

  const validCardIds = new Set(cards.map((c) => c.id));
  const reviews: ReviewLog[] = [];
  reviewsSnap.forEach((r) => {
    const val = r.data() as ReviewLog;
    if (!validDeckIds.has(val.deckId) || !validCardIds.has(val.cardId)) {
      hasRemoteMockDocs = true;
    } else {
      reviews.push(val);
    }
  });

  const prefsData = userSnap.exists()
    ? (userSnap.data() as { displayName?: string; dailyGoal?: number; reducedMotion?: boolean })
    : undefined;

  return {
    srs: { version: 1, decks, cards, reviews: reviews.sort((a, b) => a.reviewedAt - b.reviewedAt) },
    prefs: prefsData
      ? {
          displayName: typeof prefsData.displayName === 'string' ? prefsData.displayName : '',
          dailyGoal: typeof prefsData.dailyGoal === 'number' ? prefsData.dailyGoal : 20,
          reducedMotion: Boolean(prefsData.reducedMotion),
        }
      : undefined,
    hasRemoteMockDocs,
  };
}

let ignoreDirty = false;
srsStore.subscribe(() => {
  if (!ignoreDirty && state.user) {
    setState({ dirty: true, syncStatus: state.syncStatus === 'synced' ? 'idle' : state.syncStatus });
  }
});
prefsStore.subscribe(() => {
  if (!ignoreDirty && state.user) {
    setState({ dirty: true, syncStatus: state.syncStatus === 'synced' ? 'idle' : state.syncStatus });
  }
});

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    setState({
      user: null,
      authReady: true,
      signingIn: false,
      syncStatus: 'idle',
      dirty: false,
      error: '',
    });
    return;
  }

  // Delete all mock/starter data the moment the user signs in
  ignoreDirty = true;
  const purged = srsStore.purgeMockData();
  const totalPurged = purged.decksRemoved + purged.cardsRemoved + purged.reviewsRemoved;
  if (!prefsStore.getSnapshot().displayName && user.displayName) {
    prefsStore.update({ displayName: user.displayName });
  }
  ignoreDirty = false;

  setState({
    user,
    authReady: true,
    signingIn: false,
    syncStatus: 'syncing',
    error: '',
    mockPurgedCount: totalPurged,
  });

  try {
    const cloud = await fetchUserCloudData(user.uid);
    ignoreDirty = true;
    srsStore.mergeFromCloud(cloud.srs);
    if (cloud.prefs) {
      prefsStore.update({
        displayName: cloud.prefs.displayName || user.displayName || '',
        dailyGoal: cloud.prefs.dailyGoal,
        reducedMotion: cloud.prefs.reducedMotion,
      });
    }
    ignoreDirty = false;

    const current = srsStore.getSnapshot();
    const hasUnsavedLocal =
      current.decks.length > cloud.srs.decks.length ||
      current.cards.length > cloud.srs.cards.length ||
      current.reviews.length > cloud.srs.reviews.length;

    setState({
      syncStatus: cloud.srs.decks.length || cloud.srs.cards.length ? 'synced' : 'idle',
      lastSyncedAt: cloud.srs.decks.length || cloud.srs.cards.length ? Date.now() : null,
      dirty: hasUnsavedLocal || cloud.hasRemoteMockDocs,
    });
  } catch (err) {
    setState({
      syncStatus: 'error',
      error: formatFirebaseError(err),
    });
  }
});

function formatFirebaseError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  if (code === 'auth/popup-closed-by-user') return 'Sign-in popup was closed before completing.';
  if (code === 'auth/popup-blocked') return 'Popup blocked by browser. Allow popups for this site and try again.';
  if (code === 'auth/unauthorized-domain') {
    return 'This domain is not authorized in Firebase Auth. Add it in Firebase Console → Authentication → Settings.';
  }
  if (code === 'permission-denied') return 'Cloud Firestore permission denied. Check sign-in status or Firestore rules.';
  if (code === 'unavailable' || code === 'failed-precondition') {
    return 'Cloud Firestore is temporarily unavailable or not yet provisioned.';
  }
  return (err as Error)?.message || 'Cloud operation failed.';
}

export const cloudStore = {
  getSnapshot: () => state,
  subscribe: (fn: () => void) => {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },

  async signInWithGoogle() {
    setState({ signingIn: true, error: '' });
    try {
      const result = await signInWithPopup(auth, googleProvider);
      // Immediately purge any mock data upon sign-in completion
      ignoreDirty = true;
      const purged = srsStore.purgeMockData();
      if (!prefsStore.getSnapshot().displayName && result.user.displayName) {
        prefsStore.update({ displayName: result.user.displayName });
      }
      ignoreDirty = false;
      setState({
        mockPurgedCount: purged.decksRemoved + purged.cardsRemoved + purged.reviewsRemoved,
      });
    } catch (err) {
      setState({ signingIn: false, error: formatFirebaseError(err) });
      throw err;
    }
  },

  async signOut() {
    setState({ error: '' });
    await signOut(auth);
  },

  async saveToCloud() {
    const user = state.user;
    if (!user) {
      throw new Error('Sign in with Google first to store your data in Cloud Firestore.');
    }

    setState({ syncStatus: 'syncing', error: '' });
    try {
      // Ensure zero mock data ever reaches Firestore
      ignoreDirty = true;
      srsStore.purgeMockData();
      ignoreDirty = false;

      const snapshot = srsStore.getSnapshot();
      const prefs = prefsStore.getSnapshot();
      const uid = user.uid;

      const [existingDecks, existingCards, existingReviews] = await Promise.all([
        getDocs(collection(db, 'users', uid, 'decks')),
        getDocs(collection(db, 'users', uid, 'cards')),
        getDocs(collection(db, 'users', uid, 'reviews')),
      ]);

      const localDeckIds = new Set(snapshot.decks.map((d) => d.id));
      const localCardIds = new Set(snapshot.cards.map((c) => c.id));
      const localReviewIds = new Set(snapshot.reviews.map((r) => r.id));

      const ops: Array<
        | { type: 'set'; ref: ReturnType<typeof doc>; data: Record<string, unknown> }
        | { type: 'delete'; ref: ReturnType<typeof doc> }
      > = [];

      ops.push({
        type: 'set',
        ref: doc(db, 'users', uid),
        data: {
          displayName: (prefs.displayName || user.displayName || '').slice(0, 80),
          dailyGoal: Math.max(1, Math.min(500, Math.round(prefs.dailyGoal))),
          reducedMotion: Boolean(prefs.reducedMotion),
          updatedAt: Date.now(),
        },
      });

      // Delete any remote docs no longer present locally (including any legacy mock docs)
      existingDecks.forEach((d) => {
        if (!localDeckIds.has(d.id)) ops.push({ type: 'delete', ref: d.ref });
      });
      existingCards.forEach((c) => {
        if (!localCardIds.has(c.id)) ops.push({ type: 'delete', ref: c.ref });
      });
      existingReviews.forEach((r) => {
        if (!localReviewIds.has(r.id)) ops.push({ type: 'delete', ref: r.ref });
      });

      // Upsert current user decks, cards, and reviews
      for (const deck of snapshot.decks) {
        const cleanName = deck.name.trim().slice(0, 120);
        if (!cleanName) continue;
        ops.push({
          type: 'set',
          ref: doc(db, 'users', uid, 'decks', deck.id),
          data: {
            id: deck.id,
            name: cleanName,
            description: deck.description.slice(0, 500),
            createdAt: Math.round(deck.createdAt),
          },
        });
      }

      for (const card of snapshot.cards) {
        ops.push({
          type: 'set',
          ref: doc(db, 'users', uid, 'cards', card.id),
          data: {
            id: card.id,
            deckId: card.deckId,
            front: card.front.slice(0, 20000),
            back: card.back.slice(0, 20000),
            interval: card.interval,
            repetitions: Math.round(card.repetitions),
            easeFactor: Math.min(10.0, Math.max(1.3, card.easeFactor)),
            nextReviewDate: Math.round(card.nextReviewDate),
            box: card.box,
            createdAt: Math.round(card.createdAt),
          },
        });
      }

      for (const review of snapshot.reviews) {
        ops.push({
          type: 'set',
          ref: doc(db, 'users', uid, 'reviews', review.id),
          data: {
            id: review.id,
            cardId: review.cardId,
            deckId: review.deckId,
            grade: review.grade,
            reviewedAt: Math.round(review.reviewedAt),
            previousState: {
              interval: review.previousState.interval,
              repetitions: Math.round(review.previousState.repetitions),
              easeFactor: review.previousState.easeFactor,
              nextReviewDate: Math.round(review.previousState.nextReviewDate),
              box: review.previousState.box,
            },
          },
        });
      }

      await commitOperations(ops);
      setState({ syncStatus: 'synced', lastSyncedAt: Date.now(), dirty: false, error: '' });
    } catch (err) {
      const msg = formatFirebaseError(err);
      setState({ syncStatus: 'error', error: msg });
      throw new Error(msg);
    }
  },

  async restoreFromCloud() {
    const user = state.user;
    if (!user) throw new Error('Sign in with Google first.');
    setState({ syncStatus: 'syncing', error: '' });
    try {
      const cloud = await fetchUserCloudData(user.uid);
      ignoreDirty = true;
      srsStore.purgeMockData();
      srsStore.mergeFromCloud(cloud.srs);
      if (cloud.prefs) {
        prefsStore.update(cloud.prefs);
      }
      ignoreDirty = false;
      setState({ syncStatus: 'synced', lastSyncedAt: Date.now(), dirty: false, error: '' });
      return cloud.srs.cards.length;
    } catch (err) {
      const msg = formatFirebaseError(err);
      setState({ syncStatus: 'error', error: msg });
      throw new Error(msg);
    }
  },

  clearError() {
    setState({ error: '' });
  },
};

export function useCloudAuth() {
  const snapshot = useSyncExternalStore(cloudStore.subscribe, cloudStore.getSnapshot);
  return {
    ...snapshot,
    signInWithGoogle: cloudStore.signInWithGoogle,
    signOut: cloudStore.signOut,
    saveToCloud: cloudStore.saveToCloud,
    restoreFromCloud: cloudStore.restoreFromCloud,
    clearError: cloudStore.clearError,
  };
}
