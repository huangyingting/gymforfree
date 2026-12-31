'use client';

import React, { useMemo, useState } from 'react';
import { getClipIdForExercise } from '@/data/exerciseCatalog';
import {
  PLAN_GOAL_TO_MACRO_GOAL,
  PROTEIN_MEALS,
  TRAINING_SPLITS,
  buildBlueprintText,
  computeMacroTargets,
  downloadTextFile,
  type MacroGoal,
  type MacroInput,
  type MacroUnit,
  type TrainingSplit,
} from '@/data/programs';
import { PLAN_QUESTIONS, generateWeeklyPlan } from '@/lib/planner';
import type { GymState, PlanConfig } from '@/types/gym';

export interface PlanFuelViewProps {
  state: GymState;
  macroInput: MacroInput;
  onUpdateMacroInput: React.Dispatch<React.SetStateAction<MacroInput>>;
  onUpdatePlan: (patch: Partial<PlanConfig>) => void;
  onSetWeek: (week: number) => void;
  onStartDay: (dayIndex: number) => void;
  onInspectClip: (clipId: string) => void;
}

export function PlanFuelView({
  state,
  macroInput,
  onUpdateMacroInput,
  onUpdatePlan,
  onSetWeek,
  onStartDay,
  onInspectClip,
}: PlanFuelViewProps) {
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [mealFilter, setMealFilter] = useState<'all' | MacroGoal>('all');
  const [loggedMealIds, setLoggedMealIds] = useState<string[]>([]);
  const [expandedMealId, setExpandedMealId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const days = useMemo(
    () => generateWeeklyPlan(state.plan, state.week),
    [state.plan, state.week]
  );

  const macros = useMemo(
    () => computeMacroTargets(macroInput),
    [macroInput]
  );

  const filteredMeals = useMemo(() => {
    if (mealFilter === 'all') return PROTEIN_MEALS;
    return PROTEIN_MEALS.filter((m) => m.goal === mealFilter);
  }, [mealFilter]);

  const loggedTotals = useMemo(() => {
    let kcal = 0;
    let protein = 0;
    for (const id of loggedMealIds) {
      const m = PROTEIN_MEALS.find((x) => x.id === id);
      if (m) {
        kcal += m.kcal;
        protein += m.protein;
      }
    }
    return { kcal, protein };
  }, [loggedMealIds]);

  const handlePlanChange = (key: keyof PlanConfig, value: string) => {
    setActivePresetId(null);
    onUpdatePlan({ [key]: value } as Partial<PlanConfig>);
    if (key === 'goal') {
      const nextMacroGoal =
        PLAN_GOAL_TO_MACRO_GOAL[value as PlanConfig['goal']];
      if (nextMacroGoal) {
        onUpdateMacroInput((prev) => ({ ...prev, goal: nextMacroGoal }));
      }
    }
  };

  const applySplitPreset = (split: TrainingSplit) => {
    setActivePresetId(split.id);
    onUpdatePlan(split.planPreset);
    const nextMacroGoal = PLAN_GOAL_TO_MACRO_GOAL[split.planPreset.goal];
    if (nextMacroGoal) {
      onUpdateMacroInput((prev) => ({ ...prev, goal: nextMacroGoal }));
    }
  };

  const toggleUnit = (nextUnit: MacroUnit) => {
    if (nextUnit === macroInput.unit) return;
    onUpdateMacroInput((prev) => ({
      ...prev,
      unit: nextUnit,
      weight:
        nextUnit === 'imperial'
          ? Math.round(prev.weight * 2.20462)
          : Math.round(prev.weight / 2.20462),
      height:
        nextUnit === 'imperial'
          ? Math.round(prev.height / 2.54)
          : Math.round(prev.height * 2.54),
    }));
  };

  const toggleMealLog = (id: string) => {
    setLoggedMealIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const chosenSplit = TRAINING_SPLITS.find((s) => s.id === activePresetId);

  const handleCopyBlueprint = async () => {
    const text = buildBlueprintText(macros, macroInput.goal, chosenSplit);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      downloadTextFile('gymforfree-blueprint.txt', text);
    }
  };

  const totalMacroCals = Math.max(
    1,
    macros.protein * 4 + macros.carbs * 4 + macros.fat * 9
  );
  const pPct = Math.round(((macros.protein * 4) / totalMacroCals) * 100);
  const cPct = Math.round(((macros.carbs * 4) / totalMacroCals) * 100);
  const fPct = Math.max(5, 100 - pPct - cPct);

  return (
    <section className="planfuel-workspace" aria-label="Plan and Daily Fuel">
      <div className="planfuel-grid">
        {/* LEFT COLUMN: Training Plan & Weekly Schedule */}
        <div className="pf-col">
          <div className="pf-block">
            <div className="pf-block-head">
              <div>
                <span className="pf-eyebrow">Training Setup</span>
                <h2>Weekly Split &amp; Schedule</h2>
              </div>
              <div className="week-picker">
                <span>Week</span>
                <select
                  value={state.week}
                  onChange={(e) => onSetWeek(Number(e.target.value))}
                  aria-label="Program week"
                >
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((w) => (
                    <option key={w} value={w}>
                      Week {w}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Compact single-row quick split presets (replaces 12 giant decorative cards!) */}
            <div className="preset-strip" role="group" aria-label="Quick split presets">
              {TRAINING_SPLITS.slice(0, 8).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={`preset-chip${activePresetId === s.id ? ' active' : ''}`}
                  onClick={() => applySplitPreset(s)}
                  title={`${s.days} · ${s.place} · ${s.goal}`}
                >
                  <strong>{s.title}</strong>
                  <em>{s.days}</em>
                </button>
              ))}
            </div>

            {/* Clean inline setup matrix */}
            <div className="setup-matrix">
              {PLAN_QUESTIONS.map((q) => (
                <div key={q.key} className="setup-row">
                  <span className="setup-label">{q.label}</span>
                  <div className="setup-pills">
                    {q.options.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        className={`pill-sm${state.plan[q.key] === opt.value ? ' active' : ''}`}
                        onClick={() => handlePlanChange(q.key, opt.value)}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Weekly Schedule List */}
          <div className="pf-block">
            <div className="pf-block-head">
              <div>
                <span className="pf-eyebrow">
                  {days.length} Days / Week · Week {state.week}
                </span>
                <h3>Your Schedule</h3>
              </div>
            </div>

            <div className="schedule-list">
              {days.map((day, dayIdx) => (
                <div key={day.name} className="schedule-day">
                  <div className="schedule-day-head">
                    <div>
                      <span className="schedule-day-idx">Day {dayIdx + 1}</span>
                      <strong>{day.name}</strong>
                      <em>{day.items.length} exercises</em>
                    </div>
                    <button
                      type="button"
                      className="btn-start-day"
                      onClick={() => onStartDay(dayIdx)}
                    >
                      Start Day →
                    </button>
                  </div>

                  <div className="schedule-moves">
                    {day.items.map((item) => (
                      <button
                        key={item.exercise.id}
                        type="button"
                        className="schedule-move-row"
                        onClick={() =>
                          onInspectClip(getClipIdForExercise(item.exercise.id))
                        }
                        title="Open in 3D Studio"
                      >
                        <span>{item.exercise.name}</span>
                        <em>
                          {item.sets} × {item.repLabel}
                        </em>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Compact Recent Logged History */}
          {state.log.length > 0 && (
            <div className="pf-block">
              <div className="pf-block-head">
                <div>
                  <span className="pf-eyebrow">Logged Sessions</span>
                  <h3>Recent History ({state.log.length})</h3>
                </div>
              </div>
              <div className="history-list">
                {state.log
                  .slice(-5)
                  .reverse()
                  .map((entry, idx) => {
                    const setCount = entry.exercises.reduce(
                      (acc, e) => acc + e.sets.length,
                      0
                    );
                    return (
                      <div key={`${entry.date}-${idx}`} className="history-row">
                        <span>
                          <strong>{entry.name ?? 'Session'}</strong> · W
                          {entry.week ?? 1}
                        </span>
                        <em>
                          {setCount} sets ·{' '}
                          {new Date(entry.date).toLocaleDateString()}
                        </em>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Synced Daily Fuel & Practical Meal Picker */}
        <div className="pf-col">
          <div className="pf-block">
            <div className="pf-block-head">
              <div>
                <span className="pf-eyebrow">Synced to Plan Goal</span>
                <h2>Daily Fuel &amp; Macros</h2>
              </div>
              <div className="unit-toggle" role="group" aria-label="Body measurement unit">
                <button
                  type="button"
                  className={macroInput.unit === 'metric' ? 'active' : ''}
                  onClick={() => toggleUnit('metric')}
                >
                  kg/cm
                </button>
                <button
                  type="button"
                  className={macroInput.unit === 'imperial' ? 'active' : ''}
                  onClick={() => toggleUnit('imperial')}
                >
                  lb/in
                </button>
              </div>
            </div>

            {/* Big crisp macro target strip */}
            <div className="macro-readout">
              <div className="macro-kcal">
                <strong>{macros.kcal.toLocaleString()}</strong>
                <span>kcal / day</span>
              </div>
              <div className="macro-triad">
                <div className="macro-stat is-p">
                  <strong>{macros.protein}g</strong>
                  <span>Protein</span>
                </div>
                <div className="macro-stat is-c">
                  <strong>{macros.carbs}g</strong>
                  <span>Carbs</span>
                </div>
                <div className="macro-stat is-f">
                  <strong>{macros.fat}g</strong>
                  <span>Fat</span>
                </div>
              </div>
            </div>

            <div className="macro-bar" aria-hidden="true">
              <span className="is-p" style={{ width: `${pPct}%` }} />
              <span className="is-c" style={{ width: `${cPct}%` }} />
              <span className="is-f" style={{ width: `${fPct}%` }} />
            </div>

            <p className="macro-outlook">
              {macros.projection} · Target <strong>{macros.steps}</strong> steps/day.
            </p>

            {/* Compact inline body stats */}
            <div className="macro-inputs">
              <label>
                <span>Goal</span>
                <select
                  value={macroInput.goal}
                  onChange={(e) =>
                    onUpdateMacroInput((p) => ({
                      ...p,
                      goal: e.target.value as MacroGoal,
                    }))
                  }
                >
                  <option value="cut">Cut (-450 kcal)</option>
                  <option value="recomp">Recomp (Maint.)</option>
                  <option value="bulk">Lean Bulk (+300)</option>
                </select>
              </label>

              <label>
                <span>Sex</span>
                <select
                  value={macroInput.sex}
                  onChange={(e) =>
                    onUpdateMacroInput((p) => ({
                      ...p,
                      sex: e.target.value as 'female' | 'male',
                    }))
                  }
                >
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                </select>
              </label>

              <label>
                <span>Weight ({macroInput.unit === 'metric' ? 'kg' : 'lb'})</span>
                <input
                  type="number"
                  value={macroInput.weight}
                  onChange={(e) =>
                    onUpdateMacroInput((p) => ({
                      ...p,
                      weight: Number(e.target.value) || 0,
                    }))
                  }
                />
              </label>

              <label>
                <span>Height ({macroInput.unit === 'metric' ? 'cm' : 'in'})</span>
                <input
                  type="number"
                  value={macroInput.height}
                  onChange={(e) =>
                    onUpdateMacroInput((p) => ({
                      ...p,
                      height: Number(e.target.value) || 0,
                    }))
                  }
                />
              </label>

              <label>
                <span>Age</span>
                <input
                  type="number"
                  value={macroInput.age}
                  onChange={(e) =>
                    onUpdateMacroInput((p) => ({
                      ...p,
                      age: Number(e.target.value) || 0,
                    }))
                  }
                />
              </label>

              <label>
                <span>Activity</span>
                <select
                  value={macroInput.activityMult}
                  onChange={(e) =>
                    onUpdateMacroInput((p) => ({
                      ...p,
                      activityMult: Number(e.target.value),
                    }))
                  }
                >
                  <option value={1.2}>Sedentary</option>
                  <option value={1.375}>Light (1–2d)</option>
                  <option value={1.55}>Moderate (3–5d)</option>
                  <option value={1.725}>High (6d)</option>
                </select>
              </label>
            </div>
          </div>

          {/* Compact Scannable High-Protein Meal Tracker (replaces 12 giant meal cards!) */}
          <div className="pf-block">
            <div className="pf-block-head">
              <div>
                <span className="pf-eyebrow">Quick Protein Builder</span>
                <h3>Today&apos;s Meals</h3>
              </div>
              <div className="meal-filter-pills">
                {(['all', 'cut', 'recomp', 'bulk'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    className={`pill-xs${mealFilter === g ? ' active' : ''}`}
                    onClick={() => setMealFilter(g)}
                  >
                    {g === 'all' ? 'All' : g.charAt(0).toUpperCase() + g.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            {/* Live daily intake progress */}
            <div className="intake-strip">
              <div>
                <span>Logged Today</span>
                <strong>
                  {loggedTotals.kcal} / {macros.kcal} kcal · {loggedTotals.protein} /{' '}
                  {macros.protein}g protein
                </strong>
              </div>
              {loggedMealIds.length > 0 && (
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => setLoggedMealIds([])}
                >
                  Clear
                </button>
              )}
            </div>

            <div className="meal-list">
              {filteredMeals.map((meal) => {
                const logged = loggedMealIds.includes(meal.id);
                const open = expandedMealId === meal.id;
                return (
                  <div
                    key={meal.id}
                    className={`meal-row${logged ? ' is-logged' : ''}`}
                  >
                    <div className="meal-row-main">
                      <button
                        type="button"
                        className="meal-row-info"
                        onClick={() =>
                          setExpandedMealId(open ? null : meal.id)
                        }
                      >
                        <span className="meal-title">{meal.title}</span>
                        <span className="meal-meta">
                          {meal.time} · {meal.kcal} kcal ·{' '}
                          <strong>{meal.protein}g P</strong> · {meal.carbs}C ·{' '}
                          {meal.fat}F
                        </span>
                      </button>
                      <button
                        type="button"
                        className={`meal-log-btn${logged ? ' active' : ''}`}
                        onClick={() => toggleMealLog(meal.id)}
                      >
                        {logged ? '✓ Logged' : '+ Log'}
                      </button>
                    </div>
                    {open && (
                      <div className="meal-detail">
                        <p className="meal-ings">
                          {meal.ingredients.join(' · ')}
                        </p>
                        <p className="meal-steps">{meal.steps}</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Clean Blueprint Export Bar */}
          <div className="export-bar">
            <button
              type="button"
              className="btn-ghost-sm"
              onClick={handleCopyBlueprint}
            >
              {copied ? '✓ Copied Blueprint' : 'Copy Plan & Macros'}
            </button>
            <button
              type="button"
              className="btn-ghost-sm"
              onClick={() =>
                downloadTextFile(
                  'gymforfree-blueprint.txt',
                  buildBlueprintText(macros, macroInput.goal, chosenSplit)
                )
              }
            >
              Download .txt
            </button>
            <button
              type="button"
              className="btn-ghost-sm"
              onClick={() => window.print()}
            >
              Print
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
