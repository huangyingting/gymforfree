'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { EXERCISE_BY_ID } from '@/data/exercises';
import { MUSCLES } from '@/data/muscles';
import { playRestChime, primeAudioContext, speakCue } from '@/lib/audio';
import type { FigureEngine } from '@/lib/figureEngine';
import {
  computeNextSuggestion,
  firstUnfinishedSetIndex,
  getSetPlaceholder,
  guidedWeightStepInUnit,
  parseNumericInput,
  toDisplayWeight,
} from '@/lib/progression';
import type {
  ShareCardPayload,
  WeightUnit,
  WorkoutLogEntry,
  WorkoutSession,
} from '@/types/gym';

type GuidedPhase = 'ready' | 'work' | 'log' | 'rest' | 'done';

interface GuidedWorkoutOverlayProps {
  active: boolean;
  session: WorkoutSession;
  unit: WeightUnit;
  log: WorkoutLogEntry[];
  engineRef: React.RefObject<FigureEngine | null>;
  onCommitSet: (
    exIdx: number,
    setIdx: number,
    weightStr: string,
    repsStr: string
  ) => void;
  onFinishSession: () => ShareCardPayload | null;
  onOpenShareCard: (payload: ShareCardPayload) => void;
  onClose: () => void;
}

function splitCue(cue: string): [string, string] {
  const dot = cue.indexOf('. ');
  if (dot < 0) return [cue, ''];
  return [cue.slice(0, dot + 1), cue.slice(dot + 2)];
}

export function GuidedWorkoutOverlay({
  active,
  session,
  unit,
  log,
  engineRef,
  onCommitSet,
  onFinishSession,
  onOpenShareCard,
  onClose,
}: GuidedWorkoutOverlayProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const [initialCursor] = useState(() => {
    for (let i = 0; i < session.exercises.length; i++) {
      const idx = firstUnfinishedSetIndex(session.exercises[i]);
      if (idx >= 0) {
        return { ex: i, set: idx };
      }
    }
    return { ex: 0, set: 0 };
  });

  const [exIdx, setExIdx] = useState(initialCursor.ex);
  const [setIdx, setSetIdx] = useState(initialCursor.set);
  const [phase, setPhase] = useState<GuidedPhase>('ready');
  const [voiceOn, setVoiceOn] = useState(false);

  // Live work counter
  const [repCount, setRepCount] = useState(0);
  const [repDir, setRepDir] = useState('');
  const [holdRemaining, setHoldRemaining] = useState(0);
  const [popKey, setPopKey] = useState(0);

  // Log phase inputs
  const [logWeight, setLogWeight] = useState('');
  const [logReps, setLogReps] = useState('');

  // Rest phase countdown
  const [restTotal, setRestTotal] = useState(60);
  const [restLeft, setRestLeft] = useState(0);

  // Done summary
  const [donePayload, setDonePayload] = useState<ShareCardPayload | null>(null);

  const workStartRef = useRef(0);
  const lastRepRef = useRef(-1);
  const restEndRef = useRef(0);

  const say = useCallback(
    (text: string) => {
      speakCue(voiceOn, text);
    },
    [voiceOn]
  );

  // Prime audio and focus overlay on mount
  useEffect(() => {
    if (!active) return;
    primeAudioContext();
    const raf = requestAnimationFrame(() => containerRef.current?.focus());
    return () => cancelAnimationFrame(raf);
  }, [active]);

  const currentEx = session.exercises[exIdx];
  const currentMeta = currentEx ? EXERCISE_BY_ID[currentEx.id] : null;
  const suggestion = currentEx ? computeNextSuggestion(currentEx, log, unit) : null;

  // Sync 3D engine animation & muscle highlight for guided mode
  useEffect(() => {
    const engine = engineRef.current;
    if (!active || !engine) return;

    if (phase === 'done' && donePayload) {
      engine.play(null);
      engine.setHeatmap(donePayload.heatmap);
      engine.pause(false);
      engine.camera.spin = true;
      return;
    }

    if (!currentMeta) return;
    engine.select(currentMeta.primaryMuscle, currentMeta.secondaryMuscles);
    engine.play(currentMeta.moveKey);
    engine.pause(phase === 'log' || phase === 'rest');
  }, [active, phase, currentMeta, donePayload, engineRef]);

  // Frame listener during 'work' phase
  useEffect(() => {
    const engine = engineRef.current;
    if (!active || !engine) return;

    if (phase !== 'work' || !currentEx || !currentMeta) {
      engine.onFrame(null);
      return;
    }

    const isTimed = currentMeta.trackingType === 't';
    workStartRef.current = performance.now();
    lastRepRef.current = -1;

    engine.setTime(0);
    engine.pause(false);

    engine.onFrame(() => {
      if (isTimed) {
        const elapsed = (performance.now() - workStartRef.current) / 1000;
        const left = Math.max(0, Math.ceil(currentEx.lo - elapsed));
        setHoldRemaining(left);
        if (left <= 0) {
          playRestChime();
          say('Time');
          setLogWeight('');
          setLogReps(String(currentEx.lo));
          setPhase('log');
        }
        return;
      }

      const prog = engine.progress;
      const n = prog.n;
      if (n !== lastRepRef.current) {
        lastRepRef.current = n;
        setRepCount(n);
        if (n > 0) {
          setPopKey((k) => k + 1);
          if (n === currentEx.lo) {
            say(`${n}. Target reached.`);
          } else if (n % 5 === 0) {
            say(String(n));
          }
        }
      }
      setRepDir(prog.dir || '');
    });

    return () => {
      engine.onFrame(null);
    };
  }, [active, phase, currentEx, currentMeta, engineRef, say]);

  // Rest timer countdown
  useEffect(() => {
    if (!active || phase !== 'rest') return;

    const tick = () => {
      const left = Math.max(0, (restEndRef.current - performance.now()) / 1000);
      setRestLeft(left);
      if (left <= 0) {
        playRestChime();
        say('Next set');
        setPhase('ready');
      }
    };

    tick();
    const id = window.setInterval(tick, 150);
    return () => window.clearInterval(id);
  }, [active, phase, say]);

  const enterLogPhase = useCallback(() => {
    if (!currentEx || !currentMeta) return;
    const ph = getSetPlaceholder(currentEx, setIdx, log, unit);
    const defaultReps =
      currentMeta.trackingType === 't'
        ? String(
            Math.max(
              5,
              Math.round((performance.now() - workStartRef.current) / 1000)
            )
          )
        : String(Math.max(1, repCount || currentEx.lo));

    setLogWeight(currentEx.sets[setIdx]?.w || ph.w);
    setLogReps(defaultReps);
    setPhase('log');
  }, [currentEx, currentMeta, setIdx, log, unit, repCount]);

  const advanceAfterSave = useCallback(
    (skipRest = false) => {
      if (!currentEx) return;
      const isLastSet = setIdx + 1 >= currentEx.sets.length;
      const isLastEx = exIdx + 1 >= session.exercises.length;

      if (isLastSet && isLastEx) {
        const payload = onFinishSession();
        setDonePayload(payload);
        setPhase('done');
        playRestChime();
        say('Workout complete');
        return;
      }

      const nextExIdx = isLastSet ? exIdx + 1 : exIdx;
      const nextSetIdx = isLastSet ? 0 : setIdx + 1;
      setExIdx(nextExIdx);
      setSetIdx(nextSetIdx);

      if (skipRest) {
        setPhase('ready');
      } else {
        const secs = currentEx.rest || 60;
        setRestTotal(secs);
        setRestLeft(secs);
        restEndRef.current = performance.now() + secs * 1000;
        setPhase('rest');
      }
    },
    [currentEx, exIdx, setIdx, session.exercises.length, onFinishSession, say]
  );

  const handleSaveSet = useCallback(() => {
    if (!currentEx) return;
    onCommitSet(exIdx, setIdx, logWeight, logReps);
    advanceAfterSave(false);
  }, [currentEx, exIdx, setIdx, logWeight, logReps, onCommitSet, advanceAfterSave]);

  const handleStartSet = useCallback(() => {
    primeAudioContext();
    setRepCount(0);
    setRepDir('');
    if (currentEx && currentMeta?.trackingType === 't') {
      setHoldRemaining(currentEx.lo);
    }
    if (currentMeta) {
      say(`${currentMeta.name}. Set ${setIdx + 1}.`);
    }
    setPhase('work');
  }, [currentEx, currentMeta, setIdx, say]);

  // Keyboard shortcuts
  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (document.activeElement?.tagName === 'INPUT') {
        if (e.key === 'Enter' && phase === 'log') {
          e.preventDefault();
          handleSaveSet();
        }
        return;
      }
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (phase === 'ready') handleStartSet();
        else if (phase === 'work') enterLogPhase();
        else if (phase === 'log') handleSaveSet();
        else if (phase === 'rest') setPhase('ready');
        else if (phase === 'done') onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, phase, onClose, handleStartSet, enterLogPhase, handleSaveSet]);

  if (!active) return null;

  const isTimed = currentMeta?.trackingType === 't';
  const isBw = currentMeta?.equipment === 'b';
  const [cueFirst, cueRest] = currentMeta ? splitCue(currentMeta.cue) : ['', ''];
  const weightStep = currentMeta ? guidedWeightStepInUnit(currentMeta, unit) : 2.5;
  const repStep = isTimed ? 5 : 1;

  const restRatio = restTotal > 0 ? Math.max(0, Math.min(1, restLeft / restTotal)) : 0;
  const restFormatted = `${Math.floor(Math.ceil(restLeft) / 60)}:${String(
    Math.ceil(restLeft) % 60
  ).padStart(2, '0')}`;

  return (
    <div
      ref={containerRef}
      id="go"
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Workout"
    >
      {/* Top progress bar & controls */}
      <div id="got">
        <div className="gb" aria-hidden="true">
          {session.exercises.map((ex, i) => (
            <i key={`${ex.id}-${i}`} style={{ flex: ex.sets.length }}>
              {ex.sets.map((s, j) => {
                const cls =
                  s.ok || phase === 'done'
                    ? 'd'
                    : i === exIdx && j === setIdx
                      ? 'c'
                      : undefined;
                return <u key={j} className={cls} />;
              })}
            </i>
          ))}
        </div>
        <button
          type="button"
          className="gv"
          aria-pressed={voiceOn}
          onClick={() => {
            const next = !voiceOn;
            setVoiceOn(next);
            if (next) speakCue(true, 'Voice on');
          }}
        >
          Voice {voiceOn ? 'on' : 'off'}
        </button>
        <button type="button" className="gv" onClick={onClose}>
          End
        </button>
      </div>

      {/* Left info block */}
      <div id="gol" className={phase === 'log' || phase === 'rest' ? 'q' : undefined}>
        {phase === 'done' ? (
          <>
            <div className="ey">{session.name}</div>
            <h2>
              Workout <em>complete</em>
            </h2>
            <p className="gcu">
              Every set is saved in your training log. Next time you open this
              day, your suggested weights will update automatically.
            </p>
          </>
        ) : currentEx && currentMeta ? (
          <>
            <div className="ey">
              {MUSCLES[currentMeta.primaryMuscle].name} &middot; Set {setIdx + 1}{' '}
              of {currentEx.sets.length}
            </div>
            <h2>{currentMeta.name}</h2>
            <div className="gtg">
              Target <b>{currentEx.repLabel}</b>
              <s> &middot; </s>
              <br />
              {suggestion?.value}
            </div>
            <p className="gcu">
              <em>{cueFirst}</em> {cueRest}
            </p>
          </>
        ) : null}
      </div>

      {/* Right phase controls */}
      <div id="gor">
        {phase === 'ready' ? (
          <>
            <p className="gtip">
              Watch the pace on the figure, then press start when you are set.
            </p>
            <button
              type="button"
              className="bt gbig"
              onClick={handleStartSet}
            >
              Start set {setIdx + 1}
            </button>
            <div className="row">
              <button
                type="button"
                className="bt gh sm"
                onClick={enterLogPhase}
              >
                Log without timer
              </button>
              <button
                type="button"
                className="bt gh sm"
                onClick={() => advanceAfterSave(true)}
              >
                Skip set
              </button>
            </div>
          </>
        ) : null}

        {phase === 'work' && currentEx ? (
          <>
            <div key={popKey} className={`gn${popKey > 0 ? ' pop' : ''}`}>
              {isTimed ? `${holdRemaining}s` : repCount}
              <small>
                {isTimed
                  ? 'Hold steady'
                  : repDir === 'down'
                    ? 'Lower slowly'
                    : repDir === 'up'
                      ? 'Drive up'
                      : `Target ${currentEx.repLabel}`}
              </small>
            </div>
            <button
              type="button"
              className="bt am gbig"
              onClick={enterLogPhase}
            >
              Set done
            </button>
          </>
        ) : null}

        {phase === 'log' && currentEx ? (
          <>
            <div className="gq">How did that set go?</div>
            {!isBw ? (
              <div className="gst">
                <button
                  type="button"
                  aria-label="Decrease weight"
                  onClick={() =>
                    setLogWeight((prev) =>
                      String(
                        Math.max(
                          0,
                          Math.round((parseNumericInput(prev) - weightStep) * 2) / 2
                        )
                      )
                    )
                  }
                >
                  &minus;
                </button>
                <label>
                  <input
                    inputMode="decimal"
                    value={logWeight}
                    placeholder="0"
                    onChange={(e) => setLogWeight(e.target.value)}
                  />
                  <small>{unit}</small>
                </label>
                <button
                  type="button"
                  aria-label="Increase weight"
                  onClick={() =>
                    setLogWeight((prev) =>
                      String(
                        Math.round((parseNumericInput(prev) + weightStep) * 2) / 2
                      )
                    )
                  }
                >
                  +
                </button>
              </div>
            ) : null}

            <div className="gst">
              <button
                type="button"
                aria-label="Decrease reps"
                onClick={() =>
                  setLogReps((prev) =>
                    String(Math.max(1, parseNumericInput(prev) - repStep))
                  )
                }
              >
                &minus;
              </button>
              <label>
                <input
                  inputMode="numeric"
                  value={logReps}
                  onChange={(e) => setLogReps(e.target.value)}
                />
                <small>{isTimed ? 'seconds' : 'reps'}</small>
              </label>
              <button
                type="button"
                aria-label="Increase reps"
                onClick={() =>
                  setLogReps((prev) =>
                    String(parseNumericInput(prev) + repStep)
                  )
                }
              >
                +
              </button>
            </div>

            <button
              type="button"
              className="bt gbig"
              onClick={handleSaveSet}
            >
              Save &amp; rest
            </button>
          </>
        ) : null}

        {phase === 'rest' ? (
          <>
            <div className="grg">
              <svg viewBox="0 0 120 120" aria-hidden="true">
                <circle cx="60" cy="60" r="52" />
                <circle
                  id="grc"
                  cx="60"
                  cy="60"
                  r="52"
                  pathLength={1}
                  strokeDashoffset={1 - restRatio}
                />
              </svg>
              <div className="gn sm2">{restFormatted}</div>
            </div>
            <div className="row">
              <button
                type="button"
                className="bt gh"
                onClick={() => {
                  restEndRef.current += 30_000;
                  setRestTotal((t) => t + 30);
                  setRestLeft((l) => l + 30);
                }}
              >
                +30 s
              </button>
              <button
                type="button"
                className="bt"
                onClick={() => setPhase('ready')}
              >
                Next set
              </button>
            </div>
          </>
        ) : null}

        {phase === 'done' ? (
          <>
            {donePayload ? (
              <div className="gsm">
                <div>
                  <b>
                    {donePayload.record.exercises.reduce(
                      (sum, ex) => sum + ex.sets.length,
                      0
                    )}
                  </b>
                  sets done
                </div>
                <div>
                  <b>
                    {donePayload.record.volume
                      ? Math.round(
                          toDisplayWeight(donePayload.record.volume, unit)
                        ).toLocaleString('en-US')
                      : donePayload.record.exercises.length}
                  </b>
                  {donePayload.record.volume ? `${unit} lifted` : 'exercises'}
                </div>
              </div>
            ) : null}
            {donePayload ? (
              <button
                type="button"
                className="bt gbig"
                onClick={() => onOpenShareCard(donePayload)}
              >
                Share workout card
              </button>
            ) : null}
            <button
              type="button"
              className="bt gh gbig"
              onClick={onClose}
            >
              Back to plan
            </button>
          </>
        ) : null}
      </div>
    </div>
  );
}
