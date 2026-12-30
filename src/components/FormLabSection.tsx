'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FORMLAB_DATA_CDN,
  QUICK_FORMLAB_EXERCISES,
  type FormLabCatalogItem,
} from '@/data/programs';
import type { FormLabPlayer, FormLabSex } from '@/lib/formLab/player';

interface Props {
  catalog: FormLabCatalogItem[];
  selectedId: string;
  onSelectId: (id: string) => void;
}

export function FormLabSection({ catalog, selectedId, onSelectId }: Props) {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const playerRef = useRef<FormLabPlayer | null>(null);
  const [inView, setInView] = useState(false);
  const [hasActivated, setHasActivated] = useState(false);
  const [playerReady, setPlayerReady] = useState(false);
  const [sex, setSex] = useState<FormLabSex>('female');
  const [mistakeSel, setMistakeSel] = useState<{
    exId: string;
    id: string | null;
  }>({ exId: '', id: null });
  const [muscleSel, setMuscleSel] = useState<{ exId: string; idx: number }>({
    exId: '',
    idx: 0,
  });
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState<number>(1);
  const [loading, setLoading] = useState(false);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const selected = useMemo<FormLabCatalogItem | null>(() => {
    if (!catalog.length) return null;
    return (
      catalog.find((c) => c.id === selectedId) ??
      catalog.find((c) => c.id === 'barbell-bench-press') ??
      catalog[0]
    );
  }, [catalog, selectedId]);

  const currentExId = selected?.id ?? '';
  const mistakeId = mistakeSel.exId === currentExId ? mistakeSel.id : null;
  const activeMuscleIdx = muscleSel.exId === currentExId ? muscleSel.idx : 0;
  const setMistakeId = (id: string | null) =>
    setMistakeSel({ exId: currentExId, id });
  const setActiveMuscleIdx = (idx: number) =>
    setMuscleSel({ exId: currentExId, idx });

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return catalog.slice(0, 12);
    return catalog
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.muscles.some((m) => m.name.toLowerCase().includes(q))
      )
      .slice(0, 16);
  }, [catalog, query]);

  const activeMistake = useMemo(
    () => selected?.mistakes.find((m) => m.id === mistakeId) ?? null,
    [selected, mistakeId]
  );

  // Lazily activate WebGL when Form Lab scrolls near viewport, and pause when out of view
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries[0]?.isIntersecting ?? false;
        setInView(visible);
        if (visible) setHasActivated(true);
      },
      { rootMargin: '220px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const currentExIdRef = useRef(currentExId);
  useEffect(() => {
    currentExIdRef.current = currentExId;
  }, [currentExId]);

  // Initialize FormLabPlayer once activated
  useEffect(() => {
    if (!hasActivated || !canvasRef.current || playerRef.current) return;
    let dead = false;

    import('@/lib/formLab/player').then(({ FormLabPlayer: Player }) => {
      if (dead || !canvasRef.current || playerRef.current) return;
      const p = new Player(canvasRef.current, {
        dataUrl: FORMLAB_DATA_CDN,
        accent: 0xff4b6e,
        background: null,
        onMusclePick: (idx) =>
          setMuscleSel({ exId: currentExIdRef.current, idx }),
      });
      playerRef.current = p;
      setPlayerReady(true);
    });

    return () => {
      dead = true;
      setPlayerReady(false);
      if (playerRef.current) {
        playerRef.current.dispose();
        playerRef.current = null;
      }
    };
  }, [hasActivated]);

  // Sync playback pause with viewport visibility and user pause toggle
  useEffect(() => {
    const p = playerRef.current;
    if (!p) return;
    if (paused || !inView) p.pause();
    else p.play();
  }, [paused, inView, playerReady]);

  // Sync playback speed
  useEffect(() => {
    const p = playerRef.current;
    if (p) p.speed = speed;
  }, [speed, playerReady]);

  // Single authoritative clip loader whenever player is ready or exercise/sex changes
  useEffect(() => {
    const p = playerRef.current;
    if (!playerReady || !p) return;
    let cancelled = false;
    const clipId = selected?.id ?? 'barbell-bench-press';
    const shares = selected?.muscles.map((m) => m.share) ?? [];
    setLoading(true);
    setLoadErr(null);
    p.load(clipId, sex, shares)
      .then((ok) => {
        if (!cancelled && ok) {
          setLoading(false);
          p.speed = speed;
          if (paused || !inView) p.pause();
          else p.play();
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setLoading(false);
        setLoadErr('3D clip unavailable — try switching model or exercise.');
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playerReady, selected?.id, sex]);

  // Smoothly blend Good Form vs. Mistake in place without re-fetching
  useEffect(() => {
    const p = playerRef.current;
    if (!p) return;
    p.compareMistake(activeMistake, Boolean(activeMistake));
  }, [activeMistake]);

  // Highlight selected muscle on 3D mesh
  useEffect(() => {
    const p = playerRef.current;
    if (!p || activeMistake) return;
    p.selectMuscle(activeMuscleIdx);
  }, [activeMuscleIdx, activeMistake]);

  return (
    <section id="lab" className="sec lab-sec" ref={sectionRef}>
      <div className="w">
        <div className="lab-head">
          <div>
            <p className="ey">3D Form Lab · {catalog.length || 684} Motion Clips</p>
            <h2 className="h2">
              Compare good form vs. common mistakes in live 3D.
            </h2>
            <p className="sub">
              Inspect any of 684 motion-captured exercises with muscle load
              telemetry. Toggle a mistake to see exactly where mechanics break
              down—and where the joint stress shifts.
            </p>
          </div>
          <div className="lab-search-wrap">
            <label htmlFor="lab-search-input" className="sr">
              Search 684 3D exercises
            </label>
            <input
              id="lab-search-input"
              className="lab-search"
              type="search"
              placeholder="Search 684 exercises (e.g. bench, hip thrust, pull-up)..."
              value={query}
              onFocus={() => setDropdownOpen(true)}
              onBlur={() => setTimeout(() => setDropdownOpen(false), 160)}
              onChange={(e) => {
                setQuery(e.target.value);
                setDropdownOpen(true);
              }}
            />
            {dropdownOpen && searchResults.length > 0 && (
              <div className="lab-dd" role="listbox">
                {searchResults.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`lab-dd-item${selected?.id === item.id ? ' on' : ''}`}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      onSelectId(item.id);
                      setQuery('');
                      setDropdownOpen(false);
                    }}
                  >
                    <span className="lab-dd-name">{item.name}</span>
                    <span className="lab-dd-meta">
                      {item.muscles[0]?.name ?? 'Full Body'} ·{' '}
                      {item.mistakes.length} mistake
                      {item.mistakes.length === 1 ? '' : 's'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="lab-chips" role="tablist" aria-label="Popular Form Lab exercises">
          {QUICK_FORMLAB_EXERCISES.map((q) => (
            <button
              key={q.id}
              type="button"
              role="tab"
              aria-selected={selected?.id === q.id}
              className={`lab-chip${selected?.id === q.id ? ' on' : ''}`}
              onClick={() => onSelectId(q.id)}
            >
              {q.label}
            </button>
          ))}
        </div>

        <div className="lab-grid">
          <div className="lab-stage-card">
            <div className="lab-stage-bar">
              <span className={`lab-mode-pill${activeMistake ? ' err' : ' ok'}`}>
                {activeMistake
                  ? `Mistake · ${activeMistake.label}`
                  : 'Good Form · Ideal Mechanics'}
              </span>
              <div className="lab-ctrl-group">
                <div className="lab-seg" role="group" aria-label="3D model sex">
                  <button
                    type="button"
                    className={sex === 'female' ? 'on' : ''}
                    onClick={() => setSex('female')}
                  >
                    Female
                  </button>
                  <button
                    type="button"
                    className={sex === 'male' ? 'on' : ''}
                    onClick={() => setSex('male')}
                  >
                    Male
                  </button>
                </div>
                <button
                  type="button"
                  className="lab-btn"
                  onClick={() => setSpeed((s) => (s === 1 ? 0.5 : 1))}
                  title="Toggle half-speed playback"
                >
                  {speed === 1 ? '1×' : '0.5×'}
                </button>
                <button
                  type="button"
                  className="lab-btn"
                  onClick={() => setPaused((p) => !p)}
                >
                  {paused ? 'Play' : 'Pause'}
                </button>
              </div>
            </div>

            <div className="lab-canvas">
              <canvas
                ref={canvasRef}
                aria-label="Interactive 3D Form Lab exercise player"
              />
              {!hasActivated && (
                <div className="lab-placeholder">
                  <span>Scroll to load live 3D Form Lab</span>
                </div>
              )}
              {loading && (
                <div className="lab-loading">
                  <span className="lab-spin" aria-hidden="true" />
                  <span>Loading 3D motion clip…</span>
                </div>
              )}
              {loadErr && !loading && (
                <div className="lab-loading err">
                  <span>{loadErr}</span>
                </div>
              )}
              <div className="lab-hint">Drag to orbit · Scroll to zoom</div>
            </div>
          </div>

          <aside className="lab-panel">
            <div className="lab-panel-hd">
              <p className="lab-kicker">Selected Movement</p>
              <h3>{selected?.name ?? 'Barbell Bench Press'}</h3>
              <p className="lab-meta">
                {selected
                  ? `${selected.frames} frames @ ${selected.fps} fps · ${selected.mistakes.length} form mistake${selected.mistakes.length === 1 ? '' : 's'} modeled`
                  : 'Loading 684-exercise catalog…'}
              </p>
            </div>

            <div className="lab-block">
              <div className="lab-block-title">
                <span>Form Comparator</span>
                <span className="lab-block-sub">Tap to inspect in 3D</span>
              </div>
              <div className="lab-mistakes">
                <button
                  type="button"
                  className={`lab-m-btn good${!mistakeId ? ' on' : ''}`}
                  onClick={() => setMistakeId(null)}
                >
                  <span className="lab-m-dot" />
                  <span>
                    <strong>Good Form</strong>
                    <small>Optimal alignment &amp; muscle tension</small>
                  </span>
                </button>
                {(selected?.mistakes ?? []).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`lab-m-btn bad${mistakeId === m.id ? ' on' : ''}`}
                    onClick={() => setMistakeId(m.id)}
                  >
                    <span className="lab-m-dot" />
                    <span>
                      <strong>{m.label}</strong>
                      <small>Spotlight region: {m.region}</small>
                    </span>
                  </button>
                ))}
                {selected && selected.mistakes.length === 0 && (
                  <p className="lab-empty">
                    No separate mistake animation recorded for this variation —
                    study the clean mechanics at 0.5× speed.
                  </p>
                )}
              </div>
            </div>

            <div className="lab-block">
              <div className="lab-block-title">
                <span>Muscle Activation Share</span>
                <span className="lab-block-sub">EMG-weighted load</span>
              </div>
              <div className="lab-bars">
                {(selected?.muscles ?? []).slice(0, 5).map((m, idx) => {
                  const pct = Math.max(4, Math.round(m.share * 100));
                  const isActive = !activeMistake && activeMuscleIdx === idx;
                  return (
                    <button
                      key={m.name}
                      type="button"
                      className={`lab-bar-row${isActive ? ' on' : ''}`}
                      onClick={() => {
                        setMistakeId(null);
                        setActiveMuscleIdx(idx);
                      }}
                      style={{ textAlign: 'left', width: '100%' }}
                    >
                      <div className="lab-bar-top">
                        <span>{m.name}</span>
                        <strong>{pct}%</strong>
                      </div>
                      <div className="lab-bar-track">
                        <div
                          className={`lab-bar-fill${isActive || idx === 0 ? ' pri' : ''}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
