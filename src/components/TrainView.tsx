'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  DEMO_VARIATIONS,
  getClipIdForExercise,
  getCoachingForClip,
} from '@/data/exerciseCatalog';
import { EXERCISE_BY_ID, EXERCISES } from '@/data/exercises';
import { MUSCLES } from '@/data/muscles';
import type { FormLabCatalogItem, UnifiedModelId } from '@/data/programs';
import { playRestChime, primeAudioContext } from '@/lib/audio';
import { generateWeeklyPlan } from '@/lib/planner';
import {
  buildWorkoutSession,
  computeNextSuggestion,
  formatWeight,
  parseNumericInput,
  toKgWeight,
} from '@/lib/progression';
import type {
  GymState,
  LoggedExercise,
  SessionExercise,
  WeightUnit,
  WorkoutSession,
} from '@/types/gym';
import { Dropdown } from './Dropdown';
import { useLanguage } from './Language';
import { UnifiedStage } from './UnifiedStage';

export interface ExtraWorkoutItem {
  clip: FormLabCatalogItem;
  sets: Array<{ w: string; r: string; ok: boolean }>;
}

export interface TrainViewProps {
  state: GymState;
  catalog: FormLabCatalogItem[];
  model: UnifiedModelId;
  onModelChange: (model: UnifiedModelId) => void;
  dailyFuelSummary: { calories: number; protein: number };
  extraItems: ExtraWorkoutItem[];
  onUpdateExtraItems: React.Dispatch<React.SetStateAction<ExtraWorkoutItem[]>>;
  focusedExtraClipId: string | null;
  onFocusExtra: (clipId: string) => void;
  onClearFocusedExtra: () => void;
  onSaveSession: (session: WorkoutSession) => void;
  onCommitWorkout: (
    dayName: string,
    week: number,
    exercises: LoggedExercise[]
  ) => void;
  onSetUnit: (unit: WeightUnit) => void;
  onOpenStudioClip: (clipId: string) => void;
}

export function TrainView({
  state,
  catalog,
  model,
  onModelChange,
  dailyFuelSummary,
  extraItems,
  onUpdateExtraItems,
  focusedExtraClipId,
  onFocusExtra,
  onClearFocusedExtra,
  onSaveSession,
  onCommitWorkout,
  onSetUnit,
  onOpenStudioClip,
}: TrainViewProps) {
  const { zh, t } = useLanguage();
  const days = useMemo(
    () => generateWeeklyPlan(state.plan, state.week),
    [state.plan, state.week]
  );

  const session: WorkoutSession = useMemo(() => {
    if (
      state.cur &&
      state.cur.week === state.week &&
      state.cur.dayIndex < days.length
    ) {
      return state.cur;
    }
    return buildWorkoutSession(state.plan, state.week, 0);
  }, [state.cur, state.plan, state.week, days.length]);

  const [selectedExIndex, setSelectedExIndex] = useState(0);
  const [restSeconds, setRestSeconds] = useState(0);
  const [restPreset, setRestPreset] = useState(90);
  const [savedNotice, setSavedNotice] = useState<'empty' | { name: string; sets: number } | null>(null);
  const [showStageMobile, setShowStageMobile] = useState(!focusedExtraClipId);
  const [desktop, setDesktop] = useState(false);
  const workout = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    const media = window.matchMedia('(min-width: 801px)');
    const sync = () => setDesktop(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  // Rest countdown
  useEffect(() => {
    if (restSeconds <= 0) {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }
    timerRef.current = window.setInterval(() => {
      setRestSeconds((prev) => {
        if (prev <= 1) {
          playRestChime();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [restSeconds > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  const startRest = (sec: number) => {
    primeAudioContext();
    setRestSeconds(sec);
  };

  // Determine whether an extra Studio clip or a plan exercise is currently focused
  const focusedExtraIndex = focusedExtraClipId
    ? extraItems.findIndex((e) => e.clip.id === focusedExtraClipId)
    : -1;
  const activeExtra =
    focusedExtraIndex >= 0 ? extraItems[focusedExtraIndex] : null;

  const safeIdx = Math.min(
    selectedExIndex,
    Math.max(0, session.exercises.length - 1)
  );
  const activePlanEx: SessionExercise | null = activeExtra
    ? null
    : (session.exercises[safeIdx] ?? null);
  const activeExerciseDef = activePlanEx
    ? EXERCISE_BY_ID[activePlanEx.id]
    : null;
  const variation = activePlanEx && DEMO_VARIATIONS[activePlanEx.id];

  const activeClip = useMemo(() => {
    if (activeExtra) return activeExtra.clip;
    if (!activePlanEx) return catalog[0] ?? null;
    const clipId = getClipIdForExercise(activePlanEx.id);
    return (
      catalog.find((c) => c.id === clipId) ??
      catalog.find((c) => c.id === 'barbell-bench-press') ??
      catalog[0] ??
      null
    );
  }, [activeExtra, activePlanEx, catalog]);

  const activeCoaching = useMemo(() => {
    if (activeExerciseDef) {
      return {
        cue: activeExerciseDef.cue,
        watchFor: activeExerciseDef.watchFor,
      };
    }
    if (activeClip) {
      const c = getCoachingForClip(activeClip.id);
      if (c) return { cue: c.cue, watchFor: c.watchFor };
    }
    return null;
  }, [activeExerciseDef, activeClip]);

  const suggestion = useMemo(() => {
    if (!activePlanEx) return null;
    return computeNextSuggestion(activePlanEx, state.log, state.unit, zh);
  }, [activePlanEx, state.log, state.unit, zh]);

  // Totals across plan + extra items
  const totals = useMemo(() => {
    let done = 0;
    let total = 0;
    for (const ex of session.exercises) {
      total += ex.sets.length;
      done += ex.sets.filter((s) => s.ok).length;
    }
    for (const ext of extraItems) {
      total += ext.sets.length;
      done += ext.sets.filter((s) => s.ok).length;
    }
    return { done, total };
  }, [session.exercises, extraItems]);

  const handleSelectDay = (dayIdx: number) => {
    onClearFocusedExtra();
    if (dayIdx === session.dayIndex) return;
    setSelectedExIndex(0);
    setSavedNotice(null);
    onSaveSession(buildWorkoutSession(state.plan, state.week, dayIdx));
  };

  const updatePlanSet = (
    exIdx: number,
    setIdx: number,
    patch: Partial<{ w: string; r: string; ok: boolean }>
  ) => {
    const nextExercises = session.exercises.map((ex, i) => {
      if (i !== exIdx) return ex;
      const nextSets = ex.sets.map((s, j) => {
        if (j !== setIdx) return s;
        const merged = { ...s, ...patch };
        // Auto-fill target reps on check if blank
        if (patch.ok && !merged.r) {
          merged.r = String(ex.lo);
        }
        return merged;
      });
      return { ...ex, sets: nextSets };
    });
    if (patch.ok) {
      startRest(session.exercises[exIdx]?.rest || restPreset);
    }
    onSaveSession({ ...session, exercises: nextExercises });
  };

  const addPlanSet = (exIdx: number) => {
    const nextExercises = session.exercises.map((ex, i) => {
      if (i !== exIdx) return ex;
      const prev = ex.sets[ex.sets.length - 1];
      return {
        ...ex,
        sets: [...ex.sets, { w: prev?.w ?? '', r: prev?.r ?? '', ok: false }],
      };
    });
    onSaveSession({ ...session, exercises: nextExercises });
  };

  const swapPlanExercise = (exIdx: number) => {
    const current = session.exercises[exIdx];
    const def = EXERCISE_BY_ID[current.id];
    if (!def) return;
    const pool = EXERCISES.filter(
      (e) =>
        e.primaryMuscle === def.primaryMuscle &&
        e.id !== def.id &&
        (state.plan.gear === 'g' ||
          (state.plan.gear === 'd' && e.equipment !== 'g') ||
          e.equipment === 'b')
    );
    if (!pool.length) return;
    const replacement = pool[Math.floor(Math.random() * pool.length)];
    const nextExercises = session.exercises.map((ex, i) =>
      i === exIdx
        ? {
            ...ex,
            id: replacement.id,
            trackingType: replacement.trackingType,
          }
        : ex
    );
    onSaveSession({ ...session, exercises: nextExercises });
  };

  const updateExtraSet = (
    extraIdx: number,
    setIdx: number,
    patch: Partial<{ w: string; r: string; ok: boolean }>
  ) => {
    onUpdateExtraItems((prev) =>
      prev.map((item, i) => {
        if (i !== extraIdx) return item;
        return {
          ...item,
          sets: item.sets.map((s, j) => {
            if (j !== setIdx) return s;
            const merged = { ...s, ...patch };
            if (patch.ok && !merged.r) merged.r = '10';
            return merged;
          }),
        };
      })
    );
    if (patch.ok) startRest(restPreset);
  };

  const handleFinishWorkout = () => {
    const logged: LoggedExercise[] = [];
    for (const ex of session.exercises) {
      const doneSets = ex.sets
        .filter((s) => s.ok || parseNumericInput(s.r) > 0)
        .map((s) => ({
          w: toKgWeight(parseNumericInput(s.w), state.unit),
          r: Math.max(1, parseNumericInput(s.r) || ex.lo),
        }));
      if (doneSets.length > 0) {
        logged.push({ id: ex.id, sets: doneSets });
      }
    }
    for (const { clip, sets } of extraItems) {
      const completed = sets.filter((s) => s.ok).map((s) => ({
        w: toKgWeight(parseNumericInput(s.w), state.unit),
        r: Math.max(1, parseNumericInput(s.r) || 10),
      }));
      if (completed.length) logged.push({ id: clip.id, sets: completed });
    }
    if (!logged.length) {
      setSavedNotice('empty');
      return;
    }
    onCommitWorkout(session.name, state.week, logged);
    // Reset sets for next time
    onSaveSession(
      buildWorkoutSession(state.plan, state.week, (session.dayIndex + 1) % days.length)
    );
    onUpdateExtraItems([]);
    onClearFocusedExtra();
    setSelectedExIndex(0);
    setRestSeconds(0);
    setSavedNotice({ name: session.name, sets: totals.done });
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  return (
    <section className="train-workspace" aria-label={zh ? '今日训练' : "Today's Workout Session"}>
      <div className="page-heading">
        <h1>{zh ? '今日' : 'Today’s '}<em>{zh ? '训练' : 'workout'}</em></h1>
        <Dropdown label="Training day" value={session.dayIndex} onChange={handleSelectDay}
          options={days.map((day, id) => ({ id, label: zh ? `第 ${id + 1} 天 · ${t(day.name)}` : `Day ${id + 1} · ${day.name}` }))} />
      </div>
      <div className="train-topbar">
        <progress aria-label={zh ? '训练进度' : 'Workout progress'} value={totals.done} max={totals.total || 1} />
        <div className="train-metrics">
          <div className="progress-pill">
            <strong>
              {totals.done}/{totals.total}
            </strong>{' '}
            {zh ? '组' : 'sets'}
          </div>

          <div className={`rest-pill${restSeconds > 0 ? ' is-running' : ''}`}>
            {restSeconds > 0 ? (
              <>
                <span className="rest-dot" />
                <strong>{formatTimer(restSeconds)}</strong>
                <button
                  type="button"
                  onClick={() => setRestSeconds((s) => s + 30)}
                  title={zh ? '增加30秒' : 'Add 30s'}
                >
                  {zh ? '+30秒' : '+30s'}
                </button>
                <button
                  type="button"
                  onClick={() => setRestSeconds(0)}
                  title={zh ? '跳过休息' : 'Skip rest'}
                >
                  {zh ? '跳过' : 'Skip'}
                </button>
              </>
            ) : (
              <>
                <span>{zh ? '休息' : 'Rest'}</span>
                {[60, 90, 120].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    className={restPreset === sec ? 'active' : ''}
                    onClick={() => {
                      setRestPreset(sec);
                      startRest(sec);
                    }}
                  >
                    {sec}{zh ? '秒' : 's'}
                  </button>
                ))}
              </>
            )}
          </div>

          <div className="unit-toggle" role="group" aria-label={zh ? '重量单位' : 'Weight unit'}>
            <button
              type="button"
              className={state.unit === 'kg' ? 'active' : ''}
              onClick={() => onSetUnit('kg')}
            >
              kg
            </button>
            <button
              type="button"
              className={state.unit === 'lb' ? 'active' : ''}
              onClick={() => onSetUnit('lb')}
            >
              lb
            </button>
          </div>
        </div>
      </div>

      {savedNotice && (
        <div className="train-notice" role="status">
          <span>{savedNotice === 'empty'
            ? (zh ? '结束训练前，请至少勾选一组已完成的动作。' : 'Check at least one completed set before finishing.')
            : zh ? `已保存${t(savedNotice.name)}（${savedNotice.sets}组），下次训练已安排。`
              : `Saved ${savedNotice.name} (${savedNotice.sets} sets). Next session queued!`}</span>
          <button type="button" onClick={() => setSavedNotice(null)}>
            {zh ? '关闭' : 'Dismiss'}
          </button>
        </div>
      )}

      {/* Main 2-Column Gym Floor Split */}
      <div className="train-grid" ref={workout}>
        {/* LEFT: Live 3D Form Coach */}
        <div className="train-stage-pane">
          <button
            type="button"
            className="mobile-stage-toggle"
            aria-expanded={showStageMobile}
            onClick={() => setShowStageMobile((v) => !v)}
          >
            {showStageMobile ? (zh ? '隐藏示范 −' : 'Hide demonstration −') : (zh ? '显示示范 +' : 'Show demonstration +')}
          </button>

          {(desktop || showStageMobile) && (
            <>
              <div className="train-stage-box">
                {variation && <p className="demo-note">{zh ? '示范：' : 'Demo: '}{t(variation)}</p>}
                <UnifiedStage
                  clip={activeClip}
                  model={model}
                  onModelChange={onModelChange}
                  compact
                />
              </div>

              {activeCoaching && (
                <div className="train-cue-bar">
                  <p>{t(activeCoaching.cue)}</p>
                  <details><summary>{zh ? '注意事项' : 'What to avoid'}</summary>{t(activeCoaching.watchFor)}</details>
                </div>
              )}
            </>
          )}
        </div>

        {/* RIGHT: Active Set Logger + Compact Exercise Queue */}
        <div className="train-logger-pane">
          {/* Active Exercise Logger */}
          {activePlanEx && activeExerciseDef && (
            <div className="logger-panel">
              <div className="logger-head">
                <div>
                  <span className="logger-eyebrow">
                    {zh ? `第 ${state.week} 周` : `Week ${state.week}`} ·{' '}
                    {t(MUSCLES[activeExerciseDef.primaryMuscle]?.name ?? '')} · {zh ? '目标' : 'Target'}{' '}
                    {activePlanEx.sets.length} × {t(activePlanEx.repLabel)}
                  </span>
                  <h3>{t(activeExerciseDef.name)}</h3>
                </div>
                <div className="logger-actions">
                  <button
                    type="button"
                    className="btn-ghost-sm"
                    onClick={() => swapPlanExercise(safeIdx)}
                  >
                    {zh ? '替换' : 'Swap'}
                  </button>
                  {activeClip && (
                    <button
                      type="button"
                      className="btn-ghost-sm"
                      onClick={() => onOpenStudioClip(activeClip.id)}
                    >
                      {zh ? '查看动作' : 'Explore'}
                    </button>
                  )}
                </div>
              </div>

              {suggestion && (
                <div
                  className={`progression-strip${suggestion.readyToAdd ? ' is-up' : ''}`}
                >
                  <strong>{suggestion.label}:</strong> {suggestion.value}
                  <span> — {suggestion.explanation}</span>
                </div>
              )}

              <div className="set-table">
                <div className="set-row set-row-head">
                  <span>{zh ? '组' : 'Set'}</span>
                  <span>
                    {activeExerciseDef.equipment === 'b'
                      ? (zh ? '额外负重' : 'Added')
                      : `${zh ? '重量' : 'Weight'} (${state.unit})`}
                  </span>
                  <span>
                    {activeExerciseDef.trackingType === 't' ? (zh ? '秒数' : 'Seconds') : (zh ? '次数' : 'Reps')}
                  </span>
                  <span>{zh ? '完成' : 'Done'}</span>
                </div>

                {activePlanEx.sets.map((s, j) => (
                  <div
                    key={j}
                    className={`set-row${s.ok ? ' is-done' : ''}`}
                  >
                    <span className="set-num">{j + 1}</span>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.5"
                      className="set-input"
                      value={s.w}
                      placeholder={
                        suggestion?.weightKg
                          ? formatWeight(suggestion.weightKg, state.unit)
                          : activeExerciseDef.equipment === 'b'
                            ? (zh ? '自重' : 'BW')
                            : '0'
                      }
                      onChange={(e) =>
                        updatePlanSet(safeIdx, j, { w: e.target.value })
                      }
                      aria-label={zh ? `第 ${j + 1} 组重量` : `Set ${j + 1} weight`}
                    />
                    <input
                      type="number"
                      inputMode="numeric"
                      className="set-input"
                      value={s.r}
                      placeholder={String(suggestion?.reps ?? activePlanEx.lo)}
                      onChange={(e) =>
                        updatePlanSet(safeIdx, j, { r: e.target.value })
                      }
                      aria-label={zh ? `第 ${j + 1} 组${activeExerciseDef.trackingType === 't' ? '秒数' : '次数'}` : `Set ${j + 1} reps`}
                    />
                    <button
                      type="button"
                      className={`set-check${s.ok ? ' active' : ''}`}
                      onClick={() => updatePlanSet(safeIdx, j, { ok: !s.ok })}
                      aria-label={zh ? `完成第 ${j + 1} 组` : `Mark set ${j + 1} complete`}
                    >
                      ✓
                    </button>
                  </div>
                ))}
              </div>

              <button
                type="button"
                className="add-set-btn"
                onClick={() => addPlanSet(safeIdx)}
              >
                {zh ? '+ 添加一组' : '+ Add Set'}
              </button>
            </div>
          )}

          {/* Extra Exercise Logger (added directly from Studio) */}
          {activeExtra && (
            <div className="logger-panel">
              <div className="logger-head">
                <div>
                  <span className="logger-eyebrow">
                    {zh ? '追加动作' : 'Added exercise'} · {t(activeExtra.clip.muscles[0]?.name ?? '')}
                  </span>
                  <h3>{t(activeExtra.clip.name)}</h3>
                </div>
                <button
                  type="button"
                  className="btn-ghost-sm"
                  onClick={() => {
                    onUpdateExtraItems((prev) =>
                      prev.filter((e) => e.clip.id !== activeExtra.clip.id)
                    );
                    onClearFocusedExtra();
                  }}
                >
                  {zh ? '移除' : 'Remove'}
                </button>
              </div>

              <div className="set-table">
                <div className="set-row set-row-head">
                  <span>{zh ? '组' : 'Set'}</span>
                  <span>{zh ? '重量' : 'Weight'} ({state.unit})</span>
                  <span>{zh ? '次数' : 'Reps'}</span>
                  <span>{zh ? '完成' : 'Done'}</span>
                </div>
                {activeExtra.sets.map((s, j) => (
                  <div key={j} className={`set-row${s.ok ? ' is-done' : ''}`}>
                    <span className="set-num">{j + 1}</span>
                    <input
                      type="number"
                      inputMode="decimal"
                      className="set-input"
                      aria-label={zh ? `第 ${j + 1} 组重量` : `Set ${j + 1} weight`}
                      value={s.w}
                      placeholder="0"
                      onChange={(e) =>
                        updateExtraSet(focusedExtraIndex, j, {
                          w: e.target.value,
                        })
                      }
                    />
                    <input
                      type="number"
                      inputMode="numeric"
                      className="set-input"
                      aria-label={zh ? `第 ${j + 1} 组次数` : `Set ${j + 1} reps`}
                      value={s.r}
                      placeholder="10"
                      onChange={(e) =>
                        updateExtraSet(focusedExtraIndex, j, {
                          r: e.target.value,
                        })
                      }
                    />
                    <button
                      type="button"
                      className={`set-check${s.ok ? ' active' : ''}`}
                      aria-label={zh ? `完成第 ${j + 1} 组` : `Mark set ${j + 1} complete`}
                      onClick={() =>
                        updateExtraSet(focusedExtraIndex, j, { ok: !s.ok })
                      }
                    >
                      ✓
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Compact Today's Exercise Queue */}
          <div className="queue-panel">
            <div className="queue-head">
              <span>{zh ? '本次训练' : 'In this workout'}</span>
            </div>
            <div className="queue-list">
              {session.exercises.map((ex, i) => {
                const def = EXERCISE_BY_ID[ex.id];
                if (!def) return null;
                const doneSets = ex.sets.filter((s) => s.ok).length;
                const allDone = doneSets === ex.sets.length;
                const isActive = !activeExtra && i === safeIdx;
                return (
                  <button
                    key={`${ex.id}-${i}`}
                    type="button"
                    className={`queue-row${isActive ? ' active' : ''}${allDone ? ' is-complete' : ''}`}
                    onClick={() => {
                      onClearFocusedExtra();
                      setSelectedExIndex(i);
                      workout.current?.scrollIntoView();
                    }}
                  >
                    <span className="queue-idx">
                      {allDone ? '✓' : i + 1}
                    </span>
                    <span className="queue-name">{t(def.name)}</span>
                    <span className="queue-meta">
                      {doneSets}/{ex.sets.length} · {t(ex.repLabel)}
                    </span>
                  </button>
                );
              })}

              {extraItems.map((ext) => {
                const doneSets = ext.sets.filter((s) => s.ok).length;
                const isActive = activeExtra?.clip.id === ext.clip.id;
                return (
                  <button
                    key={ext.clip.id}
                    type="button"
                    className={`queue-row is-extra${isActive ? ' active' : ''}`}
                    onClick={() => {
                      onFocusExtra(ext.clip.id);
                      workout.current?.scrollIntoView();
                    }}
                  >
                    <span className="queue-idx">+</span>
                    <span className="queue-name">{t(ext.clip.name)}</span>
                    <span className="queue-meta">
                      {doneSets}/{ext.sets.length} · {zh ? '追加' : 'Extra'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bottom Finish + Synced Fuel Ribbon */}
          <div className="train-footer">
            <div className="fuel-sync-note">
              <span>{zh ? '每日营养目标' : 'Daily nutrition target'}</span>
              <strong>
                {dailyFuelSummary.calories.toLocaleString()} kcal ·{' '}
                {dailyFuelSummary.protein}g {zh ? '蛋白质' : 'protein'}
              </strong>
            </div>
            <button
              type="button"
              className="btn-primary-inline"
              onClick={handleFinishWorkout}
            >
              {zh ? '结束训练' : 'Finish workout'}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
