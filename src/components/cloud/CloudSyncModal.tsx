import { useState } from 'react';
import {
  Check,
  Cloud,
  CloudDownload,
  CloudUpload,
  LogOut,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { Modal } from '../layout/Modal';
import { useCloudAuth } from '../../firebase/cloudStore';
import { useSRSStore } from '../../store/useSRSStore';

export function GoogleMark() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"
      />
      <path
        fill="#34A853"
        d="M3.5 7.4l3.2 2.3C7.6 7.6 9.6 6 12 6c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4 8.3 2.4 5.1 4.5 3.5 7.4z"
      />
      <path
        fill="#FBBC05"
        d="M12 21.6c2.6 0 4.8-.9 6.4-2.3l-3-2.5c-.8.6-1.9 1-3.4 1-2.6 0-4.8-1.7-5.6-4.1l-3.2 2.5c1.6 3.2 4.9 5.4 8.8 5.4z"
      />
      <path
        fill="#4285F4"
        d="M21.2 12.2c0-.6-.1-1.1-.2-1.6H12v3.9h5.5c-.3 1.4-1.1 2.5-2.1 3.2l3 2.5c1.8-1.6 2.8-4 2.8-8z"
      />
    </svg>
  );
}

export function CloudSyncModal({
  close,
  openPrefs,
}: {
  close: () => void;
  openPrefs: () => void;
}) {
  const cloud = useCloudAuth();
  const store = useSRSStore();
  const [feedback, setFeedback] = useState('');
  const [err, setErr] = useState('');

  const handleSignIn = async () => {
    setErr('');
    setFeedback('');
    try {
      await cloud.signInWithGoogle();
      setFeedback('Signed in with Google. All mock data has been removed.');
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  const handleSaveCloud = async () => {
    setErr('');
    setFeedback('');
    try {
      await cloud.saveToCloud();
      setFeedback(
        `Saved ${store.decks.length} deck${store.decks.length === 1 ? '' : 's'}, ${store.cards.length} card${store.cards.length === 1 ? '' : 's'}, and ${store.reviews.length} review${store.reviews.length === 1 ? '' : 's'} to Cloud Firestore.`
      );
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  const handleRestoreCloud = async () => {
    setErr('');
    setFeedback('');
    try {
      const count = await cloud.restoreFromCloud();
      setFeedback(`Synced from Cloud Firestore (${count} card${count === 1 ? '' : 's'} in library).`);
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  return (
    <Modal title="Cloud Store & Account." close={close}>
      {!cloud.user ? (
        <div className="cloud-panel">
          <p className="muted intro">
            Sign in with Google to back up and sync your decks, spaced-repetition schedules, and
            review history securely to Cloud Firestore. Any mock starter data is deleted immediately
            upon sign-in.
          </p>
          <button
            type="button"
            className="primary google-signin-btn"
            style={{ width: '100%' }}
            disabled={cloud.signingIn}
            onClick={() => void handleSignIn()}
          >
            <GoogleMark />
            {cloud.signingIn ? 'Signing in…' : 'Continue with Google'}
          </button>
          <div className="cloud-meta-row">
            <span>
              <ShieldCheck size={13} /> Private per-user Firestore storage
            </span>
            <button
              type="button"
              className="text-button"
              onClick={() => {
                close();
                openPrefs();
              }}
            >
              <SlidersHorizontal size={12} /> Local preferences
            </button>
          </div>
        </div>
      ) : (
        <div className="cloud-panel">
          <div className="cloud-account-card">
            <div className="row" style={{ gap: 12 }}>
              {cloud.user.photoURL ? (
                <img
                  src={cloud.user.photoURL}
                  alt={cloud.user.displayName ?? 'User avatar'}
                  className="cloud-avatar-img"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <span className="avatar">
                  {(cloud.user.displayName?.[0] ?? cloud.user.email?.[0] ?? 'U').toUpperCase()}
                </span>
              )}
              <div style={{ minWidth: 0 }}>
                <strong style={{ display: 'block', fontSize: 13 }}>
                  {cloud.user.displayName || 'Google Account'}
                </strong>
                <span className="muted small" style={{ display: 'block' }}>
                  {cloud.user.email}
                </span>
              </div>
            </div>
            <span className={`cloud-badge ${cloud.syncStatus}`}>
              {cloud.syncStatus === 'syncing' ? (
                <>
                  <RefreshCw size={11} className="spin" /> Syncing
                </>
              ) : cloud.syncStatus === 'synced' && !cloud.dirty ? (
                <>
                  <Check size={11} /> Synced
                </>
              ) : (
                <>
                  <Cloud size={11} /> {cloud.dirty ? 'Unsaved changes' : 'Ready'}
                </>
              )}
            </span>
          </div>

          <div className="cloud-stats-strip">
            <div>
              <span className="mono dim">DECKS</span>
              <strong>{store.decks.length}</strong>
            </div>
            <div>
              <span className="mono dim">CARDS</span>
              <strong>{store.cards.length}</strong>
            </div>
            <div>
              <span className="mono dim">REVIEWS</span>
              <strong>{store.reviews.length}</strong>
            </div>
          </div>

          <div className="cloud-actions-stack">
            <button
              type="button"
              className="primary"
              disabled={cloud.syncStatus === 'syncing'}
              onClick={() => void handleSaveCloud()}
            >
              <CloudUpload size={15} />
              {cloud.syncStatus === 'syncing' ? 'Storing to Cloud…' : 'Store Data in Cloud'}
            </button>
            <button
              type="button"
              className="secondary"
              disabled={cloud.syncStatus === 'syncing'}
              onClick={() => void handleRestoreCloud()}
            >
              <CloudDownload size={14} /> Pull Latest from Cloud
            </button>
          </div>

          {cloud.lastSyncedAt && (
            <p className="muted small" style={{ marginTop: 12, textAlign: 'center' }}>
              Last synced {new Date(cloud.lastSyncedAt).toLocaleTimeString()}
            </p>
          )}

          <div className="cloud-meta-row">
            <button
              type="button"
              className="text-button"
              onClick={() => {
                close();
                openPrefs();
              }}
            >
              <SlidersHorizontal size={12} /> Preferences
            </button>
            <button
              type="button"
              className="text-button danger"
              onClick={() => {
                void cloud.signOut();
                close();
              }}
            >
              <LogOut size={12} /> Sign out
            </button>
          </div>
        </div>
      )}

      {(err || cloud.error || feedback) && (
        <p role="status" className={err || cloud.error ? 'error' : 'success'} style={{ marginTop: 14 }}>
          {err || cloud.error || feedback}
        </p>
      )}
    </Modal>
  );
}
