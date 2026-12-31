'use client';

import { useMemo, useState } from 'react';
import {
  PROTEIN_MEALS,
  buildBlueprintText,
  downloadTextFile,
  type MacroGoal,
  type MacroInput,
  type MacroTargets,
} from '@/data/programs';

interface Props {
  macroInput: MacroInput;
  macros: MacroTargets;
  planGoalLabel: string;
  onChangeInput: (next: MacroInput) => void;
  onOpenSplit: (splitId: string) => void;
  onToast: (msg: string) => void;
}

const ACTIVITY_OPTIONS = [
  { value: 1.2, label: 'Sedentary · Desk job, little exercise' },
  { value: 1.375, label: 'Light · 1–3 workouts / week' },
  { value: 1.55, label: 'Moderate · 3–5 workouts / week' },
  { value: 1.725, label: 'Active · 6–7 workouts / week' },
];

export function FuelSection({
  macroInput,
  macros,
  planGoalLabel,
  onChangeInput,
  onOpenSplit,
  onToast,
}: Props) {
  const [mealFilter, setMealFilter] = useState<'all' | MacroGoal>('all');

  const meals = useMemo(
    () =>
      mealFilter === 'all'
        ? PROTEIN_MEALS
        : PROTEIN_MEALS.filter((m) => m.goal === mealFilter),
    [mealFilter]
  );

  // Compute concentric SVG ring strokes proportional to caloric share
  const totalMacroKcal = Math.max(
    1,
    macros.protein * 4 + macros.carbs * 4 + macros.fat * 9
  );
  const pShare = Math.min(0.95, Math.max(0.18, (macros.protein * 4) / totalMacroKcal + 0.35));
  const cShare = Math.min(0.92, Math.max(0.18, (macros.carbs * 4) / totalMacroKcal + 0.25));
  const fShare = Math.min(0.9, Math.max(0.16, (macros.fat * 9) / totalMacroKcal + 0.3));

  const ring = (r: number, pct: number) => {
    const circ = 2 * Math.PI * r;
    return { circ, offset: circ * (1 - pct) };
  };
  const rP = ring(88, pShare);
  const rC = ring(68, cShare);
  const rF = ring(48, fShare);

  const handleUnitToggle = (unit: 'metric' | 'imperial') => {
    if (unit === macroInput.unit) return;
    if (unit === 'imperial') {
      onChangeInput({
        ...macroInput,
        unit,
        weight: Math.round(macroInput.weight * 2.20462),
        height: Math.round(macroInput.height / 2.54),
      });
    } else {
      onChangeInput({
        ...macroInput,
        unit,
        weight: Math.round(macroInput.weight / 2.20462),
        height: Math.round(macroInput.height * 2.54),
      });
    }
  };

  const handleDownloadBlueprint = () => {
    const txt = buildBlueprintText(macros, macroInput.goal);
    downloadTextFile(`GymForFree-Blueprint-${macroInput.goal}.txt`, txt);
    onToast('Blueprint (.txt) downloaded!');
  };

  const handleCopyPrompt = () => {
    const prompt = `Act as my personal hypertrophy & nutrition coach. Goal: ${macroInput.goal.toUpperCase()}. Daily targets: ${macros.kcal} kcal (${macros.protein}g protein, ${macros.carbs}g carbs, ${macros.fat}g fat) and ${macros.steps} steps/day. Recommended split: ${macros.splitName}. Build me a structured Week 1 progressive overload & meal prep checklist.`;
    navigator.clipboard
      ?.writeText(prompt)
      .then(() => onToast('AI Coach prompt copied — paste into any AI chat!'))
      .catch(() => onToast('Copy blocked by browser — try Blueprint (.txt).'));
  };

  return (
    <section id="fuel" className="sec fuel-sec">
      <div className="w">
        <div className="fuel-ey-row">
          <p className="ey">Fuel Studio · Synced Macros &amp; 10-Min Kitchen</p>
          <span className="fuel-sync-badge">
            Synced with Blueprint · {planGoalLabel}
          </span>
        </div>
        <h2 className="h2">Dial in your calories, protein, and 10-minute meals.</h2>
        <p className="sub">
          Mifflin-St Jeor targets synced to your training split—paired with 12
          high-protein recipes you can actually cook on a busy weeknight. Zero
          paywalls, zero login.
        </p>

        <div className="fuel-grid">
          <div className="fuel-form-card">
            <div className="fuel-row-top">
              <div className="fuel-goal-tabs" role="tablist" aria-label="Nutrition goal">
                {(
                  [
                    ['cut', 'Lose Fat'],
                    ['recomp', 'Recomp'],
                    ['bulk', 'Build Muscle'],
                  ] as const
                ).map(([g, label]) => (
                  <button
                    key={g}
                    type="button"
                    role="tab"
                    aria-selected={macroInput.goal === g}
                    className={macroInput.goal === g ? 'on' : ''}
                    onClick={() => onChangeInput({ ...macroInput, goal: g })}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="fuel-unit-seg" role="group" aria-label="Units">
                <button
                  type="button"
                  className={macroInput.unit === 'metric' ? 'on' : ''}
                  onClick={() => handleUnitToggle('metric')}
                >
                  kg / cm
                </button>
                <button
                  type="button"
                  className={macroInput.unit === 'imperial' ? 'on' : ''}
                  onClick={() => handleUnitToggle('imperial')}
                >
                  lb / in
                </button>
              </div>
            </div>

            <div className="fuel-fields">
              <label className="fuel-field">
                <span>Sex</span>
                <select
                  value={macroInput.sex}
                  onChange={(e) =>
                    onChangeInput({
                      ...macroInput,
                      sex: e.target.value as 'female' | 'male',
                    })
                  }
                >
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                </select>
              </label>

              <label className="fuel-field">
                <span>Age</span>
                <input
                  type="number"
                  min={15}
                  max={85}
                  value={macroInput.age}
                  onChange={(e) =>
                    onChangeInput({
                      ...macroInput,
                      age: Number(e.target.value) || 26,
                    })
                  }
                />
              </label>

              <label className="fuel-field">
                <span>
                  Weight ({macroInput.unit === 'metric' ? 'kg' : 'lb'})
                </span>
                <input
                  type="number"
                  min={35}
                  max={350}
                  value={macroInput.weight}
                  onChange={(e) =>
                    onChangeInput({
                      ...macroInput,
                      weight: Number(e.target.value) || 65,
                    })
                  }
                />
              </label>

              <label className="fuel-field">
                <span>
                  Height ({macroInput.unit === 'metric' ? 'cm' : 'in'})
                </span>
                <input
                  type="number"
                  min={48}
                  max={230}
                  value={macroInput.height}
                  onChange={(e) =>
                    onChangeInput({
                      ...macroInput,
                      height: Number(e.target.value) || 170,
                    })
                  }
                />
              </label>

              <label className="fuel-field full">
                <span>Weekly Activity</span>
                <select
                  value={macroInput.activityMult}
                  onChange={(e) =>
                    onChangeInput({
                      ...macroInput,
                      activityMult: Number(e.target.value) || 1.55,
                    })
                  }
                >
                  {ACTIVITY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="fuel-proj">
              <span className="fuel-proj-lbl">12-Week Outlook</span>
              <p>{macros.projection}</p>
            </div>
          </div>

          <div className="fuel-rings-card">
            <div className="fuel-rings-top">
              <div className="fuel-ring-svg-wrap">
                <svg
                  viewBox="0 0 210 210"
                  className="fuel-ring-svg"
                  aria-label={`${macros.kcal} daily calories`}
                >
                  <circle cx="105" cy="105" r="88" className="ring-bg" />
                  <circle cx="105" cy="105" r="68" className="ring-bg" />
                  <circle cx="105" cy="105" r="48" className="ring-bg" />

                  <circle
                    cx="105"
                    cy="105"
                    r="88"
                    className="ring-fg p"
                    strokeDasharray={rP.circ}
                    strokeDashoffset={rP.offset}
                  />
                  <circle
                    cx="105"
                    cy="105"
                    r="68"
                    className="ring-fg c"
                    strokeDasharray={rC.circ}
                    strokeDashoffset={rC.offset}
                  />
                  <circle
                    cx="105"
                    cy="105"
                    r="48"
                    className="ring-fg f"
                    strokeDasharray={rF.circ}
                    strokeDashoffset={rF.offset}
                  />
                </svg>
                <div className="fuel-ring-center">
                  <strong>{macros.kcal.toLocaleString()}</strong>
                  <span>kcal / day</span>
                </div>
              </div>

              <div className="fuel-legend">
                <div className="fuel-stat p">
                  <span className="dot" />
                  <div>
                    <strong>{macros.protein}g</strong>
                    <small>Protein</small>
                  </div>
                </div>
                <div className="fuel-stat c">
                  <span className="dot" />
                  <div>
                    <strong>{macros.carbs}g</strong>
                    <small>Carbs</small>
                  </div>
                </div>
                <div className="fuel-stat f">
                  <span className="dot" />
                  <div>
                    <strong>{macros.fat}g</strong>
                    <small>Fats</small>
                  </div>
                </div>
                <div className="fuel-stat s">
                  <span className="dot" />
                  <div>
                    <strong>{macros.steps}</strong>
                    <small>Daily steps</small>
                  </div>
                </div>
              </div>
            </div>

            <div className="fuel-rec-row">
              <span>Matched split:</span>
              <button
                type="button"
                className="fuel-rec-link"
                onClick={() => onOpenSplit(macros.splitId)}
              >
                {macros.splitName} →
              </button>
            </div>

            <div className="fuel-actions">
              <button
                type="button"
                className="btn-pri"
                onClick={handleDownloadBlueprint}
              >
                Download Blueprint (.txt)
              </button>
              <button
                type="button"
                className="btn-sec"
                onClick={handleCopyPrompt}
              >
                Copy AI Coach Prompt
              </button>
            </div>
          </div>
        </div>

        <div className="kitchen-hd">
          <div>
            <h3>10-Minute High-Protein Kitchen</h3>
            <p className="kitchen-sub">
              42–64g protein per plate · real supermarket ingredients
            </p>
          </div>
          <div className="kitchen-tabs" role="tablist" aria-label="Meal goal filter">
            {(
              [
                ['all', 'All 12'],
                ['cut', 'Fat Loss'],
                ['recomp', 'Recomp'],
                ['bulk', 'Muscle Gain'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={mealFilter === k}
                className={mealFilter === k ? 'on' : ''}
                onClick={() => setMealFilter(k)}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="meal-grid">
          {meals.map((meal) => (
            <article key={meal.id} className="meal-card">
              <div className="meal-top">
                <span className={`meal-badge ${meal.goal}`}>
                  {meal.goal === 'cut'
                    ? 'Fat Loss'
                    : meal.goal === 'bulk'
                      ? 'Muscle Gain'
                      : 'Recomp'}
                </span>
                <span className="meal-meta">
                  {meal.time} · {meal.cost}
                </span>
              </div>
              <h4>{meal.title}</h4>
              <div className="meal-macros">
                <span className="mm kcal">{meal.kcal} kcal</span>
                <span className="mm p">{meal.protein}g P</span>
                <span className="mm c">{meal.carbs}g C</span>
                <span className="mm f">{meal.fat}g F</span>
              </div>
              <ul className="meal-ings">
                {meal.ingredients.map((ing) => (
                  <li key={ing}>{ing}</li>
                ))}
              </ul>
              <p className="meal-steps">{meal.steps}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
