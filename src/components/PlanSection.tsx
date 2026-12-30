'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { MUSCLES } from '@/data/muscles';
import { getThumbnailSpriteStyle } from '@/data/poses';
import {
  TRAINING_SPLITS,
  buildBlueprintText,
  downloadTextFile,
  type MacroGoal,
  type MacroTargets,
  type SplitFilter,
  type TrainingSplit,
} from '@/data/programs';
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
  planTab: 'builder' | 'splits';
  selectedSplitId: string | null;
  macros: MacroTargets;
  macroGoal: MacroGoal;
  onChangePlanTab: (tab: 'builder' | 'splits') => void;
  onSelectSplitId: (id: string | null) => void;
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
  planTab,
  selectedSplitId,
  macros,
  macroGoal,
  onChangePlanTab,
  onSelectSplitId,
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
  const [splitFilter, setSplitFilter] = useState<SplitFilter>('all');

  const visibleSplits = useMemo(
    () =>
      splitFilter === 'all'
        ? TRAINING_SPLITS
        : TRAINING_SPLITS.filter((s) => s.categories.includes(splitFilter)),
    [splitFilter]
  );

  const activeSplit: TrainingSplit | null = useMemo(
    () =>
      selectedSplitId
        ? TRAINING_SPLITS.find((s) => s.id === selectedSplitId) ?? null
        : null,
    [selectedSplitId]
  );

  const handleLoadSplitIntoBuilder = (split: TrainingSplit) => {
    onUpdateConfig((prev) => ({
      ...prev,
      goal: split.planPreset.goal,
      days: split.planPreset.days,
      gear: split.planPreset.gear,
      lvl: split.planPreset.lvl,
      sw: {},
    }));
    onSelectSplitId(null);
    onChangePlanTab('builder');
    onToast(`Loaded "${split.title}" preset into your 12-week builder`);
  };

  const handleDownloadSplitTxt = (split: TrainingSplit) => {
    const txt = buildBlueprintText(macros, macroGoal, split);
    downloadTextFile(`GymForFree-${split.id}.txt`, txt);
    onToast(`${split.title} blueprint downloaded!`);
  };

  const handleCopySplitPrompt = (split: TrainingSplit) => {
    const prompt = `Act as my personal strength coach. I am running "${split.title}" (${split.days}, ${split.place}). Daily nutrition: ${macros.kcal} kcal (${macros.protein}g protein, ${macros.carbs}g carbs, ${macros.fat}g fat). Schedule:\n${split.schedule.join('\n')}\n\nBuild me a 4-week progressive overload log and recovery checklist.`;
    navigator.clipboard
      ?.writeText(prompt)
      .then(() => onToast('AI Coach prompt copied!'))
      .catch(() => onToast('Copy blocked — try Download Blueprint (.txt).'));
  };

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
            12-week builder <em>&amp; 12 curated splits</em>
          </h2>
          <p className="sub">
            Dial in your adaptive 12-week schedule or grab any of 12 proven
            weekly splits—all free with one-click builder import and blueprint
            export.
          </p>
          <div className="plan-mode-tabs" role="tablist" aria-label="Planning mode">
            <button
              type="button"
              role="tab"
              aria-selected={planTab === 'builder'}
              className={planTab === 'builder' ? 'on' : ''}
              onClick={() => onChangePlanTab('builder')}
            >
              Custom 12-Week Builder
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={planTab === 'splits'}
              className={planTab === 'splits' ? 'on' : ''}
              onClick={() => onChangePlanTab('splits')}
            >
              12 Curated Splits
            </button>
          </div>
        </div>

        {planTab === 'splits' ? (
          <div className="splits-wrap">
            <div className="splits-filter" role="tablist" aria-label="Filter training splits">
              {(
                [
                  ['all', 'All 12 Splits'],
                  ['gym', 'Full Gym'],
                  ['home', 'Home & Dumbbells'],
                  ['lean', 'Fat Loss / Lean'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={splitFilter === k}
                  className={splitFilter === k ? 'on' : ''}
                  onClick={() => setSplitFilter(k)}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="splits-grid">
              {visibleSplits.map((split) => (
                <article
                  key={split.id}
                  className="split-card"
                  onClick={() => onSelectSplitId(split.id)}
                >
                  <div
                    className="split-banner"
                    style={{
                      background: `linear-gradient(135deg, ${split.accentFrom}33 0%, ${split.accentTo}22 55%, rgba(16,18,24,0.92) 100%)`,
                      borderBottom: `1px solid ${split.accentFrom}44`,
                    }}
                  >
                    <span
                      className="split-badge"
                      style={{ color: split.accentFrom, borderColor: `${split.accentFrom}66` }}
                    >
                      {split.badge}
                    </span>
                    <span className="split-time">{split.time}</span>
                  </div>
                  <div className="split-body">
                    <h3>{split.title}</h3>
                    <div className="split-tags">
                      <span>{split.days}</span>
                      <span>{split.place}</span>
                      <span>{split.goal}</span>
                    </div>
                    <p>{split.desc}</p>
                    <div className="split-foot">
                      <span>{split.schedule.length} training blocks</span>
                      <strong>Inspect &amp; load &rarr;</strong>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        ) : (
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
        )}
      </div>

      {activeSplit ? (
        <div
          className="split-modal-bg"
          role="dialog"
          aria-modal="true"
          aria-label={activeSplit.title}
          onClick={(e) => {
            if (e.target === e.currentTarget) onSelectSplitId(null);
          }}
        >
          <div className="split-modal">
            <div className="split-modal-hd">
              <div>
                <p className="ey">
                  {activeSplit.days} · {activeSplit.place} · {activeSplit.time}
                </p>
                <h3>{activeSplit.title}</h3>
              </div>
              <button
                type="button"
                className="split-x"
                aria-label="Close split details"
                onClick={() => onSelectSplitId(null)}
              >
                &times;
              </button>
            </div>

            <p className="split-modal-desc">{activeSplit.desc}</p>

            <div className="split-sched">
              {activeSplit.schedule.map((line, i) => (
                <div key={i} className="split-sched-row">
                  <span className="split-sched-num">0{i + 1}</span>
                  <span>{line}</span>
                </div>
              ))}
            </div>

            <div className="split-modal-macros">
              <span>Paired with your live Fuel targets:</span>
              <strong>
                {macros.kcal.toLocaleString()} kcal · {macros.protein}g P ·{' '}
                {macros.carbs}g C · {macros.fat}g F
              </strong>
            </div>

            <div className="split-modal-acts">
              <button
                type="button"
                className="bt"
                onClick={() => handleLoadSplitIntoBuilder(activeSplit)}
              >
                Load into 12-Week Builder
              </button>
              <button
                type="button"
                className="bt gh"
                onClick={() => handleDownloadSplitTxt(activeSplit)}
              >
                Download Blueprint (.txt)
              </button>
              <button
                type="button"
                className="bt gh"
                onClick={() => handleCopySplitPrompt(activeSplit)}
              >
                Copy AI Coach Prompt
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
