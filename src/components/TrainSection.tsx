'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { EXERCISE_BY_ID } from '@/data/exercises';
import { getThumbnailSpriteStyle } from '@/data/poses';
import { assetUrl } from '@/lib/assets';
import { generateWeeklyPlan } from '@/lib/planner';
import {
  computeNextSuggestion,
  estimateOneRepMax,
  firstUnfinishedSetIndex,
  formatWeight,
  generateSampleLog,
  getSetPlaceholder,
  parseNumericInput,
  toDisplayWeight,
  toKgWeight,
  weightStepInUnit,
} from '@/lib/progression';
import { buildBackupJson, parseBackupJson, type BackupPayload } from '@/lib/storage';
import type {
  PlanConfig,
  ShareCardPayload,
  WeightUnit,
  WorkoutLogEntry,
  WorkoutSession,
} from '@/types/gym';

interface TrainSectionProps {
  config: PlanConfig;
  week: number;
  unit: WeightUnit;
  session: WorkoutSession;
  openExerciseIndex: number;
  log: WorkoutLogEntry[];
  completedDays: Record<string, boolean>;
  restRemaining: number;
  onChangeUnit: (unit: WeightUnit) => void;
  onOpenExerciseIndex: (idx: number) => void;
  onUpdateSession: (updater: (prev: WorkoutSession) => WorkoutSession) => void;
  onLogSet: (exerciseIdx: number, setIdx: number) => void;
  onFinishWorkout: () => void;
  onStartGuided: () => void;
  onAdjustRest: (deltaSeconds: number) => void;
  onCancelRest: () => void;
  onShowExercise: (exerciseId: string) => void;
  onOpenShareCard: (payload: ShareCardPayload | null) => void;
  onRestoreBackup: (payload: BackupPayload) => void;
  onToast: (message: string) => void;
}

const CHECK_ICON = (
  <svg viewBox="0 0 16 16" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3.5 8.5L6.5 11.5L12.5 4.5" />
  </svg>
);

function formatClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function TrainSection({
  config,
  week,
  unit,
  session,
  openExerciseIndex,
  log,
  completedDays,
  restRemaining,
  onChangeUnit,
  onOpenExerciseIndex,
  onUpdateSession,
  onLogSet,
  onFinishWorkout,
  onStartGuided,
  onAdjustRest,
  onCancelRest,
  onShowExercise,
  onOpenShareCard,
  onRestoreBackup,
  onToast,
}: TrainSectionProps) {
  const [clockText, setClockText] = useState('9:41');
  const [editingSet, setEditingSet] = useState<{ ex: number; set: number } | null>(null);
  const [chartExerciseId, setChartExerciseId] = useState<string>('');
  const [chartPopoverOpen, setChartPopoverOpen] = useState(false);
  const [chartPopoverStyle, setChartPopoverStyle] = useState<React.CSSProperties>({});

  const chartBtnRef = useRef<HTMLButtonElement>(null);
  const chartPopRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const updateClock = () => {
      const d = new Date();
      setClockText(
        `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`
      );
    };
    updateClock();
    const timer = window.setInterval(updateClock, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  // Close chart exercise picker on outside click / Escape
  useEffect(() => {
    if (!chartPopoverOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        !chartPopRef.current?.contains(target) &&
        !chartBtnRef.current?.contains(target)
      ) {
        setChartPopoverOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setChartPopoverOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [chartPopoverOpen]);

  const spriteUrl = assetUrl('t.webp');
  const safeOpenIdx = Math.min(openExerciseIndex, Math.max(0, session.exercises.length - 1));
  const activeSessionEx = session.exercises[safeOpenIdx];
  const activeExMeta = activeSessionEx ? EXERCISE_BY_ID[activeSessionEx.id] : null;
  const activeSuggestion = activeSessionEx
    ? computeNextSuggestion(activeSessionEx, log, unit)
    : null;

  const totalSetsDone = session.exercises.reduce(
    (sum, ex) => sum + ex.sets.filter((s) => s.ok).length,
    0
  );
  const totalSetsAll = session.exercises.reduce((sum, ex) => sum + ex.sets.length, 0);

  // Sample vs real log for right-hand widgets
  const isExample = log.length === 0;
  const effectiveLog = useMemo(
    () => (isExample ? generateSampleLog(config, week) : log),
    [isExample, config, week, log]
  );

  const loggedExerciseIds = useMemo(
    () => [
      ...new Set(effectiveLog.flatMap((entry) => entry.exercises.map((e) => e.id))),
    ],
    [effectiveLog]
  );

  const resolvedChartId = loggedExerciseIds.includes(chartExerciseId)
    ? chartExerciseId
    : loggedExerciseIds[0] || '';

  const chartData = useMemo(() => {
    if (!resolvedChartId) return null;
    const exMeta = EXERCISE_BY_ID[resolvedChartId];
    if (!exMeta) return null;
    const points = effectiveLog
      .map((entry) => {
        const match = entry.exercises.find((e) => e.id === resolvedChartId);
        if (!match || match.sets.length === 0) return null;
        const val =
          exMeta.equipment === 'b'
            ? Math.max(...match.sets.map((s) => s.r))
            : Math.max(...match.sets.map((s) => estimateOneRepMax(s.w, s.r)));
        return { date: entry.date, value: val };
      })
      .filter((p): p is { date: number; value: number } => p !== null);

    if (points.length === 0) return null;
    const isBw = exMeta.equipment === 'b';
    const values = points.map((p) => (isBw ? p.value : toDisplayWeight(p.value, unit)));
    const latest = values[values.length - 1];
    const first = values[0];
    const delta = latest - first;
    const minV = Math.min(...values);
    const maxV = Math.max(...values);
    const span = Math.max(1, maxV - minV);

    const coords = values.map((v, idx) => {
      const x = points.length === 1 ? 150 : 12 + (idx / (points.length - 1)) * 276;
      const y = 96 - ((v - minV) / span) * 76;
      return [x, y] as [number, number];
    });

    const pathD = coords
      .map(([x, y], idx) => `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`)
      .join(' ');
    const areaD = `${pathD} L${coords[coords.length - 1][0].toFixed(1)} 110 L${coords[0][0].toFixed(1)} 110 Z`;

    return {
      exMeta,
      isBw,
      latest,
      delta,
      coords,
      pathD,
      areaD,
    };
  }, [effectiveLog, resolvedChartId, unit]);

  const [referenceNow] = useState(() => Date.now());

  // Consistency 10-week columns
  const consistency = useMemo(() => {
    const latestLogged = effectiveLog.reduce((m, e) => Math.max(m, e.date), 0);
    const now = Math.max(referenceNow, latestLogged + 1);
    const targetDays = Number(config.days);
    const cols: number[] = [];
    for (let w = 9; w >= 0; w--) {
      const start = now - (w + 1) * 7 * 86_400_000;
      const end = now - w * 7 * 86_400_000;
      const count = effectiveLog.filter((e) => e.date >= start && e.date < end).length;
      cols.push(Math.min(targetDays, count));
    }
    const thisWeek = cols[cols.length - 1] || 0;
    return { cols, targetDays, thisWeek };
  }, [effectiveLog, config.days, referenceNow]);

  const totalPlanDays = Number(config.days) * 12;
  const completedCount = Object.keys(completedDays).length;
  const planPct = Math.min(100, Math.round((completedCount / totalPlanDays) * 100));

  const openChartPicker = () => {
    if (chartPopoverOpen) {
      setChartPopoverOpen(false);
      return;
    }
    const btn = chartBtnRef.current;
    if (btn) {
      const rect = btn.getBoundingClientRect();
      const popW = Math.min(340, window.innerWidth - 24);
      const left = Math.max(
        12,
        Math.min(rect.left, window.innerWidth - popW - 12)
      );
      const top = Math.min(rect.bottom + 8, window.innerHeight - 260);
      setChartPopoverStyle({
        left: `${left}px`,
        top: `${Math.max(12, top)}px`,
        width: `${popW}px`,
        maxHeight: `${Math.min(320, window.innerHeight - 24)}px`,
      });
    }
    setChartPopoverOpen(true);
  };

  const handleFieldChange = (
    exIdx: number,
    setIdx: number,
    field: 'w' | 'r',
    value: string
  ) => {
    onUpdateSession((prev) => {
      const exercises = prev.exercises.map((ex, i) => {
        if (i !== exIdx) return ex;
        const sets = ex.sets.map((s, j) =>
          j === setIdx ? { ...s, [field]: value } : s
        );
        return { ...ex, sets };
      });
      return { ...prev, exercises };
    });
  };

  const handleStep = (
    exIdx: number,
    setIdx: number,
    field: 'w' | 'r',
    delta: number
  ) => {
    const ex = session.exercises[exIdx];
    const exMeta = EXERCISE_BY_ID[ex.id];
    const ph = getSetPlaceholder(ex, setIdx, log, unit);
    const curStr = ex.sets[setIdx][field];
    const curVal =
      curStr !== ''
        ? parseNumericInput(curStr)
        : parseNumericInput(ph[field]);
    const step =
      field === 'w'
        ? weightStepInUnit(exMeta, unit)
        : exMeta.trackingType === 't'
          ? 5
          : 1;
    const nextVal = Math.max(
      field === 'r' ? 1 : 0,
      Math.round((curVal + delta * step) * 2) / 2
    );
    handleFieldChange(exIdx, setIdx, field, String(nextVal));
  };

  const handleExportBackup = () => {
    const json = buildBackupJson({
      config,
      week,
      unit,
      log,
      completedDays,
    });
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gym-for-free-backup.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onToast('Backup downloaded');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseBackupJson(text);
      if (!parsed) {
        onToast('That file is not a Gym for Free backup');
        return;
      }
      onRestoreBackup(parsed);
      onToast('Backup restored');
    } catch {
      onToast('Could not read that file');
    }
  };

  const currentDayPlan = useMemo(
    () => generateWeeklyPlan(config, session.week)[session.dayIndex],
    [config, session.week, session.dayIndex]
  );

  return (
    <section id="train">
      <div className="w tr">
        <div className="c1">
          <h2>
            Training log <em>and next weights</em>
          </h2>
          <p className="sub">
            Record weight and reps for each set. The next session starts with a
            suggested weight based on the last one.
          </p>

          <div id="nx">
            {activeSessionEx && activeExMeta && activeSuggestion ? (
              <div className={`nx${activeSuggestion.hold ? ' hold' : ''}`}>
                <div className="k">{activeSuggestion.label}</div>
                <div className="v">
                  {activeSuggestion.value}{' '}
                  <small>{activeExMeta.name}</small>
                </div>
                <p>{activeSuggestion.explanation}</p>
                <div className="row">
                  <button
                    type="button"
                    className="bt gh sm"
                    onClick={() => onShowExercise(activeSessionEx.id)}
                  >
                    See form
                  </button>
                  <button
                    type="button"
                    className="bt sm"
                    onClick={onStartGuided}
                  >
                    Guided workout
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {/* Interactive iPhone Training Log */}
        <div className="fon">
          <div className="scn">
            <div className="sb">
              <span id="ck">{clockText}</span>
              <i />
              <svg viewBox="0 0 66 14" aria-hidden="true">
                <rect y="8" width="3.2" height="5" rx="1" />
                <rect x="5" y="5.5" width="3.2" height="7.5" rx="1" />
                <rect x="10" y="3" width="3.2" height="10" rx="1" />
                <rect x="15" y="0.5" width="3.2" height="12.5" rx="1" />
                <path
                  d="M31 3c-3.3 0-6.3 1.3-8.5 3.4l1.7 1.8A9.7 9.7 0 0131 5.5c2.6 0 5 1 6.8 2.7l1.7-1.8A12.3 12.3 0 0031 3zm0 4.8c-1.9 0-3.7.7-5 2l5 5 5-5a7.1 7.1 0 00-5-2z"
                  transform="translate(-1 -2)"
                />
                <rect x="42" y="1" width="20" height="11.5" rx="3.5" />
                <rect x="63" y="4.5" width="2" height="4.5" rx="1" />
              </svg>
            </div>

            <div className="sh1" id="wh">
              <div className="wt">
                <div>
                  <b>{session.name}</b>
                  <span>
                    Week {session.week} &middot; {totalSetsDone}/{totalSetsAll}{' '}
                    sets
                  </span>
                </div>
                <div className="seg" role="group" aria-label="Weight unit">
                  {(['kg', 'lb'] as WeightUnit[]).map((u) => (
                    <button
                      key={u}
                      type="button"
                      aria-pressed={unit === u}
                      onClick={() => {
                        if (u === unit) return;
                        // Convert existing text inputs to new unit
                        onUpdateSession((prev) => ({
                          ...prev,
                          exercises: prev.exercises.map((ex) => ({
                            ...ex,
                            sets: ex.sets.map((s) => {
                              if (!s.w) return s;
                              const kg = toKgWeight(parseNumericInput(s.w), unit);
                              return { ...s, w: formatWeight(kg, u) };
                            }),
                          })),
                        }));
                        onChangeUnit(u);
                      }}
                    >
                      {u}
                    </button>
                  ))}
                </div>
              </div>

              <div className="wp" aria-hidden="true">
                {session.exercises.map((ex, idx) => (
                  <i key={`${ex.id}-${idx}`}>
                    {ex.sets.map((s, sIdx) => (
                      <u key={sIdx} className={s.ok ? 'f' : undefined} />
                    ))}
                  </i>
                ))}
              </div>
            </div>

            <div id="wb">
              {session.exercises.map((ex, exIdx) => {
                const meta = EXERCISE_BY_ID[ex.id];
                const doneCount = ex.sets.filter((s) => s.ok).length;
                const isFull = doneCount === ex.sets.length;
                const isOpen = exIdx === safeOpenIdx;
                const nextUnfinished = firstUnfinishedSetIndex(ex);
                const activeSetIdx =
                  editingSet?.ex === exIdx ? editingSet.set : nextUnfinished;
                const suggestion = computeNextSuggestion(ex, log, unit);

                return (
                  <div
                    key={`${ex.id}-${exIdx}`}
                    className={`te${isOpen ? ' op' : ''}${isFull ? ' full' : ''}`}
                  >
                    <button
                      type="button"
                      className="n"
                      onClick={() => {
                        onOpenExerciseIndex(exIdx);
                        setEditingSet(null);
                      }}
                    >
                      <span
                        className="th"
                        style={getThumbnailSpriteStyle(meta.moveKey, spriteUrl)}
                      />
                      <span>
                        <b>{meta.name}</b>
                        <small>
                          {ex.sets.length} &times; {ex.repLabel} &middot;{' '}
                          {suggestion.value}
                        </small>
                      </span>
                      {isFull ? (
                        <span className="dn" aria-label="Done">
                          {CHECK_ICON}
                        </span>
                      ) : doneCount > 0 ? (
                        <em>
                          {doneCount}/{ex.sets.length}
                        </em>
                      ) : null}
                    </button>

                    {isOpen ? (
                      <div className="tb1">
                        {ex.sets.map((s, sIdx) => {
                          const isEditingThis = activeSetIdx === sIdx;
                          const ph = getSetPlaceholder(ex, sIdx, log, unit);
                          const isBw = meta.equipment === 'b';
                          const isTimed = meta.trackingType === 't';

                          if (isEditingThis) {
                            return (
                              <div className="sc1" key={sIdx}>
                                <div className="sch">
                                  <b>
                                    Set {sIdx + 1} of {ex.sets.length}
                                  </b>
                                  <span>Target {ex.repLabel}</span>
                                </div>
                                <div className="sfs">
                                  {!isBw ? (
                                    <div className="sf">
                                      <button
                                        type="button"
                                        aria-label="Decrease weight"
                                        onClick={() =>
                                          handleStep(exIdx, sIdx, 'w', -1)
                                        }
                                      >
                                        &minus;
                                      </button>
                                      <label>
                                        <input
                                          inputMode="decimal"
                                          placeholder={ph.w || '0'}
                                          value={s.w}
                                          onChange={(e) =>
                                            handleFieldChange(
                                              exIdx,
                                              sIdx,
                                              'w',
                                              e.target.value
                                            )
                                          }
                                        />
                                        <small>{unit}</small>
                                      </label>
                                      <button
                                        type="button"
                                        aria-label="Increase weight"
                                        onClick={() =>
                                          handleStep(exIdx, sIdx, 'w', 1)
                                        }
                                      >
                                        +
                                      </button>
                                    </div>
                                  ) : null}

                                  <div className="sf">
                                    <button
                                      type="button"
                                      aria-label={
                                        isTimed
                                          ? 'Decrease seconds'
                                          : 'Decrease reps'
                                      }
                                      onClick={() =>
                                        handleStep(exIdx, sIdx, 'r', -1)
                                      }
                                    >
                                      &minus;
                                    </button>
                                    <label>
                                      <input
                                        inputMode="numeric"
                                        placeholder={ph.r}
                                        value={s.r}
                                        onChange={(e) =>
                                          handleFieldChange(
                                            exIdx,
                                            sIdx,
                                            'r',
                                            e.target.value
                                          )
                                        }
                                      />
                                      <small>{isTimed ? 'sec' : 'reps'}</small>
                                    </label>
                                    <button
                                      type="button"
                                      aria-label={
                                        isTimed
                                          ? 'Increase seconds'
                                          : 'Increase reps'
                                      }
                                      onClick={() =>
                                        handleStep(exIdx, sIdx, 'r', 1)
                                      }
                                    >
                                      +
                                    </button>
                                  </div>
                                </div>

                                <button
                                  type="button"
                                  className="bt"
                                  onClick={() => {
                                    setEditingSet(null);
                                    onLogSet(exIdx, sIdx);
                                  }}
                                >
                                  {s.ok ? 'Update set' : 'Log set'}
                                </button>
                              </div>
                            );
                          }

                          return (
                            <button
                              key={sIdx}
                              type="button"
                              className={`sr${s.ok ? ' ok' : ''}`}
                              onClick={() =>
                                setEditingSet({ ex: exIdx, set: sIdx })
                              }
                            >
                              <i>{s.ok ? CHECK_ICON : sIdx + 1}</i>
                              <span>
                                {s.ok
                                  ? isBw
                                    ? `${s.r}${isTimed ? ' s' : ' reps'}`
                                    : `${s.w || 0} ${unit} \u00D7 ${s.r}`
                                  : `Set ${sIdx + 1}`}
                              </span>
                              <em>{s.ok ? 'Edit' : ex.repLabel}</em>
                            </button>
                          );
                        })}

                        <button
                          type="button"
                          className="shw"
                          onClick={() => onShowExercise(ex.id)}
                        >
                          Show on 3D figure &rarr;
                        </button>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>

            <div className={`tb${restRemaining > 0 ? ' on' : ''}`} id="tb">
              <span>Rest</span>
              <button
                type="button"
                aria-label="Minus 15 seconds"
                onClick={() => onAdjustRest(-15)}
              >
                &minus;15
              </button>
              <b id="tbt" role="timer">
                {formatClock(restRemaining)}
              </b>
              <button
                type="button"
                aria-label="Plus 15 seconds"
                onClick={() => onAdjustRest(15)}
              >
                +15
              </button>
            </div>

            <div className="wa" id="wa">
              <button
                type="button"
                className="bt"
                onClick={onFinishWorkout}
              >
                {totalSetsDone > 0 ? 'Finish workout' : 'Finish'}
              </button>
              <button
                type="button"
                className="bt gh"
                onClick={onStartGuided}
              >
                Guide
              </button>
            </div>
          </div>
        </div>

        {/* Right column: strength progression, consistency, plan progress, backup */}
        <div className="c3" id="sv">
          <div className={`wg${isExample ? ' exm' : ''}`}>
            <span>
              Estimated strength{isExample ? <em>Example</em> : null}
            </span>
            {chartData ? (
              <>
                <button
                  ref={chartBtnRef}
                  type="button"
                  className="dd"
                  style={{ marginTop: '.6rem' }}
                  aria-haspopup="true"
                  aria-expanded={chartPopoverOpen}
                  onClick={openChartPicker}
                >
                  <span>{chartData.exMeta.name}</span>
                  <svg viewBox="0 0 20 20">
                    <path d="M4 7l6 6 6-6" />
                  </svg>
                </button>
                <div className="v">
                  {Math.round(chartData.latest)}{' '}
                  <small style={{ fontSize: '1.1rem', color: 'var(--mu)' }}>
                    {chartData.isBw ? 'reps' : unit}
                  </small>
                </div>
                {chartData.delta !== 0 ? (
                  <div className="g">
                    {chartData.delta > 0 ? '+' : ''}
                    {Math.round(chartData.delta * 10) / 10}{' '}
                    {chartData.isBw ? 'reps' : unit} since first log
                  </div>
                ) : null}
                <svg viewBox="0 0 300 112" aria-hidden="true">
                  <defs>
                    <linearGradient id="gff-cg" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#ff375f" stopOpacity="0.4" />
                      <stop offset="100%" stopColor="#ff375f" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path d={chartData.areaD} fill="url(#gff-cg)" />
                  <path
                    d={chartData.pathD}
                    fill="none"
                    stroke="#ff375f"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {chartData.coords.map(([x, y], idx) => (
                    <circle key={idx} cx={x} cy={y} r="3.5" fill="#ff375f" />
                  ))}
                </svg>
              </>
            ) : null}
            {isExample ? (
              <p className="exn">
                Log your first workout on the phone to replace this example.
              </p>
            ) : null}
          </div>

          <div className={`wg${isExample ? ' exm' : ''}`}>
            <span>
              Last 10 weeks{isExample ? <em>Example</em> : null}
            </span>
            <div className="v">
              {consistency.thisWeek}/{consistency.targetDays}
            </div>
            <div className="lb">sessions this week</div>
            <div className="cg" aria-hidden="true">
              {consistency.cols.map((count, idx) => (
                <i key={idx}>
                  {Array.from({ length: consistency.targetDays }, (_, row) => {
                    const filled = consistency.targetDays - 1 - row < count;
                    return (
                      <u key={row} className={filled ? 'f' : undefined} />
                    );
                  })}
                </i>
              ))}
            </div>
            <div className="cgl lb">
              <span>10w ago</span>
              <span>This week</span>
            </div>
          </div>

          <div className="wg">
            <span>12-week plan</span>
            <div className="pb" aria-hidden="true">
              <i style={{ ['--v' as string]: `${planPct}%` }} />
            </div>
            <div className="cgl lb">
              <span>
                {completedCount} of {totalPlanDays} workouts
              </span>
              <span>{planPct}%</span>
            </div>
            <div className="row">
              <button
                type="button"
                className="bt gh sm"
                onClick={handleExportBackup}
              >
                Save backup
              </button>
              <button
                type="button"
                className="bt gh sm"
                onClick={() => fileInputRef.current?.click()}
              >
                Restore
              </button>
              <button
                type="button"
                className="bt gh sm"
                onClick={() => onOpenShareCard(null)}
              >
                Share card
              </button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={handleImportFile}
            />
            {currentDayPlan ? null : null}
          </div>
        </div>
      </div>

      {/* Mobile floating rest timer pill */}
      <div id="rt" hidden={restRemaining <= 0} role="timer">
        <span>Rest</span>
        <b id="rtt">{formatClock(restRemaining)}</b>
        <button type="button" id="rta" onClick={() => onAdjustRest(30)}>
          +30 s
        </button>
        <button type="button" id="rtx" onClick={onCancelRest}>
          Skip
        </button>
      </div>

      {/* Exercise selector popover for progression chart */}
      {chartPopoverOpen ? (
        <div
          ref={chartPopRef}
          id="pop"
          style={chartPopoverStyle}
          role="dialog"
          aria-label="Choose exercise"
        >
          <div className="pg one">
            <span>Logged exercises</span>
            {loggedExerciseIds.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={id === resolvedChartId}
                onClick={() => {
                  setChartExerciseId(id);
                  setChartPopoverOpen(false);
                }}
              >
                {EXERCISE_BY_ID[id]?.name || id}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
