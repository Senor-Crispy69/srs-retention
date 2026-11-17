import { useState } from 'react';
import { Check, SlidersHorizontal, Sparkles } from 'lucide-react';
import { Modal } from './Modal';
import { usePrefs } from '../../store/usePrefs';

export function PreferencesModal({ close }: { close: () => void }) {
  const prefs = usePrefs();
  const [name, setName] = useState(prefs.displayName);
  const [goal, setGoal] = useState(String(prefs.dailyGoal));
  const [reduced, setReduced] = useState(prefs.reducedMotion);
  const [saved, setSaved] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedGoal = Math.max(1, Math.min(500, Math.round(Number(goal) || 20)));
    prefs.updatePrefs({
      displayName: name,
      dailyGoal: parsedGoal,
      reducedMotion: reduced,
    });
    setSaved(true);
    setTimeout(close, 240);
  };

  return (
    <Modal title="Workspace preferences." close={close}>
      <p className="muted intro">
        Saved locally in this browser. Customize your study rhythm and visual performance.
      </p>
      <form className="deck-form" onSubmit={submit}>
        <label>
          DISPLAY NAME (OPTIONAL)
          <input
            value={name}
            maxLength={40}
            onChange={(e) => setName(e.target.value)}
            placeholder="Used only for your local header initials"
          />
        </label>
        <label>
          DAILY REVIEW GOAL (CARDS / DAY)
          <input
            type="number"
            min={1}
            max={500}
            required
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
          />
        </label>
        <label className="pref-toggle">
          <span className="row">
            <Sparkles size={14} />
            <span>
              <strong>Reduce scroll & reveal motion</strong>
              <small>Instant text rendering for slower computers or battery mode</small>
            </span>
          </span>
          <input
            type="checkbox"
            checked={reduced}
            onChange={(e) => setReduced(e.target.checked)}
          />
        </label>
        <div className="row between" style={{ marginTop: 6 }}>
          <span className="muted small row">
            <SlidersHorizontal size={13} />
            {saved ? 'Preferences updated.' : 'Applies immediately on this device.'}
          </span>
          <button className="primary" type="submit">
            <Check size={15} /> Save preferences
          </button>
        </div>
      </form>
    </Modal>
  );
}
