import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Eye, Pencil, RotateCcw } from 'lucide-react';
import { previewIntervals } from '../../engine/scheduler';
import { useSRSStore } from '../../store/useSRSStore';
import type { Grade, ReviewLog } from '../../types/srs';
import { isTyping } from '../../utils/parser';
import { CardContent } from './CardContent';
import { CardModal } from '../editor/CardModal';

export interface SessionResult {
  logs: ReviewLog[];
  elapsed: number;
}

export function ReviewStage({
  queue,
  exit,
  complete,
}: {
  queue: string[];
  exit: () => void;
  complete: (result: SessionResult) => void;
}) {
  const store = useSRSStore();
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [history, setHistory] = useState<ReviewLog[]>([]);
  const [error, setError] = useState('');
  const started = useRef(Date.now());
  const busy = useRef(false);

  const current = store.cards.find((c) => c.id === queue[index]);
  const deck = store.decks.find((d) => d.id === current?.deckId);
  const intervals = current ? previewIntervals(current) : null;

  const grade = (g: Grade) => {
    if (!current || !revealed || editing || busy.current) return;
    busy.current = true;
    try {
      const log = store.submitReview(current.id, g);
      const logs = [...history, log];
      setHistory(logs);
      setRevealed(false);
      if (index + 1 === queue.length) {
        complete({ logs, elapsed: Date.now() - started.current });
      } else {
        setIndex((i) => i + 1);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      queueMicrotask(() => {
        busy.current = false;
      });
    }
  };

  const undo = () => {
    const previous = history.at(-1);
    if (!previous || editing) return;
    try {
      if (!store.undoLastReview(previous.id)) {
        throw new Error('The latest review changed in another tab.');
      }
      setIndex((i) => Math.max(0, i - 1));
      setHistory((h) => h.slice(0, -1));
      setRevealed(false);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const actionsRef = useRef({ exit, undo, grade });
  actionsRef.current = { exit, undo, grade };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (editing || isTyping(e.target) || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape') {
        actionsRef.current.exit();
        return;
      }
      if (e.key.toLowerCase() === 'z') {
        e.preventDefault();
        actionsRef.current.undo();
      }
      if (e.key.toLowerCase() === 'e') {
        e.preventDefault();
        setEditing(true);
      }
      if (
        (e.code === 'Space' || e.key === 'Enter') &&
        !(e.target instanceof Element && e.target.closest('button,a'))
      ) {
        e.preventDefault();
        setRevealed(true);
      }
      if (/^[1-4]$/.test(e.key)) {
        e.preventDefault();
        actionsRef.current.grade(+e.key as Grade);
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [editing]);

  if (!current) {
    return (
      <div className="empty">
        <h2>This card is no longer available.</h2>
        <button className="primary" onClick={exit}>
          Return to library
        </button>
      </div>
    );
  }

  return (
    <main className="review-stage">
      <div className="review-toolbar stage-seq-1">
        <button className="text-button" onClick={exit}>
          <ArrowLeft size={16} /> Library <kbd>ESC</kbd>
        </button>
        <span className="eyebrow">{deck?.name}</span>
        <span className="mono muted">
          {index + 1} <span className="dim">/ {queue.length}</span>
        </span>
      </div>
      <div className="progress-track">
        <div style={{ width: `${(index / queue.length) * 100}%` }} />
      </div>
      <div key={`${current.id}-${revealed ? 'ans' : 'q'}`} className="review-heading stage-seq-2">
        <span className="eyebrow">A LITTLE EFFORT. A LASTING MEMORY.</span>
        <h1>{revealed ? 'Make the connection.' : 'Give it a thought.'}</h1>
        <p>
          {revealed
            ? 'How well did you remember? Be honest with yourself.'
            : 'Let the answer come to you before looking.'}
        </p>
      </div>
      <article key={current.id} className={`review-card stage-seq-3 ${revealed ? 'answer-visible' : ''}`}>
        <div className="row between">
          <span className="eyebrow">{revealed ? 'THE CONNECTION' : 'THE QUESTION'}</span>
          <div className="row">
            <button
              className="icon"
              aria-label="Undo last review"
              disabled={!history.length}
              onClick={undo}
            >
              <RotateCcw size={15} />
            </button>
            <button
              className="icon"
              aria-label="Edit current card"
              onClick={() => setEditing(true)}
            >
              <Pencil size={15} />
            </button>
          </div>
        </div>
        <div className="flip-grid">
          <div
            className={`card-face ${revealed ? 'face-hidden' : 'face-active'}`}
            inert={revealed}
            aria-hidden={revealed}
          >
            <CardContent text={current.front} />
          </div>
          <div
            className={`card-face ${!revealed ? 'face-hidden' : 'face-active'}`}
            inert={!revealed}
            aria-hidden={!revealed}
          >
            <CardContent text={current.front} revealed />
            <div className="answer-divider" />
            <CardContent text={current.back} revealed />
          </div>
        </div>
        <div className="review-card-foot">
          <span className="mono">BOX 0{current.box}</span>
          <span>
            {current.repetitions ? `${current.repetitions} successful reviews` : 'A new connection'}
          </span>
        </div>
      </article>
      <div className="review-actions stage-seq-4">
        {revealed ? (
          <div className="grade-grid">
            {(
              [
                { grade: 1, label: 'Again', hint: 'Not quite' },
                { grade: 2, label: 'Hard', hint: 'With effort' },
                { grade: 3, label: 'Good', hint: 'Got it' },
                { grade: 4, label: 'Easy', hint: 'Second nature' },
              ] as const
            ).map((g, idx) => (
              <button
                key={g.grade}
                className={`grade grade-${g.grade}`}
                style={{ '--grade-idx': idx } as React.CSSProperties}
                onClick={() => grade(g.grade)}
              >
                <span className="interval">{intervals?.[g.grade]}</span>
                <strong>
                  {g.label}
                  <kbd>{g.grade}</kbd>
                </strong>
                <small>{g.hint}</small>
              </button>
            ))}
          </div>
        ) : (
          <button className="primary reveal-button" onClick={() => setRevealed(true)}>
            <Eye size={16} /> Reveal answer <kbd>SPACE</kbd>
            <ArrowRight size={16} />
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="review-shortcuts stage-seq-5">
        <span>
          <kbd>SPACE</kbd> Reveal
        </span>
        <span>
          <kbd>1–4</kbd> Grade
        </span>
        <span>
          <kbd>Z</kbd> Undo
        </span>
        <span>
          <kbd>E</kbd> Edit
        </span>
      </div>
      {editing && (
        <CardModal
          key={current.id}
          card={current}
          deckId={current.deckId}
          close={() => setEditing(false)}
        />
      )}
    </main>
  );
}
