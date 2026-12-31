'use client';

import React, { useMemo, useState } from 'react';
import { DEMO_VARIATIONS, getClipIdForExercise } from '@/data/exerciseCatalog';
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
import { Dropdown } from './Dropdown';
import { useLanguage } from './Language';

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
  const { zh, t } = useLanguage();
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [mealFilter, setMealFilter] = useState<'all' | MacroGoal>('all');
  const [loggedMealIds, setLoggedMealIds] = useState<string[]>([]);
  const [expandedMealId, setExpandedMealId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [nutrition, setNutrition] = useState(false);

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
  const blueprint = () => buildBlueprintText(macros, macroInput.goal, chosenSplit, zh);

  const handleCopyBlueprint = async () => {
    const text = blueprint();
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
    <section className="planfuel-workspace" aria-label={zh ? '计划与每日营养' : 'Plan and Daily Fuel'}>
      <div className="page-heading">
        <h1>{zh ? '我的' : 'My '}<em>{zh ? '计划' : 'plan'}</em></h1>
        <div className="plan-toggle">
          <button aria-pressed={!nutrition} onClick={() => setNutrition(false)}>{zh ? '训练' : 'Training'}</button>
          <button aria-pressed={nutrition} onClick={() => setNutrition(true)}>{zh ? '营养' : 'Nutrition'}</button>
        </div>
      </div>
      <div className="planfuel-grid">
        <div className="pf-col" hidden={nutrition}>
            <div className="pf-block-head">
              <h2>{zh ? `每周训练 ${days.length} 天` : `${days.length} days a week`}</h2>
              <Dropdown label="Program week" value={state.week} onChange={onSetWeek} align="end"
                options={Array.from({ length: 12 }, (_, i) => ({ id: i + 1, label: zh ? `第 ${i + 1} 周` : `Week ${i + 1}` }))} />
            </div>

          <details className="customize">
            <summary>{zh ? '定制训练计划' : 'Customize my routine'}</summary>
            <div className="preset-strip" role="group" aria-label={zh ? '训练模板' : 'Quick split presets'}>
              {TRAINING_SPLITS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={`preset-chip${activePresetId === s.id ? ' active' : ''}`}
                  onClick={() => applySplitPreset(s)}
                  title={`${t(s.days)} · ${t(s.place)} · ${t(s.goal)}`}
                >
                  <strong>{t(s.title)}</strong>
                  <em>{t(s.days)}</em>
                </button>
              ))}
            </div>

            {/* Clean inline setup matrix */}
            <div className="setup-matrix">
              {PLAN_QUESTIONS.map((q) => (
                <div key={q.key} className="setup-row">
                  <span className="setup-label">{t(q.label)}</span>
                  <div className="setup-pills">
                    {q.options.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        className={`pill-sm${state.plan[q.key] === opt.value ? ' active' : ''}`}
                        onClick={() => handlePlanChange(q.key, opt.value)}
                      >
                        {zh && opt.label === 'Muscle' ? '增肌' : t(opt.label)}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </details>

          <div className="pf-block">
            <div className="schedule-list">
              {days.map((day, dayIdx) => (
                <div key={day.name} className="schedule-day">
                  <div className="schedule-day-head">
                    <div>
                      <span className="schedule-day-idx">{zh ? `第 ${dayIdx + 1} 天` : `Day ${dayIdx + 1}`}</span>
                      <strong>{t(day.name)}</strong>
                      <em>{day.items.length} {zh ? '个动作' : 'exercises'}</em>
                    </div>
                    <button
                      type="button"
                      className="btn-start-day"
                      onClick={() => onStartDay(dayIdx)}
                    >
                      {zh ? '开始' : 'Start'} →
                    </button>
                  </div>

                  <details className="schedule-moves" open={dayIdx === (state.cur?.dayIndex ?? 0)}>
                    <summary>{zh ? '查看动作' : 'View exercises'}</summary>
                    {day.items.map((item) => (
                      <button
                        key={item.exercise.id}
                        type="button"
                        className="schedule-move-row"
                        onClick={() =>
                          onInspectClip(getClipIdForExercise(item.exercise.id))
                        }
                        title={zh ? '查看 3D 动作示范' : 'See this move in 3D'}
                      >
                        <span>
                          {t(item.exercise.name)}
                          {DEMO_VARIATIONS[item.exercise.id] && (
                            <small>{zh ? '示范：' : 'Demo: '}{t(DEMO_VARIATIONS[item.exercise.id] ?? '')}</small>
                          )}
                        </span>
                        <em>
                          {item.sets} × {t(item.repLabel)}
                        </em>
                      </button>
                    ))}
                  </details>
                </div>
              ))}
            </div>
          </div>

          {/* Compact Recent Logged History */}
          {state.log.length > 0 && (
            <div className="pf-block">
              <div className="pf-block-head">
                <div>
                  <span className="pf-eyebrow">{zh ? '训练记录' : 'Logged Sessions'}</span>
                  <h3>{zh ? '最近训练' : 'Recent History'} ({state.log.length})</h3>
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
                          <strong>{entry.name ? t(entry.name) : zh ? '训练' : 'Session'}</strong> · {zh ? `第 ${entry.week ?? 1} 周` : `W${entry.week ?? 1}`}
                        </span>
                        <em>
                          {setCount} {zh ? '组' : 'sets'} ·{' '}
                          {new Date(entry.date).toLocaleDateString(zh ? 'zh-CN' : undefined)}
                        </em>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}
        </div>

        <div className="pf-col" hidden={!nutrition}>
          <div className="pf-block">
            <div className="pf-block-head">
              <div>
                <h2>{zh ? '每日目标' : 'Daily targets'}</h2>
              </div>
              <div className="unit-toggle" role="group" aria-label={zh ? '身体测量单位' : 'Body measurement unit'}>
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
                <span>{zh ? '千卡 / 天' : 'kcal / day'}</span>
              </div>
              <div className="macro-triad">
                <div className="macro-stat is-p">
                  <strong>{macros.protein}g</strong>
                  <span>{zh ? '蛋白质' : 'Protein'}</span>
                </div>
                <div className="macro-stat is-c">
                  <strong>{macros.carbs}g</strong>
                  <span>{zh ? '碳水' : 'Carbs'}</span>
                </div>
                <div className="macro-stat is-f">
                  <strong>{macros.fat}g</strong>
                  <span>{zh ? '脂肪' : 'Fat'}</span>
                </div>
              </div>
            </div>

            <div className="macro-bar" aria-hidden="true">
              <span className="is-p" style={{ width: `${pPct}%` }} />
              <span className="is-c" style={{ width: `${cPct}%` }} />
              <span className="is-f" style={{ width: `${fPct}%` }} />
            </div>

            <p className="macro-outlook">
              {t(macros.projection)} · {zh ? '每日目标' : 'Target'} <strong>{macros.steps}</strong> {zh ? '步' : 'steps/day.'}
            </p>

            <details className="customize">
            <summary>{zh ? '调整我的目标' : 'Adjust my targets'}</summary>
            <div className="macro-inputs">
              <label>
                <span>{t('Goal')}</span>
                <Dropdown<MacroGoal> label="Goal" value={macroInput.goal}
                  onChange={(goal) => onUpdateMacroInput((p) => ({ ...p, goal }))}
                  options={[
                    { id: 'cut', label: 'Cut (-450 kcal)' },
                    { id: 'recomp', label: 'Recomp (Maint.)' },
                    { id: 'bulk', label: 'Lean Bulk (+300)' },
                  ]} />
              </label>

              <label>
                <span>{t('Sex')}</span>
                <Dropdown<MacroInput['sex']> label="Sex" value={macroInput.sex}
                  onChange={(sex) => onUpdateMacroInput((p) => ({ ...p, sex }))}
                  options={[{ id: 'female', label: 'Female' }, { id: 'male', label: 'Male' }]} />
              </label>

              <label>
                <span>{zh ? '体重' : 'Weight'} ({macroInput.unit === 'metric' ? 'kg' : 'lb'})</span>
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
                <span>{zh ? '身高' : 'Height'} ({macroInput.unit === 'metric' ? 'cm' : 'in'})</span>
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
                <span>{zh ? '年龄' : 'Age'}</span>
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
                <span>{t('Activity')}</span>
                <Dropdown label="Activity" value={macroInput.activityMult}
                  onChange={(activityMult) => onUpdateMacroInput((p) => ({ ...p, activityMult }))}
                  options={[
                    { id: 1.2, label: 'Sedentary' },
                    { id: 1.375, label: 'Light (1–2d)' },
                    { id: 1.55, label: 'Moderate (3–5d)' },
                    { id: 1.725, label: 'High (6d)' },
                  ]} />
              </label>
            </div>
            </details>
          </div>

          <div className="pf-block">
            <div className="pf-block-head">
              <div>
                <h3>{zh ? '今日餐食' : 'Today’s meals'}</h3>
              </div>
              <div className="meal-filter-pills">
                {(['all', 'cut', 'recomp', 'bulk'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    className={`pill-xs${mealFilter === g ? ' active' : ''}`}
                    onClick={() => setMealFilter(g)}
                  >
                    {zh ? t(g) : g.charAt(0).toUpperCase() + g.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            {/* Live daily intake progress */}
            <div className="intake-strip">
              <div>
                <span>{zh ? '今日已摄入' : 'Logged Today'}</span>
                <strong>
                  {loggedTotals.kcal} / {macros.kcal} kcal · {loggedTotals.protein} /{' '}
                  {macros.protein}g {zh ? '蛋白质' : 'protein'}
                </strong>
              </div>
              {loggedMealIds.length > 0 && (
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => setLoggedMealIds([])}
                >
                  {zh ? '清空' : 'Clear'}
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
                        <span className="meal-title">{t(meal.title)}</span>
                        <span className="meal-meta">
                          {t(meal.time)} · {meal.kcal} kcal ·{' '}
                          <strong>{meal.protein}g {zh ? '蛋白质' : 'P'}</strong> · {meal.carbs}{zh ? 'g 碳水' : 'C'} ·{' '}
                          {meal.fat}{zh ? 'g 脂肪' : 'F'}
                        </span>
                      </button>
                      <button
                        type="button"
                        className={`meal-log-btn${logged ? ' active' : ''}`}
                        onClick={() => toggleMealLog(meal.id)}
                      >
                        {logged ? (zh ? '✓ 已记录' : '✓ Logged') : (zh ? '+ 记录' : '+ Log')}
                      </button>
                    </div>
                    {open && (
                      <div className="meal-detail">
                        <p className="meal-ings">
                          {meal.ingredients.map(t).join(' · ')}
                        </p>
                        <p className="meal-steps">{t(meal.steps)}</p>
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
              {copied ? (zh ? '✓ 已复制' : '✓ Copied Blueprint') : (zh ? '复制训练与营养计划' : 'Copy Plan & Macros')}
            </button>
            <button
              type="button"
              className="btn-ghost-sm"
              onClick={() =>
                downloadTextFile(
                  'gymforfree-blueprint.txt',
                  blueprint()
                )
              }
            >
              {zh ? '下载 .txt' : 'Download .txt'}
            </button>
            <button
              type="button"
              className="btn-ghost-sm"
              onClick={() => window.print()}
            >
              {zh ? '打印' : 'Print'}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
