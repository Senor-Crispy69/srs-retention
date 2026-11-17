import { Flame, Activity, Target, ArrowUpRight } from 'lucide-react';
import { getTelemetry, useSRSStore } from '../../store/useSRSStore';
import { LineReveal, Reveal } from '../layout/Reveal';

export function TelemetryPanel({ onOpenInsights }: { onOpenInsights?: () => void }) {
  const state = useSRSStore();
  const stats = getTelemetry(state);
  const labels = ['New', 'Learning', 'Review', 'Consolidated', 'Mastered'];

  return (
    <section className="telemetry">
      <div className="section-title">
        <div>
          <Reveal variant="up" delay={0}>
            <span className="eyebrow">THE COMPOUND EFFECT</span>
          </Reveal>
          <h2>
            <LineReveal delay={70}>A little, every day.</LineReveal>
          </h2>
        </div>
        <Reveal variant="up" delay={120}>
          {onOpenInsights ? (
            <button className="text-button insights-link" onClick={onOpenInsights}>
              Explore full insights <ArrowUpRight size={13} />
            </button>
          ) : (
            <span className="muted small">
              Your last 90 days <ArrowUpRight size={13} />
            </span>
          )}
        </Reveal>
      </div>

      <div className="telemetry-grid">
        <Reveal variant="up" delay={80} className="panel activity-panel">
          <div className="row between">
            <h3>
              <Activity size={15} /> A practice that adds up
            </h3>
            <span className="mono muted">{state.reviews.length} REVIEWS</span>
          </div>
          <div className="heatmap" aria-label="90-day review activity">
            {stats.activity.map((day) => (
              <div
                key={day.date}
                tabIndex={0}
                title={`${day.label}: ${day.count} reviews`}
                aria-label={`${day.label}: ${day.count} reviews`}
                style={{
                  background: day.count
                    ? `rgba(212,175,55,${Math.min(0.95, 0.2 + day.count * 0.08)})`
                    : undefined,
                }}
              />
            ))}
          </div>
          <div className="heat-legend">
            <span>Consistency over intensity.</span>
            <span>
              Less <i />
              <i />
              <i />
              <i /> More
            </span>
          </div>
        </Reveal>

        <Reveal variant="up" delay={160} className="panel mastery-panel">
          <div className="row between">
            <h3>
              <Target size={15} /> From new to second nature
            </h3>
            <span className="mono muted">{state.cards.length} CARDS · 5 BOXES</span>
          </div>
          <div className="mastery-bars">
            {stats.boxes.map((count, i) => (
              <div key={i}>
                <div className="mastery-track">
                  <span
                    style={{
                      height: `${state.cards.length ? Math.max(6, (count / Math.max(1, ...stats.boxes)) * 100) : 4}%`,
                      opacity: state.cards.length ? 0.25 + i * 0.18 : 0.12,
                    }}
                  />
                </div>
                <b>{count}</b>
                <small>{labels[i]}</small>
              </div>
            ))}
          </div>
        </Reveal>
      </div>

      <Reveal variant="up" delay={220} className="quiet-note">
        <Flame size={13} />{' '}
        {stats.streak
          ? `${stats.streak} day${stats.streak === 1 ? '' : 's'} of showing up. Keep that quiet momentum.`
          : state.cards.length
            ? 'Your next review is the start of a steady rhythm.'
            : 'Add a deck or import cards to begin tracking your memory.'}
      </Reveal>
    </section>
  );
}
