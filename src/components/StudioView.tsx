'use client';

import React, { useMemo, useState } from 'react';
import {
  BODY_ZONES,
  EQUIPMENT_FILTERS,
  getCoachingForClip,
  getEquipmentAlternatives,
  inferClipEquipment,
  type BodyZoneId,
  type EquipmentFilterId,
} from '@/data/exerciseCatalog';
import type { FormLabCatalogItem, UnifiedModelId } from '@/data/programs';
import { UnifiedStage } from './UnifiedStage';

const EQUIPMENT_LABEL: Record<string, string> = {
  bodyweight: 'BW',
  dumbbell: 'DB',
  barbell: 'BB',
  cable: 'Cable',
  machine: 'Machine',
  kettlebell: 'KB',
  band: 'Band',
};

export interface StudioViewProps {
  catalog: FormLabCatalogItem[];
  activeClipId: string;
  onSelectClip: (clipId: string) => void;
  model: UnifiedModelId;
  onModelChange: (model: UnifiedModelId) => void;
  onTrainExercise: (clip: FormLabCatalogItem) => void;
}

export function StudioView({
  catalog,
  activeClipId,
  onSelectClip,
  model,
  onModelChange,
  onTrainExercise,
}: StudioViewProps) {
  const [zone, setZone] = useState<BodyZoneId>('all');
  const [subMuscle, setSubMuscle] = useState<string>('all');
  const [equipment, setEquipment] = useState<EquipmentFilterId>('all');
  const [query, setQuery] = useState('');
  const [selectedMuscleIdx, setSelectedMuscleIdx] = useState(0);
  const [activeMistakeId, setActiveMistakeId] = useState<string | null>(null);
  const [mobilePanel, setMobilePanel] = useState<'stage' | 'browse' | 'form'>(
    'stage'
  );

  const activeClip = useMemo(() => {
    return (
      catalog.find((c) => c.id === activeClipId) ??
      catalog.find((c) => c.id === 'barbell-bench-press') ??
      catalog[0] ??
      null
    );
  }, [catalog, activeClipId]);

  const activeZoneObj = useMemo(
    () => BODY_ZONES.find((z) => z.id === zone) ?? BODY_ZONES[0],
    [zone]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog.filter((item) => {
      if (zone !== 'all') {
        const primary = item.muscles[0]?.name ?? '';
        if (subMuscle !== 'all') {
          if (primary !== subMuscle) return false;
        } else if (!activeZoneObj.muscles.includes(primary)) {
          return false;
        }
      }
      if (equipment !== 'all' && inferClipEquipment(item) !== equipment) {
        return false;
      }
      if (q) {
        const hay = `${item.name} ${item.muscles.map((m) => m.name).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [catalog, zone, subMuscle, activeZoneObj, equipment, query]);

  const coaching = useMemo(
    () => (activeClip ? getCoachingForClip(activeClip.id) : null),
    [activeClip]
  );

  const alternatives = useMemo(
    () => (activeClip ? getEquipmentAlternatives(activeClip, catalog, 4) : []),
    [activeClip, catalog]
  );

  const handleChooseClip = (clipId: string) => {
    onSelectClip(clipId);
    setSelectedMuscleIdx(0);
    setActiveMistakeId(null);
    setMobilePanel('stage');
  };

  const handleZoneChange = (next: BodyZoneId) => {
    setZone(next);
    setSubMuscle('all');
  };

  return (
    <section
      className="studio-workspace"
      aria-label="3D Exercise Studio"
      data-mobile-panel={mobilePanel}
    >
      {/* Mobile sub-switcher so mobile users seamlessly flip Browse / 3D Stage / Form */}
      <div className="mobile-subbar" role="tablist" aria-label="Studio panel">
        <button
          type="button"
          role="tab"
          aria-selected={mobilePanel === 'stage'}
          className={mobilePanel === 'stage' ? 'active' : ''}
          onClick={() => setMobilePanel('stage')}
        >
          3D Stage
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobilePanel === 'browse'}
          className={mobilePanel === 'browse' ? 'active' : ''}
          onClick={() => setMobilePanel('browse')}
        >
          Browse ({filtered.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobilePanel === 'form'}
          className={mobilePanel === 'form' ? 'active' : ''}
          onClick={() => setMobilePanel('form')}
        >
          Form &amp; Swaps
        </button>
      </div>

      {/* LEFT RAIL: Natural Multi-Axis Exercise Browser */}
      <aside className="studio-browser" aria-label="Exercise browser">
        <div className="browser-head">
          <div className="browser-search-wrap">
            <input
              type="search"
              className="browser-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${catalog.length || 684} exercises…`}
              aria-label="Filter exercises"
            />
            {query && (
              <button
                type="button"
                className="browser-clear"
                onClick={() => setQuery('')}
                aria-label="Clear search"
              >
                ×
              </button>
            )}
          </div>

          <div className="zone-pills" role="group" aria-label="Body region">
            {BODY_ZONES.map((z) => (
              <button
                key={z.id}
                type="button"
                className={`pill-sm${zone === z.id ? ' active' : ''}`}
                onClick={() => handleZoneChange(z.id)}
              >
                {z.label}
              </button>
            ))}
          </div>

          {activeZoneObj.muscles.length > 1 && (
            <div className="submuscle-pills" role="group" aria-label="Specific muscle">
              <button
                type="button"
                className={`pill-xs${subMuscle === 'all' ? ' active' : ''}`}
                onClick={() => setSubMuscle('all')}
              >
                All {activeZoneObj.label}
              </button>
              {activeZoneObj.muscles.map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`pill-xs${subMuscle === m ? ' active' : ''}`}
                  onClick={() => setSubMuscle(m)}
                >
                  {m}
                </button>
              ))}
            </div>
          )}

          <div className="gear-row">
            <select
              className="gear-select"
              value={equipment}
              onChange={(e) => setEquipment(e.target.value as EquipmentFilterId)}
              aria-label="Filter by equipment"
            >
              {EQUIPMENT_FILTERS.map((eq) => (
                <option key={eq.id} value={eq.id}>
                  {eq.label}
                </option>
              ))}
            </select>
            <span className="browser-count">{filtered.length} moves</span>
          </div>
        </div>

        <div className="browser-list" role="listbox" aria-label="Matching exercises">
          {filtered.slice(0, 140).map((item) => {
            const isSelected = activeClip?.id === item.id;
            const eq = inferClipEquipment(item);
            const top = item.muscles[0];
            return (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`ex-row${isSelected ? ' active' : ''}`}
                onClick={() => handleChooseClip(item.id)}
              >
                <span className="ex-row-name">{item.name}</span>
                <span className="ex-row-meta">
                  {top && (
                    <span className="ex-row-muscle">
                      {top.name} {Math.round(top.share * 100)}%
                    </span>
                  )}
                  <span className="ex-row-gear">{EQUIPMENT_LABEL[eq] ?? eq}</span>
                </span>
              </button>
            );
          })}
          {filtered.length > 140 && (
            <div className="browser-more">
              Showing first 140 of {filtered.length} — refine search or gear filter.
            </div>
          )}
          {filtered.length === 0 && (
            <div className="browser-empty">
              No exercises match those filters.
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  setZone('all');
                  setSubMuscle('all');
                  setEquipment('all');
                  setQuery('');
                }}
              >
                Reset filters
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* CENTER: Unified 4-Model 3D Stage */}
      <div className="studio-stage-col">
        <UnifiedStage
          clip={activeClip}
          model={model}
          onModelChange={onModelChange}
          selectedMuscleIdx={selectedMuscleIdx}
          onSelectMuscleIdx={setSelectedMuscleIdx}
          activeMistakeId={activeMistakeId}
          onSelectMistakeId={setActiveMistakeId}
        />
      </div>

      {/* RIGHT INSPECTOR: Muscle Activation, Form Cues & Swaps */}
      <aside className="studio-inspector" aria-label="Form inspector">
        {activeClip ? (
          <>
            <div className="insp-section">
              <div className="insp-head">
                <span className="insp-label">Muscle Activation</span>
                <span className="insp-hint">Tap to isolate</span>
              </div>
              <div className="emg-list">
                {activeClip.muscles.map((m, idx) => {
                  const pct = Math.round(m.share * 100);
                  const active = idx === selectedMuscleIdx && !activeMistakeId;
                  return (
                    <button
                      key={m.name}
                      type="button"
                      className={`emg-row${active ? ' active' : ''}`}
                      onClick={() => {
                        setActiveMistakeId(null);
                        setSelectedMuscleIdx(idx);
                      }}
                    >
                      <div className="emg-row-top">
                        <span>{m.name}</span>
                        <strong>{pct}%</strong>
                      </div>
                      <div className="emg-bar">
                        <span style={{ width: `${Math.max(6, pct)}%` }} />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {coaching && (
              <div className="insp-section">
                <span className="insp-label">Key Coaching</span>
                <p className="cue-line">
                  <strong>Cue:</strong> {coaching.cue}
                </p>
                <p className="cue-line is-warn">
                  <strong>Watch:</strong> {coaching.watchFor}
                </p>
              </div>
            )}

            {activeClip.mistakes.length > 0 && (
              <div className="insp-section">
                <div className="insp-head">
                  <span className="insp-label">3D Form Checks</span>
                  <span className="insp-hint">Tap to preview</span>
                </div>
                <div className="check-list">
                  <button
                    type="button"
                    className={`check-row is-good${!activeMistakeId ? ' active' : ''}`}
                    onClick={() => {
                      setActiveMistakeId(null);
                      setMobilePanel('stage');
                    }}
                  >
                    <span>✓ Ideal Form</span>
                    <em>Baseline</em>
                  </button>
                  {activeClip.mistakes.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      className={`check-row${activeMistakeId === m.id ? ' active' : ''}`}
                      onClick={() => {
                        setActiveMistakeId(m.id);
                        setMobilePanel('stage');
                      }}
                    >
                      <span>⚠ {m.label}</span>
                      <em>{m.region}</em>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {alternatives.length > 0 && (
              <div className="insp-section">
                <span className="insp-label">Same Muscle · Other Gear</span>
                <div className="swap-list">
                  {alternatives.map((alt) => (
                    <button
                      key={alt.id}
                      type="button"
                      className="swap-row"
                      onClick={() => handleChooseClip(alt.id)}
                    >
                      <span>{alt.name}</span>
                      <em>{EQUIPMENT_LABEL[inferClipEquipment(alt)]}</em>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="insp-footer">
              <button
                type="button"
                className="btn-primary-full"
                onClick={() => onTrainExercise(activeClip)}
              >
                Train This in Today&apos;s Session →
              </button>
            </div>
          </>
        ) : (
          <div className="browser-empty">Loading exercise catalog…</div>
        )}
      </aside>
    </section>
  );
}
