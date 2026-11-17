import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  CalendarClock,
  Clock,
  Flame,
  Gauge,
  History,
  Layers,
  Sparkles,
  Target,
} from 'lucide-react';
import { getInsightsData, useSRSStore, type InsightsRange } from '../../store/useSRSStore';
import { usePrefs } from '../../store/usePrefs';
import { useCloudAuth } from '../../firebase/cloudStore';
import type { Grade } from '../../types/srs';
import { LineReveal, Reveal } from '../layout/Reveal';

const GRADE_META: Record<Grade, { label: string; color: string }> = {
  1: { label: 'Again', color: '#d49387' },
  2: { label: 'Hard', color: '#c9ac6d' },
  3: { label: 'Good', color: '#d4af37' },
  4: { label: 'Easy', color: '#a5bb8e' },
};

function formatRelative(ts: number, now = Date.now()): string {
  const diff = Math.max(0, now - ts);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function stripMarkdown(input: string): string {
  return input
    .replace(/\{\{c\d+::([\s\S]*?)\}\}/g, '$1')
    .replace(/==([^=\n]+)==/g, '$1')
    .replace(/\$\$[\s\S]+?\$\$|\$[^$\n]+?\$/g, '[math]')
    .replace(/[*_`#>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function InsightsView({
  study,
  goToLibrary,
  openPrefs,
}: {
  study: (deckId?: string) => void;
  goToLibrary: () => void;
  openPrefs: () => void;
}) {
  const store = useSRSStore();
  const prefs = usePrefs();
  const cloud = useCloudAuth();
  const [range, setRange] = useState<InsightsRange>(30);
  const [deckId, setDeckId] = useState<string>('');
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const insights = useMemo(
    () => getInsightsData(store, { range, deckId: deckId || undefined }),
    [store, range, deckId]
  );

  const maxForecast = Math.max(1, ...insights.forecast.map((d) => d.count));
  const maxBox = Math.max(1, ...insights.boxes.map((b) => b.count));
  const goalPct = Math.min(100, Math.round((insights.todayCount / prefs.dailyGoal) * 100));
  const activeDay =
    insights.activity.find((d) => d.date === selectedDay) ?? insights.activity.at(-1) ?? null;

  return (
    <section className="insights-page">
      <header className="insights-hero">
        <div>
          <Reveal variant="up" delay={0}>
            <span className="eyebrow">
              <span className="gold-line" /> MEMORY TELEMETRY & ANALYTICS
            </span>
          </Reveal>
          <h1>
            <LineReveal delay={80}>How your knowledge</LineReveal>
            <LineReveal delay={170}>
              <em>compounds.</em>
            </LineReveal>
          </h1>
          <Reveal variant="up" delay={250}>
            <p className="insights-subtitle">
              Real-time metrics computed directly from your local cards, intervals, and review logs.
            </p>
          </Reveal>
        </div>

        <Reveal variant="up" delay={200} className="insights-controls">
          <label className="insights-select">
            <span className="mono muted">SCOPE</span>
            <select
              aria-label="Filter insights by deck"
              value={deckId}
              onChange={(e) => setDeckId(e.target.value)}
            >
              <option value="">All decks ({store.decks.length})</option>
              {store.decks.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
          <div className="range-tabs" role="group" aria-label="Time range">
            {(
              [
                [7, '7D'],
                [30, '30D'],
                [90, '90D'],
                ['all', 'ALL'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={String(val)}
                className={range === val ? 'active' : ''}
                onClick={() => setRange(val)}
              >
                {label}
              </button>
            ))}
          </div>
        </Reveal>
      </header>

      {store.cards.length === 0 ? (
        <Reveal variant="up" delay={260} className="panel insights-empty">
          <Sparkles size={28} strokeWidth={1.3} />
          <h2>No telemetry recorded yet.</h2>
          <p className="muted">
            Your insights dashboard tracks retention rate, 14-day review load, Leitner mastery, and
            card ease factors as soon as you add cards and begin reviewing.
          </p>
          <div className="row" style={{ justifyContent: 'center', marginTop: 18, flexWrap: 'wrap' }}>
            <button className="primary" onClick={goToLibrary}>
              <BookOpen size={15} /> Go to library
            </button>
            {!cloud.user && (
              <button
                className="secondary"
                onClick={() => {
                  store.loadStarterDecks();
                }}
              >
                Load starter decks (16 cards)
              </button>
            )}
          </div>
        </Reveal>
      ) : (
        <>
          {/* KPI Grid */}
          <div className="insights-kpis">
            <Reveal variant="up" delay={60} className="panel kpi-card">
              <div className="row between">
                <span className="kpi-label">
                  <Target size={14} /> Daily goal
                </span>
                <button className="text-button mono" onClick={openPrefs}>
                  EDIT GOAL
                </button>
              </div>
              <strong>
                {insights.todayCount}
                <small>/ {prefs.dailyGoal} today</small>
              </strong>
              <div className="kpi-bar">
                <span style={{ width: `${goalPct}%` }} />
              </div>
              <p className="muted">
                {insights.todayCount >= prefs.dailyGoal
                  ? 'Daily goal reached.'
                  : `${prefs.dailyGoal - insights.todayCount} more to hit today’s target.`}
              </p>
            </Reveal>

            <Reveal variant="up" delay={120} className="panel kpi-card">
              <div className="row between">
                <span className="kpi-label">
                  <Award size={14} /> Recall retention
                </span>
                <span className="mono muted">
                  {range === 'all' ? 'ALL TIME' : `${range} DAYS`}
                </span>
              </div>
              <strong>
                {insights.retentionRate === null ? '—' : `${insights.retentionRate}%`}
              </strong>
              <p className="muted">
                {insights.totalReviewsInRange > 0
                  ? `${insights.passedInRange} of ${insights.totalReviewsInRange} reviews recalled.`
                  : 'Complete a review to calculate retention.'}
              </p>
            </Reveal>

            <Reveal variant="up" delay={180} className="panel kpi-card">
              <div className="row between">
                <span className="kpi-label">
                  <Flame size={14} /> Study rhythm
                </span>
                <span className="mono muted">BEST {insights.longestStreak}D</span>
              </div>
              <strong>
                {insights.currentStreak}
                <small> day streak</small>
              </strong>
              <p className="muted">
                {insights.totalReviewsAllTime} total reviews logged across{' '}
                {insights.totalDecks} deck{insights.totalDecks === 1 ? '' : 's'}.
              </p>
            </Reveal>

            <Reveal variant="up" delay={240} className="panel kpi-card">
              <div className="row between">
                <span className="kpi-label">
                  <CalendarClock size={14} /> Queue load
                </span>
                <span className="mono muted">NEXT 7D: {insights.dueNext7Days}</span>
              </div>
              <strong>
                {insights.dueNow}
                <small> due now</small>
              </strong>
              <p className="muted">
                {insights.dueTomorrow} scheduled tomorrow · {insights.dueNext7Days} within 7 days.
              </p>
            </Reveal>

            <Reveal variant="up" delay={300} className="panel kpi-card">
              <div className="row between">
                <span className="kpi-label">
                  <Gauge size={14} /> Memory stability
                </span>
                <span className="mono muted">SM-2 EASE</span>
              </div>
              <strong>
                {insights.avgEaseFactor === null ? '—' : insights.avgEaseFactor.toFixed(2)}
                <small> ease</small>
              </strong>
              <p className="muted">
                {insights.avgIntervalDays === null
                  ? 'No active review intervals yet.'
                  : `Average interval of ${insights.avgIntervalDays} days across active cards.`}
              </p>
            </Reveal>

            <Reveal variant="up" delay={360} className="panel kpi-card">
              <div className="row between">
                <span className="kpi-label">
                  <Layers size={14} /> Long-term mastery
                </span>
                <span className="mono muted">BOX 4–5</span>
              </div>
              <strong>
                {insights.masteredPct}%
                <small>
                  {' '}
                  ({insights.masteredCount}/{insights.totalCards})
                </small>
              </strong>
              <p className="muted">
                Cards with intervals of 14+ days are consolidated or mastered.
              </p>
            </Reveal>
          </div>

          {/* Row 1: Activity Heatmap + 14-Day Forecast */}
          <div className="insights-grid-2">
            <Reveal variant="up" delay={100} className="panel activity-panel">
              <div className="row between">
                <h3>
                  <Activity size={15} /> Review activity
                </h3>
                <span className="mono muted">
                  LAST {insights.activity.length} DAYS · {insights.totalReviewsAllTime} REVIEWS
                </span>
              </div>
              <div className="heatmap" aria-label="Review activity calendar">
                {insights.activity.map((day) => (
                  <button
                    type="button"
                    key={day.date}
                    className={`heat-cell ${activeDay?.date === day.date ? 'selected' : ''}`}
                    title={`${day.label}: ${day.count} reviews`}
                    aria-label={`${day.label}: ${day.count} reviews`}
                    onClick={() => setSelectedDay(day.date)}
                    onFocus={() => setSelectedDay(day.date)}
                    style={{
                      background: day.count
                        ? `rgba(212,175,55,${Math.min(0.95, 0.22 + day.count * 0.08)})`
                        : undefined,
                    }}
                  />
                ))}
              </div>
              <div className="heat-legend">
                <span>
                  {activeDay
                    ? `${activeDay.label}: ${activeDay.count} review${activeDay.count === 1 ? '' : 's'}${
                        activeDay.retention !== null ? ` (${activeDay.retention}% recalled)` : ''
                      }`
                    : 'Select any square to inspect daily details.'}
                </span>
                <span>
                  Less <i />
                  <i />
                  <i />
                  <i /> More
                </span>
              </div>
            </Reveal>

            <Reveal variant="up" delay={180} className="panel forecast-panel">
              <div className="row between">
                <h3>
                  <CalendarClock size={15} /> 14-day review forecast
                </h3>
                <span className="mono muted">UPCOMING DUE SCHEDULE</span>
              </div>
              <div className="forecast-bars" aria-label="14-day upcoming card forecast">
                {insights.forecast.map((day) => (
                  <div key={day.dateKey} className="forecast-col" title={`${day.fullLabel}: ${day.count} cards`}>
                    <span className="forecast-count mono">{day.count || ''}</span>
                    <div className="forecast-track">
                      <span
                        style={{
                          height: `${day.count ? Math.max(8, (day.count / maxForecast) * 100) : 0}%`,
                        }}
                      />
                    </div>
                    <small>{day.offset % 2 === 0 || day.offset === 1 ? day.shortLabel : ''}</small>
                  </div>
                ))}
              </div>
              <p className="muted small" style={{ marginTop: 14 }}>
                Shows cards due based on current SM-2 intervals. Today includes any overdue backlog.
              </p>
            </Reveal>
          </div>

          {/* Row 2: 5-Box Leitner + Grade Distribution */}
          <div className="insights-grid-2">
            <Reveal variant="up" delay={100} className="panel mastery-panel">
              <div className="row between">
                <h3>
                  <Target size={15} /> 5-Box mastery distribution
                </h3>
                <span className="mono muted">{insights.totalCards} CARDS</span>
              </div>
              <div className="mastery-bars">
                {insights.boxes.map((b, i) => (
                  <div key={b.box}>
                    <div className="mastery-track">
                      <span
                        style={{
                          height: `${Math.max(5, (b.count / maxBox) * 100)}%`,
                          opacity: 0.25 + i * 0.18,
                        }}
                      />
                    </div>
                    <b>{b.count}</b>
                    <small>{b.label}</small>
                    <span className="mono dim" style={{ fontSize: 8 }}>
                      {b.pct}% · {b.range}
                    </span>
                  </div>
                ))}
              </div>
            </Reveal>

            <Reveal variant="up" delay={180} className="panel grades-panel">
              <div className="row between">
                <h3>
                  <Gauge size={15} /> Answer grading distribution
                </h3>
                <span className="mono muted">{insights.totalReviewsInRange} REVIEWS</span>
              </div>
              {insights.totalReviewsInRange === 0 ? (
                <div className="panel-empty">
                  <p className="muted small">
                    No reviews recorded in this period yet. Grade cards during a study session to see
                    Again / Hard / Good / Easy proportions.
                  </p>
                </div>
              ) : (
                <>
                  <div className="grade-stacked-bar" aria-label="Grade proportions">
                    {([1, 2, 3, 4] as Grade[]).map((g) => {
                      const pct = (insights.gradeCounts[g] / insights.totalReviewsInRange) * 100;
                      return pct > 0 ? (
                        <span
                          key={g}
                          style={{ width: `${pct}%`, background: GRADE_META[g].color }}
                          title={`${GRADE_META[g].label}: ${insights.gradeCounts[g]} (${Math.round(pct)}%)`}
                        />
                      ) : null;
                    })}
                  </div>
                  <div className="grade-breakdown-list">
                    {([1, 2, 3, 4] as Grade[]).map((g) => {
                      const count = insights.gradeCounts[g];
                      const pct = Math.round((count / insights.totalReviewsInRange) * 100);
                      return (
                        <div key={g} className="grade-breakdown-row">
                          <span className="row">
                            <i className="grade-dot" style={{ background: GRADE_META[g].color }} />
                            <span>{GRADE_META[g].label}</span>
                            <kbd>{g}</kbd>
                          </span>
                          <span className="mono muted">
                            {count} ({pct}%)
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </Reveal>
          </div>

          {/* Row 3: Deck Performance Breakdown */}
          <Reveal variant="up" delay={120} className="panel deck-health-panel">
            <div className="row between" style={{ marginBottom: 18 }}>
              <h3>
                <BookOpen size={15} /> Deck-by-deck performance
              </h3>
              <span className="mono muted">{insights.deckBreakdown.length} DECKS</span>
            </div>
            <div className="deck-table-wrap">
              <table className="deck-table">
                <thead>
                  <tr>
                    <th>Deck</th>
                    <th>Cards</th>
                    <th>Due</th>
                    <th>Mastery</th>
                    <th>Avg Ease</th>
                    <th>Retention</th>
                    <th>Last Studied</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {insights.deckBreakdown.map((row) => (
                    <tr key={row.deck.id}>
                      <td>
                        <strong>{row.deck.name}</strong>
                      </td>
                      <td className="mono">{row.totalCards}</td>
                      <td className="mono">
                        <span className={`due-pill ${row.dueCount ? 'has-due' : ''}`}>
                          {row.dueCount}
                        </span>
                      </td>
                      <td className="mono">{row.masteryPct}%</td>
                      <td className="mono">{row.avgEase !== null ? row.avgEase.toFixed(2) : '—'}</td>
                      <td className="mono">
                        {row.retentionPct !== null ? `${row.retentionPct}%` : '—'}
                      </td>
                      <td className="mono muted">
                        {row.lastReviewedAt ? formatRelative(row.lastReviewedAt) : 'Not yet'}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          className="study-link"
                          disabled={!row.dueCount}
                          onClick={() => study(row.deck.id)}
                        >
                          {row.dueCount ? 'Study' : 'Caught up'} <ArrowRight size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Reveal>

          {/* Row 4: Challenging Cards + Recent Activity */}
          <div className="insights-grid-2">
            <Reveal variant="up" delay={120} className="panel attention-panel">
              <div className="row between" style={{ marginBottom: 16 }}>
                <h3>
                  <AlertTriangle size={15} /> Needs attention
                </h3>
                <span className="mono muted">LOWEST EASE / LAPSES</span>
              </div>
              {insights.challengingCards.length === 0 ? (
                <p className="muted small">
                  No struggling or lapsed cards yet. Cards marked Again or with ease below 2.40 will
                  surface here for review.
                </p>
              ) : (
                <div className="insight-list">
                  {insights.challengingCards.map(({ card, deckName, lapses }) => (
                    <div key={card.id} className="insight-list-row">
                      <div style={{ minWidth: 0 }}>
                        <span className="mono dim">{deckName}</span>
                        <p className="insight-card-snippet">{stripMarkdown(card.front)}</p>
                      </div>
                      <div className="row" style={{ flexShrink: 0 }}>
                        <span className="mono muted">
                          {lapses ? `${lapses} lapse${lapses === 1 ? '' : 's'} · ` : ''}
                          {card.easeFactor.toFixed(2)} ease
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Reveal>

            <Reveal variant="up" delay={180} className="panel recent-panel">
              <div className="row between" style={{ marginBottom: 16 }}>
                <h3>
                  <History size={15} /> Recent review log
                </h3>
                <span className="mono muted">LATEST {insights.recentReviews.length}</span>
              </div>
              {insights.recentReviews.length === 0 ? (
                <p className="muted small">
                  No reviews logged yet. Start a focus session to record your review history.
                </p>
              ) : (
                <div className="insight-list">
                  {insights.recentReviews.map(({ log, card, deckName }) => (
                    <div key={log.id} className="insight-list-row">
                      <div style={{ minWidth: 0 }}>
                        <span className="mono dim">{deckName}</span>
                        <p className="insight-card-snippet">
                          {card ? stripMarkdown(card.front) : 'Removed card'}
                        </p>
                      </div>
                      <div className="row" style={{ flexShrink: 0, gap: 10 }}>
                        <span
                          className="grade-chip"
                          style={{
                            color: GRADE_META[log.grade].color,
                            borderColor: `${GRADE_META[log.grade].color}44`,
                          }}
                        >
                          {GRADE_META[log.grade].label}
                        </span>
                        <span className="mono dim">
                          <Clock size={10} style={{ display: 'inline', marginRight: 4 }} />
                          {formatRelative(log.reviewedAt)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Reveal>
          </div>
        </>
      )}
    </section>
  );
}
