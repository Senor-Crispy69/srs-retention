import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Brain,
  Layers,
  LayoutGrid,
  List,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Sigma,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useSRSStore } from '../../store/useSRSStore';
import { useCloudAuth } from '../../firebase/cloudStore';
import type { Card, Deck } from '../../types/srs';
import { Modal } from '../layout/Modal';
import { CardModal } from '../editor/CardModal';
import { CardContent } from '../stage/CardContent';
import { AIGeneratorPanel } from './AIGeneratorPanel';
import { LineReveal, Reveal } from '../layout/Reveal';

export function DeckDashboard({
  study,
  openImport,
}: {
  study: (deckId?: string) => void;
  openImport: () => void;
}) {
  const store = useSRSStore();
  const cloud = useCloudAuth();
  const [search, setSearch] = useState('');
  const [list, setList] = useState(false);
  const [editDeck, setEditDeck] = useState<Deck | 'new' | null>(null);
  const [browse, setBrowse] = useState<Deck | null>(null);
  const [editor, setEditor] = useState<{ deckId: string; card?: Card } | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [error, setError] = useState('');
  const menuContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const onDown = (e: MouseEvent) => {
      if (!(e.target instanceof Element) || !e.target.closest('.menu-wrap')) {
        setMenu(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenu(null);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menu]);

  const decks = store.decks.filter((d) =>
    `${d.name} ${d.description}`.toLowerCase().includes(search.toLowerCase())
  );

  const browsedCards = browse ? store.cards.filter((c) => c.deckId === browse.id) : [];

  return (
    <section className="decks-section" ref={menuContainerRef}>
      <div className="section-title">
        <div>
          <Reveal variant="up" delay={0}>
            <span className="eyebrow">CURATED BY YOU</span>
          </Reveal>
          <h2>
            <LineReveal delay={70}>
              Your knowledge library <span className="count">{store.decks.length}</span>
            </LineReveal>
          </h2>
        </div>
        <Reveal variant="up" delay={120}>
          <button className="secondary" onClick={() => setEditDeck('new')}>
            <Plus size={14} /> New deck
          </button>
        </Reveal>
      </div>

      <AIGeneratorPanel study={study} />

      {store.decks.length > 0 && (
        <Reveal variant="up" delay={90} className="library-toolbar">
          <label className="search">
            <Search size={15} />
            <input
              aria-label="Search decks"
              placeholder="Find a deck or topic…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <kbd>/</kbd>
          </label>
          <div className="row view-toggle">
            <button
              className={!list ? 'selected' : ''}
              aria-label="Grid view"
              onClick={() => setList(false)}
            >
              <LayoutGrid size={15} />
            </button>
            <button
              className={list ? 'selected' : ''}
              aria-label="List view"
              onClick={() => setList(true)}
            >
              <List size={16} />
            </button>
          </div>
        </Reveal>
      )}

      {store.decks.length === 0 ? (
        <Reveal variant="up" delay={110} className="panel library-empty">
          <span className="deck-icon" style={{ margin: '0 auto 18px' }}>
            <Sparkles size={22} strokeWidth={1.4} />
          </span>
          <h3>Start with a clean slate.</h3>
          <p className="muted">
            Create your first deck, import an existing JSON/CSV collection, or load optional starter
            decks to explore Markdown, KaTeX math, and cloze cards.
          </p>
          <div className="library-empty-actions">
            <button className="primary" onClick={() => setEditDeck('new')}>
              <Plus size={15} /> Create a deck
            </button>
            <button className="secondary" onClick={openImport}>
              <Upload size={14} /> Import JSON / CSV
            </button>
            {!cloud.user && (
              <button
                className="text-button"
                onClick={() => {
                  store.loadStarterDecks();
                }}
              >
                Load starter decks (16 cards) <ArrowRight size={13} />
              </button>
            )}
          </div>
        </Reveal>
      ) : (
        <div className={`deck-grid ${list ? 'list-view' : ''}`}>
          {decks.map((deck, index) => {
            const cards = store.cards.filter((c) => c.deckId === deck.id);
            const due = store.getDueCards(deck.id).length;
            const Icon = index % 2 === 0 ? Sigma : Brain;
            return (
              <Reveal
                as="article"
                variant="up"
                delay={Math.min(index * 70, 280)}
                className="deck-card"
                key={deck.id}
              >
                <div className="row between">
                  <span className={`deck-icon deck-icon-${index % 2}`}>
                    <Icon size={23} strokeWidth={1.4} />
                  </span>
                  <div className="row">
                    <span className={`due-badge ${!due ? 'clear' : ''}`}>
                      {due ? `${due} due today` : cards.length ? 'All caught up' : 'Empty'}
                    </span>
                    <div className="menu-wrap">
                      <button
                        className="icon"
                        aria-label={`Options for ${deck.name}`}
                        aria-expanded={menu === deck.id}
                        onClick={() => setMenu(menu === deck.id ? null : deck.id)}
                      >
                        <MoreHorizontal size={18} />
                      </button>
                      {menu === deck.id && (
                        <div className="context-menu">
                          <button
                            onClick={() => {
                              setEditDeck(deck);
                              setMenu(null);
                            }}
                          >
                            <Pencil size={13} /> Edit deck
                          </button>
                          <button
                            onClick={() => {
                              setBrowse(deck);
                              setMenu(null);
                            }}
                          >
                            <BookOpen size={13} /> Browse cards
                          </button>
                          <button
                            className="danger"
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Delete “${deck.name}” and its ${cards.length} cards?`
                                )
                              ) {
                                try {
                                  store.deleteDeck(deck.id);
                                  if (browse?.id === deck.id) setBrowse(null);
                                } catch (e) {
                                  setError((e as Error).message);
                                }
                              }
                              setMenu(null);
                            }}
                          >
                            <Trash2 size={13} /> Delete deck
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                <button className="deck-title" onClick={() => setBrowse(deck)}>
                  <h3>{deck.name}</h3>
                </button>
                <p>{deck.description || 'A home for your next great idea.'}</p>
                <div className="deck-meta">
                  <span>
                    <Layers size={12} />
                    {cards.length} card{cards.length === 1 ? '' : 's'}
                  </span>
                  <span>{cards.filter((c) => c.box >= 4).length} well remembered</span>
                </div>
                <div className="micro-bar" aria-label="Mastery distribution">
                  {[1, 2, 3, 4, 5].map((box) => (
                    <span
                      key={box}
                      style={{
                        flex: cards.filter((c) => c.box === box).length || 0,
                        background: `rgba(212,175,55,${0.18 + box * 0.15})`,
                      }}
                    />
                  ))}
                </div>
                <div className="deck-actions">
                  <button
                    className="text-button"
                    onClick={() => setEditor({ deckId: deck.id })}
                  >
                    <Plus size={14} /> Add card
                  </button>
                  <button
                    className="study-link"
                    disabled={!due}
                    onClick={() => study(deck.id)}
                  >
                    {due ? 'Study now' : 'Up to date'}
                    <ArrowRight size={16} />
                  </button>
                </div>
              </Reveal>
            );
          })}
          <Reveal variant="up" delay={Math.min(decks.length * 70, 320)}>
            <button className="new-deck-card" onClick={() => setEditDeck('new')} style={{ width: '100%' }}>
              <span>
                <Plus size={23} strokeWidth={1} />
              </span>
              <h3>Room for something new.</h3>
              <p>A language. An idea. A better you.</p>
              <small>
                Create a deck <ArrowRight size={12} />
              </small>
            </button>
          </Reveal>
        </div>
      )}

      {!decks.length && search && store.decks.length > 0 && (
        <p className="muted" style={{ marginTop: 18 }}>
          No decks match “{search}”.
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {editDeck && (
        <DeckModal
          deck={editDeck === 'new' ? undefined : editDeck}
          close={() => setEditDeck(null)}
        />
      )}
      {browse && !editor && (
        <Modal title={browse.name} close={() => setBrowse(null)} wide>
          {browsedCards.length === 0 ? (
            <p className="muted intro">
              This deck has no cards yet. Add your first prompt or import a CSV/TSV file.
            </p>
          ) : (
            <div className="browse-list">
              {browsedCards.map((c) => (
                <div className="browse-card" key={c.id}>
                  <div>
                    <span className="eyebrow">
                      BOX {c.box} · {c.interval} DAY INTERVAL · EASE {c.easeFactor.toFixed(2)}
                    </span>
                    <CardContent text={c.front} />
                  </div>
                  <div className="row">
                    <button
                      className="icon"
                      aria-label="Edit card"
                      onClick={() => setEditor({ deckId: browse.id, card: c })}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      className="icon danger"
                      aria-label="Delete card"
                      onClick={() => {
                        if (window.confirm('Delete this card and its review history?')) {
                          try {
                            store.deleteCard(c.id);
                          } catch (e) {
                            setError((e as Error).message);
                          }
                        }
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <button className="primary" onClick={() => setEditor({ deckId: browse.id })}>
            <Plus size={15} /> Add a card
          </button>
        </Modal>
      )}
      {editor && <CardModal {...editor} close={() => setEditor(null)} />}
    </section>
  );
}

function DeckModal({ deck, close }: { deck?: Deck; close: () => void }) {
  const store = useSRSStore();
  const cloud = useCloudAuth();
  const [name, setName] = useState(deck?.name ?? '');
  const [description, setDescription] = useState(deck?.description ?? '');
  const [error, setError] = useState('');

  return (
    <Modal title={deck ? 'A fresh perspective.' : 'Start a new collection.'} close={close}>
      <form
        className="deck-form"
        onSubmit={(e) => {
          e.preventDefault();
          try {
            if (deck) store.updateDeck(deck.id, name, description);
            else store.createDeck(name, description);
            close();
          } catch (e) {
            setError((e as Error).message);
          }
        }}
      >
        <label>
          DECK NAME
          <input
            autoFocus
            required
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="What are you curious about?"
          />
        </label>
        <label>
          A FEW WORDS ABOUT IT
          <textarea
            maxLength={400}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Give this collection a little context."
          />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="primary" disabled={!name.trim()}>
          {deck ? 'Save changes' : 'Create deck'}
          <ArrowRight size={15} />
        </button>
      </form>
    </Modal>
  );
}
