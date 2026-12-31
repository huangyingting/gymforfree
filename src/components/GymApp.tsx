'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_MACRO_INPUT,
  computeMacroTargets,
  type FormLabCatalogItem,
  type MacroInput,
  type UnifiedModelId,
} from '@/data/programs';
import { assetUrl } from '@/lib/assets';
import { buildWorkoutSession } from '@/lib/progression';
import {
  DEFAULT_GYM_STATE,
  loadGymState,
  saveGymState,
} from '@/lib/storage';
import type {
  GymState,
  LoggedExercise,
  PlanConfig,
  WeightUnit,
  WorkoutSession,
} from '@/types/gym';
import { LogoMark } from './LogoMark';
import { Icon } from './Icon';
import { useLanguage } from './Language';
import { PlanFuelView } from './PlanFuelView';
import { SearchDialog } from './SearchDialog';
import { StudioView } from './StudioView';
import { TrainView, type ExtraWorkoutItem } from './TrainView';

type AppTab = 'studio' | 'train' | 'plan';

const MODEL_STORAGE_KEY = 'gff_model_v2';
const MACRO_STORAGE_KEY = 'gff_macro_v2';

export function GymApp() {
  const { zh, toggle } = useLanguage();
  const [tab, setTab] = useState<AppTab>('studio');
  const [catalog, setCatalog] = useState<FormLabCatalogItem[]>([]);
  const [activeClipId, setActiveClipId] = useState<string>('barbell-bench-press');
  const [model, setModel] = useState<UnifiedModelId>('athlete');
  const [gymState, setGymState] = useState<GymState>(DEFAULT_GYM_STATE);
  const [macroInput, setMacroInput] = useState<MacroInput>(DEFAULT_MACRO_INPUT);
  const [extraItems, setExtraItems] = useState<ExtraWorkoutItem[]>([]);
  const [focusedExtraClipId, setFocusedExtraClipId] = useState<string | null>(
    null
  );
  const [searchOpen, setSearchOpen] = useState(false);
  const [catalogError, setCatalogError] = useState(false);

  // Hydrate persisted state safely after SSR hydration
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      setGymState(loadGymState());
      try {
        const savedModel = localStorage.getItem(MODEL_STORAGE_KEY);
        if (
          savedModel === 'athlete' ||
          savedModel === 'anatomy' ||
          savedModel === 'lab-f' ||
          savedModel === 'lab-m'
        ) {
          setModel(savedModel);
        }
        const rawMacro = localStorage.getItem(MACRO_STORAGE_KEY);
        if (rawMacro) {
          const parsed = JSON.parse(rawMacro) as Partial<MacroInput>;
          setMacroInput((prev) => ({ ...prev, ...parsed }));
        }
      } catch {
        // ignore storage errors
      }
      const h = window.location.hash.replace('#', '');
      if (h === 'train' || h === 'plan' || h === 'studio') {
        setTab(h);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Load 684-clip catalog JSON
  useEffect(() => {
    let cancelled = false;
    fetch(assetUrl('data/form-lab-catalog.json'))
      .then((r) => r.json() as Promise<FormLabCatalogItem[]>)
      .then((items) => {
        if (!cancelled && Array.isArray(items)) setCatalog(items);
      })
      .catch(() => { if (!cancelled) setCatalogError(true); });
    return () => {
      cancelled = true;
    };
  }, []);

  // Register safe media-only SW (v5 never intercepts HTML or /_next/)
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker
      .register(assetUrl('sw.js'), { updateViaCache: 'none' })
      .then((reg) => reg.update().catch(() => {}))
      .catch(() => {});
  }, []);

  // Global Cmd+K / Ctrl+K shortcut for instant exercise search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Persist macro inputs
  useEffect(() => {
    try {
      localStorage.setItem(MACRO_STORAGE_KEY, JSON.stringify(macroInput));
    } catch {
      // ignore
    }
  }, [macroInput]);

  const handleModelChange = useCallback((next: UnifiedModelId) => {
    setModel(next);
    try {
      localStorage.setItem(MODEL_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  const switchTab = useCallback((next: AppTab) => {
    setTab(next);
    window.scrollTo(0, 0);
    try {
      window.history.replaceState(null, '', `#${next}`);
    } catch {
      // ignore
    }
  }, []);

  const persistGymState = useCallback(
    (updater: (prev: GymState) => GymState) => {
      setGymState((prev) => {
        const next = updater(prev);
        saveGymState(next);
        return next;
      });
    },
    []
  );

  const handleUpdatePlan = useCallback(
    (patch: Partial<PlanConfig>) => {
      persistGymState((prev) => {
        const nextPlan = { ...prev.plan, ...patch };
        return {
          ...prev,
          plan: nextPlan,
          cur: buildWorkoutSession(nextPlan, prev.week, 0),
        };
      });
    },
    [persistGymState]
  );

  const handleSetWeek = useCallback(
    (week: number) => {
      persistGymState((prev) => ({
        ...prev,
        week,
        cur: buildWorkoutSession(prev.plan, week, prev.cur?.dayIndex ?? 0),
      }));
    },
    [persistGymState]
  );

  const handleSaveSession = useCallback(
    (session: WorkoutSession) => {
      persistGymState((prev) => ({ ...prev, cur: session }));
    },
    [persistGymState]
  );

  const handleCommitWorkout = useCallback(
    (dayName: string, week: number, exercises: LoggedExercise[]) => {
      const volume = exercises.reduce(
        (sum, ex) =>
          sum + ex.sets.reduce((s, set) => s + set.w * set.r, 0),
        0
      );
      persistGymState((prev) => ({
        ...prev,
        log: [
          ...prev.log,
          { date: Date.now(), name: dayName, week, exercises, volume },
        ],
      }));
    },
    [persistGymState]
  );

  const handleSetUnit = useCallback(
    (unit: WeightUnit) => {
      persistGymState((prev) => ({ ...prev, unit }));
    },
    [persistGymState]
  );

  const handleStartDay = useCallback(
    (dayIndex: number) => {
      setFocusedExtraClipId(null);
      persistGymState((prev) => ({
        ...prev,
        cur: buildWorkoutSession(prev.plan, prev.week, dayIndex),
      }));
      switchTab('train');
    },
    [persistGymState, switchTab]
  );

  const handleInspectClip = useCallback(
    (clipId: string) => {
      setActiveClipId(clipId);
      switchTab('studio');
    },
    [switchTab]
  );

  const handleTrainClip = useCallback(
    (clip: FormLabCatalogItem) => {
      setExtraItems((prev) => {
        if (prev.some((e) => e.clip.id === clip.id)) return prev;
        return [
          ...prev,
          {
            clip,
            sets: [
              { w: '', r: '', ok: false },
              { w: '', r: '', ok: false },
              { w: '', r: '', ok: false },
            ],
          },
        ];
      });
      setFocusedExtraClipId(clip.id);
      switchTab('train');
    },
    [switchTab]
  );

  const dailyFuel = useMemo(() => {
    const res = computeMacroTargets(macroInput);
    return { calories: res.kcal, protein: res.protein };
  }, [macroInput]);

  return (
    <div className="app-shell">
      <header className="app-bar">
        <button
          type="button"
          className="app-brand"
          onClick={() => switchTab('studio')}
          aria-label={zh ? 'GymForFree 首页' : 'GymForFree Home'}
        >
          <LogoMark />
          <span>GymForFree</span>
        </button>

        <nav className="app-tabs" aria-label={zh ? '主导航' : 'Main navigation'}>
          <button
            type="button"
            className={`app-tab${tab === 'studio' ? ' active' : ''}`}
            onClick={() => switchTab('studio')}
          >
            <Icon name="explore" /> {zh ? '探索动作' : 'Explore'}
          </button>
          <button
            type="button"
            className={`app-tab${tab === 'train' ? ' active' : ''}`}
            onClick={() => switchTab('train')}
          >
            <Icon name="workout" /> {zh ? '训练' : 'Workout'}
          </button>
          <button
            type="button"
            className={`app-tab${tab === 'plan' ? ' active' : ''}`}
            onClick={() => switchTab('plan')}
          >
            <Icon name="plan" /> {zh ? '我的计划' : 'My plan'}
          </button>
        </nav>

        <div className="header-actions">
          <button type="button" className="app-search-btn" onClick={() => setSearchOpen(true)}
            aria-label={zh ? '搜索 684 个动作' : 'Search 684 exercises'}>
            <Icon name="search" />
            <span>{zh ? '查找动作' : 'Find an exercise'}</span>
          </button>
          <button type="button" className="language-switch" onClick={toggle}
            lang={zh ? 'en' : 'zh-CN'} title={zh ? 'Switch to English' : '切换到简体中文'}>
            {zh ? 'English' : '中文'}
          </button>
        </div>
      </header>

      <main className="app-main">
        {catalogError && (
          <p role="alert">{zh ? '动作加载失败。' : 'Could not load exercises. '}
            <button className="link-btn" onClick={() => location.reload()}>{zh ? '重试' : 'Try again'}</button>
          </p>
        )}
        {tab === 'studio' && !catalogError && (
          <StudioView
            catalog={catalog}
            activeClipId={activeClipId}
            onSelectClip={setActiveClipId}
            model={model}
            onModelChange={handleModelChange}
            onTrainExercise={handleTrainClip}
            onBrowse={() => setSearchOpen(true)}
          />
        )}

        {tab === 'train' && (
          <TrainView
            state={gymState}
            catalog={catalog}
            model={model}
            onModelChange={handleModelChange}
            dailyFuelSummary={dailyFuel}
            extraItems={extraItems}
            onUpdateExtraItems={setExtraItems}
            focusedExtraClipId={focusedExtraClipId}
            onFocusExtra={(clipId) => setFocusedExtraClipId(clipId)}
            onClearFocusedExtra={() => setFocusedExtraClipId(null)}
            onSaveSession={handleSaveSession}
            onCommitWorkout={handleCommitWorkout}
            onSetUnit={handleSetUnit}
            onOpenStudioClip={handleInspectClip}
          />
        )}

        {tab === 'plan' && (
          <PlanFuelView
            state={gymState}
            macroInput={macroInput}
            onUpdateMacroInput={setMacroInput}
            onUpdatePlan={handleUpdatePlan}
            onSetWeek={handleSetWeek}
            onStartDay={handleStartDay}
            onInspectClip={handleInspectClip}
          />
        )}
      </main>

      <SearchDialog
        open={searchOpen}
        catalog={catalog}
        onClose={() => setSearchOpen(false)}
        onSelectClip={handleInspectClip}
        onTrainClip={handleTrainClip}
      />
    </div>
  );
}
