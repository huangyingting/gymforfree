'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { MUSCLES } from '@/data/muscles';
import { getThumbnailSpriteStyle } from '@/data/poses';
import { assetUrl } from '@/lib/assets';
import {
  calculateMuscleVolume,
  generateWeeklyPlan,
  getNextSwapExercise,
  getPhaseNote,
  GOAL_TITLES,
  PLAN_QUESTIONS,
  PLAN_VOLUME_MUSCLES,
  weekDayKey,
} from '@/lib/planner';
import type { PlanConfig, PlanDay } from '@/types/gym';

interface PlanSectionProps {
  config: PlanConfig;
  week: number;
  completedDays: Record<string, boolean>;
  hasSharedPlan: boolean;
  onUpdateConfig: (updater: (prev: PlanConfig) => PlanConfig) => void;
  onSelectWeek: (week: number) => void;
  onShowExercise: (exerciseId: string) => void;
  onStartWorkout: (dayIndex: number, guided: boolean) => void;
  onKeepSharedPlan: () => void;
  onDiscardSharedPlan: () => void;
  onCopyPlanLink: () => void;
  onToast: (message: string) => void;
}

const VOL_COLOR_HEX = (sets: number) =>
  sets < 6 ? '#ffab1f' : sets > 18 ? '#ff453a' : '#32d160';

export function PlanSection({
  config,
  week,
  completedDays,
  hasSharedPlan,
  onUpdateConfig,
  onSelectWeek,
  onShowExercise,
  onStartWorkout,
  onKeepSharedPlan,
  onDiscardSharedPlan,
  onCopyPlanLink,
  onToast,
}: PlanSectionProps) {
  const pcRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = pcRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setInView(true);
          obs.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const days: PlanDay[] = useMemo(
    () => generateWeeklyPlan(config, week),
    [config, week]
  );

  const volume = useMemo(() => calculateMuscleVolume(days), [days]);

  const totalWeeklySets = useMemo(
    () =>
      days.reduce(
        (sum, d) => sum + d.items.reduce((s, item) => s + item.sets, 0),
        0
      ),
    [days]
  );

  const spriteUrl = assetUrl('t.webp');
  const numDays = Number(config.days);

  const handleSwap = (originalId: string, currentId: string, slot: PlanDay['items'][number]['slot']) => {
    const nextId = getNextSwapExercise(currentId, slot, config.gear, originalId);
    if (!nextId) return;
    onUpdateConfig((prev) => {
      const nextSw = { ...(prev.sw || {}) };
      if (nextId === originalId) {
        delete nextSw[originalId];
      } else {
        nextSw[originalId] = nextId;
      }
      return { ...prev, sw: nextSw };
    });
    onToast('Exercise swapped');
  };

  const resetSwaps = () => {
    onUpdateConfig((prev) => ({ ...prev, sw: {} }));
    onToast('Default exercises restored');
  };

  const swapCount = Object.keys(config.sw || {}).length;

  return (
    <section id="plan">
      <div className="w">
        <div className="hq">
          <h2>
            12-week <em>training plan</em>
          </h2>
          <p className="sub">
            Set your goal, days and equipment. Any exercise can be swapped, and
            each one opens on the figure.
          </p>
        </div>

        <div className="pl">
          <div className="qs cd1" id="qs">
            {PLAN_QUESTIONS.map((q) => (
              <div className="q" key={q.key}>
                <span>{q.label}</span>
                <div className="seg">
                  {q.options.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={config[q.key] === opt.value}
                      onClick={() =>
                        onUpdateConfig((prev) => ({
                          ...prev,
                          [q.key]: opt.value,
                        }))
                      }
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div
            ref={pcRef}
            className={`cd1${inView ? ' in' : ''}`}
            id="pc"
          >
            <div className="ttl">
              <div>
                <div className="ey">
                  Week {week} of 12 &middot;{' '}
                  {week === 12 ? 'Deload' : `Block ${Math.ceil(week / 4)}`}
                </div>
                <div className="big">{GOAL_TITLES[config.goal]}</div>
              </div>
              <div className="pb2">
                <button
                  type="button"
                  className="bt gh sm"
                  onClick={onCopyPlanLink}
                >
                  Copy link
                </button>
                <button
                  type="button"
                  className="bt gh sm"
                  onClick={() => window.print()}
                >
                  Print
                </button>
              </div>
            </div>

            {hasSharedPlan ? (
              <div className="shr">
                <span>Viewing a shared plan.</span>
                <button type="button" onClick={onKeepSharedPlan}>
                  Keep as mine
                </button>
                <button type="button" onClick={onDiscardSharedPlan}>
                  Back to mine
                </button>
              </div>
            ) : null}

            <div className="pill">
              <span>{config.days} days a week</span>
              <span>About {config.min} min</span>
              <span>{totalWeeklySets} sets a week</span>
              {swapCount > 0 ? (
                <button
                  type="button"
                  className="lk"
                  style={{ padding: '0 .4rem' }}
                  onClick={resetSwaps}
                >
                  Reset {swapCount} {swapCount === 1 ? 'swap' : 'swaps'}
                </button>
              ) : null}
            </div>

            <div className="wks" role="group" aria-label="Week">
              {Array.from({ length: 12 }, (_, idx) => {
                const w = idx + 1;
                const doneAll = Array.from({ length: numDays }, (__, dIdx) =>
                  Boolean(completedDays[weekDayKey(w, dIdx)])
                ).every(Boolean);
                return (
                  <button
                    key={w}
                    type="button"
                    className={doneAll ? 'dn' : undefined}
                    aria-pressed={w === week}
                    onClick={() => onSelectWeek(w)}
                  >
                    {w}
                  </button>
                );
              })}
            </div>

            <p className="ph">{getPhaseNote(week)}</p>

            <div className="vh">
              <b>Weekly volume</b>
              <span>Hard sets per muscle</span>
            </div>

            <div className="vl">
              {PLAN_VOLUME_MUSCLES.map((mId) => {
                const sets = Math.round(volume[mId] || 0);
                const filled = Math.min(20, Math.round((sets / 20) * 20));
                const color = VOL_COLOR_HEX(sets);
                return (
                  <div
                    key={mId}
                    style={{ ['--c' as string]: color }}
                  >
                    <span>
                      {MUSCLES[mId].name}
                      <em>{sets} sets</em>
                    </span>
                    <div className="sg" aria-hidden="true">
                      {Array.from({ length: 20 }, (_, segIdx) => {
                        const cls =
                          segIdx < filled
                            ? segIdx >= filled - 3
                              ? 'h'
                              : 'a'
                            : undefined;
                        return (
                          <i
                            key={segIdx}
                            className={cls}
                            style={{ ['--n' as string]: segIdx }}
                          />
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div
            className={`dys${days.length === 3 ? ' n3' : ''}`}
            id="dys"
          >
            {days.map((day, dayIdx) => {
              const isDone = Boolean(completedDays[weekDayKey(week, dayIdx)]);
              return (
                <div className="dy" key={day.name}>
                  <h3>
                    {day.name}
                    <small>
                      {isDone ? 'Done \u00B7 ' : ''}~{day.minutes} min
                    </small>
                  </h3>
                  <ul>
                    {day.items.map((item) => (
                      <li key={`${item.originalId}-${item.exercise.id}`}>
                        <button
                          type="button"
                          onClick={() => onShowExercise(item.exercise.id)}
                        >
                          <span
                            className="th"
                            style={getThumbnailSpriteStyle(
                              item.exercise.moveKey,
                              spriteUrl
                            )}
                          />
                          <b>{item.exercise.name}</b>
                          <span>
                            {item.sets} &times; {item.repLabel}
                          </span>
                        </button>
                        <button
                          type="button"
                          className="sw"
                          aria-label={`Swap ${item.exercise.name}`}
                          title="Swap exercise"
                          onClick={() =>
                            handleSwap(item.originalId, item.exercise.id, item.slot)
                          }
                        >
                          <svg viewBox="0 0 20 20">
                            <path d="M4 7h11l-3-3M16 13H5l3 3" />
                          </svg>
                        </button>
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    className={`bt${isDone ? ' gh' : ''}`}
                    onClick={() => onStartWorkout(dayIdx, false)}
                  >
                    {isDone ? 'Do again' : 'Start this workout'}
                  </button>
                  <button
                    type="button"
                    className="lk"
                    onClick={() => onStartWorkout(dayIdx, true)}
                  >
                    Guided workout &rarr;
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
