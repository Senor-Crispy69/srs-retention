import { useState } from 'react';
import { Check, Download, FileJson, Sparkles, Trash2, Upload } from 'lucide-react';
import { useSRSStore } from '../../store/useSRSStore';
import { useCloudAuth } from '../../firebase/cloudStore';
import { Modal } from '../layout/Modal';

export function download(text: string, name: string, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function PortabilityDrawer({ close }: { close: () => void }) {
  const store = useSRSStore();
  const cloud = useCloudAuth();
  const [deck, setDeck] = useState(store.decks[0]?.id ?? '__new__');
  const [newDeckName, setNewDeckName] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [drag, setDrag] = useState(false);
  const [pending, setPending] = useState<{ name: string; text: string } | null>(null);

  const read = async (file?: File) => {
    if (!file) return;
    setError('');
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error('Choose a file smaller than 10 MB.');
      if (!/\.(json|csv|tsv)$/i.test(file.name)) {
        throw new Error('Use a .json, .csv, or .tsv file.');
      }
      const baseName = file.name.replace(/\.(json|csv|tsv)$/i, '').replace(/[_-]+/g, ' ').trim();
      if (!store.decks.length) {
        setDeck('__new__');
      } else if (deck === '__new__' && store.decks[0]) {
        setDeck(store.decks[0].id);
      }
      if (!newDeckName) {
        setNewDeckName(baseName || 'Imported deck');
      }
      setPending({ name: file.name, text: await file.text() });
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const apply = () => {
    if (!pending) return;
    try {
      let count = 0;
      if (/\.json$/i.test(pending.name)) {
        count = store.importJSON(pending.text);
      } else if (deck === '__new__' || !store.decks.length) {
        const res = store.importDelimitedIntoNewDeck(pending.text, newDeckName || 'Imported deck');
        count = res.count;
        setDeck(res.deck.id);
      } else {
        count = store.importDelimited(pending.text, deck);
      }
      setStatus(`${count} card${count === 1 ? '' : 's'} imported. Your existing library is intact.`);
      setPending(null);
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <Modal title="Knowledge travels." close={close}>
      <p className="muted intro">
        Your library belongs to you. Back it up, bring it along, or import cards from a file.
      </p>
      <button
        className="export-card"
        onClick={() =>
          download(store.exportJSON(), `recall-backup-${new Date().toISOString().slice(0, 10)}.json`)
        }
      >
        <FileJson size={25} />
        <span>
          <strong>Export your library</strong>
          <small>
            {store.decks.length} decks · {store.cards.length} cards · {store.reviews.length} reviews
          </small>
        </span>
        <Download size={18} />
      </button>

      <div
        className={`dropzone ${drag ? 'dragging' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          void read(e.dataTransfer.files[0]);
        }}
      >
        <Upload size={28} />
        <h3>Drop a little knowledge here.</h3>
        <p>JSON backups or two-column CSV / TSV</p>
        <label className="secondary file-button">
          Choose a file
          <input
            type="file"
            accept=".json,.csv,.tsv"
            onChange={(e) => void read(e.target.files?.[0])}
          />
        </label>
      </div>

      {pending && (
        <div className="import-confirm">
          <strong>{pending.name}</strong>
          {!/\.json$/i.test(pending.name) && (
            <>
              <label>
                DESTINATION DECK
                <select value={deck} onChange={(e) => setDeck(e.target.value)}>
                  {store.decks.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                  <option value="__new__">+ Create a new deck</option>
                </select>
              </label>
              {(deck === '__new__' || !store.decks.length) && (
                <label>
                  NEW DECK NAME
                  <input
                    value={newDeckName}
                    onChange={(e) => setNewDeckName(e.target.value)}
                    placeholder="Imported deck name"
                  />
                </label>
              )}
            </>
          )}
          <p className="muted small">
            JSON merges as new decks. CSV/TSV adds cards to the chosen deck. Optional header:
            front,back.
          </p>
          <button className="primary" onClick={apply}>
            <Check size={15} /> Import cards
          </button>
        </div>
      )}

      <div className="row between" style={{ marginTop: 16, flexWrap: 'wrap', gap: 10 }}>
        {!cloud.user && (
          <button
            type="button"
            className="secondary"
            onClick={() => {
              const added = store.loadStarterDecks();
              setStatus(
                added
                  ? `Added ${added} starter cards across 2 sample decks.`
                  : 'Starter decks are already in your library.'
              );
              setError('');
            }}
          >
            <Sparkles size={14} /> Load starter decks
          </button>
        )}
        {store.decks.length > 0 && (
          <button
            type="button"
            className="text-button danger"
            onClick={() => {
              if (
                window.confirm(
                  'Clear all decks, cards, and review logs from this browser? Export a backup first if needed.'
                )
              ) {
                store.clearLibrary();
                setStatus('Library cleared.');
                setError('');
              }
            }}
          >
            <Trash2 size={13} /> Clear library
          </button>
        )}
      </div>

      {store.warning && (
        <div className="recovery">
          <p>{store.warning}</p>
          <button
            className="secondary"
            onClick={() => download(store.recoveryJSON(), 'recall-recovery.json')}
          >
            Download recovery data
          </button>
          <button
            className="text-button danger"
            onClick={() => {
              if (window.confirm('Reset local data after saving your recovery file?')) {
                store.resetStorage();
                setStatus('Local storage reset.');
              }
            }}
          >
            Reset damaged storage
          </button>
        </div>
      )}

      <p role="status" className={error ? 'error' : 'success'} style={{ marginTop: 14 }}>
        {error || status}
      </p>
      <p className="privacy-note">Files are processed on your device. Nothing is uploaded.</p>
    </Modal>
  );
}
