import { useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  FileJson,
  FileSpreadsheet,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import {
  generateFlashcardsFromAgent,
  type GeneratedAgentDeckResponse,
} from '../../services/agentClient';
import { useSRSStore } from '../../store/useSRSStore';
import { download } from './PortabilityDrawer';
import { Reveal } from '../layout/Reveal';

export function AIGeneratorPanel({ study }: { study: (deckId?: string) => void }) {
  const store = useSRSStore();
  const [notes, setNotes] = useState('');
  const [targetDeckId, setTargetDeckId] = useState<string>('__new__');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{
    payload: GeneratedAgentDeckResponse;
    deckId: string;
    deckName: string;
    addedCount: number;
  } | null>(null);
  const [copied, setCopied] = useState<'json' | 'csv' | null>(null);

  const handleGenerate = async () => {
    if (!notes.trim() || loading) return;
    setLoading(true);
    setError('');
    try {
      const payload = await generateFlashcardsFromAgent(notes);
      const ingested = store.ingestGeneratedDeck(
        payload,
        targetDeckId === '__new__' ? undefined : targetDeckId
      );
      setResult({
        payload,
        deckId: ingested.deck.id,
        deckName: ingested.deck.name,
        addedCount: ingested.addedCount,
      });
    } catch (e) {
      setError((e as Error).message || 'Failed to generate flashcards.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (kind: 'json' | 'csv') => {
    if (!result) return;
    const text =
      kind === 'json'
        ? JSON.stringify(result.payload, null, 2)
        : result.payload.csv_representation;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(kind);
      setTimeout(() => setCopied((prev) => (prev === kind ? null : prev)), 2000);
    } catch {
      setError('Clipboard access denied by browser.');
    }
  };

  const slug = (result?.deckName || 'study-deck')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  return (
    <Reveal variant="up" delay={60} className="panel ai-generator-panel">
      <div className="ai-panel-head">
        <div>
          <span className="eyebrow">
            <Sparkles size={11} /> VERTEX AI FLASHCARD GENERATOR
          </span>
          <h3>Turn raw notes into atomic flashcards.</h3>
        </div>
        {store.decks.length > 0 && (
          <label className="ai-target-select">
            <span className="mono muted">TARGET</span>
            <select
              aria-label="Target deck for generated cards"
              value={targetDeckId}
              onChange={(e) => setTargetDeckId(e.target.value)}
              disabled={loading}
            >
              <option value="__new__">New deck (AI title)</option>
              {store.decks.map((d) => (
                <option key={d.id} value={d.id}>
                  Add to: {d.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <textarea
        className="ai-notes-input"
        aria-label="Study notes or topic for AI flashcard generation"
        placeholder="Paste lecture notes, a syllabus topic, definitions, or technical concepts…"
        value={notes}
        disabled={loading}
        onChange={(e) => setNotes(e.target.value)}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
            e.preventDefault();
            e.stopPropagation();
            void handleGenerate();
          }
        }}
      />

      <div className="ai-panel-actions">
        <span className="muted small">
          Cards are automatically saved to your library in local storage.
        </span>
        <button
          type="button"
          className="primary"
          disabled={loading || !notes.trim()}
          onClick={() => void handleGenerate()}
        >
          {loading ? (
            <>
              <RefreshCw size={14} className="spin" /> Generating cards…
            </>
          ) : (
            <>
              <Sparkles size={14} /> Generate Cards <kbd>⌘ ↵</kbd>
            </>
          )}
        </button>
      </div>

      {error && (
        <p className="error" role="alert" style={{ marginTop: 12 }}>
          {error}
        </p>
      )}

      {result && (
        <div className="ai-result-box">
          <div className="ai-result-header">
            <div>
              <span className="mono muted">INGESTED TO DECK</span>
              <strong>
                {result.deckName} · {result.addedCount} card{result.addedCount === 1 ? '' : 's'}
              </strong>
            </div>
            <button
              type="button"
              className="study-link"
              onClick={() => study(result.deckId)}
            >
              Study now <ArrowRight size={14} />
            </button>
          </div>

          <div className="ai-export-bar">
            <button
              type="button"
              className="secondary"
              onClick={() =>
                download(result.payload.csv_representation, `${slug || 'deck'}.csv`, 'text/csv')
              }
            >
              <FileSpreadsheet size={13} /> Download CSV
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() =>
                download(
                  JSON.stringify(result.payload, null, 2),
                  `${slug || 'deck'}.json`,
                  'application/json'
                )
              }
            >
              <FileJson size={13} /> Download JSON
            </button>
            <button
              type="button"
              className="text-button"
              onClick={() => void handleCopy('csv')}
            >
              {copied === 'csv' ? <Check size={12} /> : <Copy size={12} />}
              {copied === 'csv' ? 'Copied CSV' : 'Copy Raw CSV'}
            </button>
            <button
              type="button"
              className="text-button"
              onClick={() => void handleCopy('json')}
            >
              {copied === 'json' ? <Check size={12} /> : <Download size={12} />}
              {copied === 'json' ? 'Copied JSON' : 'Copy Raw JSON'}
            </button>
          </div>

          <div className="ai-preview-cards">
            {result.payload.cards.slice(0, 4).map((card) => (
              <div key={card.id} className="ai-preview-item">
                <div>
                  <p className="ai-preview-front">{card.front}</p>
                  <p className="ai-preview-back muted">{card.back}</p>
                </div>
                {card.tags.length > 0 && (
                  <div className="ai-tags">
                    {card.tags.slice(0, 3).map((tag) => (
                      <span key={tag} className="mono">
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {result.payload.cards.length > 4 && (
              <span className="mono muted" style={{ paddingTop: 4 }}>
                + {result.payload.cards.length - 4} more cards ready in “{result.deckName}”
              </span>
            )}
          </div>
        </div>
      )}
    </Reveal>
  );
}
