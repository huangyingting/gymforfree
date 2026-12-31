'use client';

import { useRef, useState } from 'react';
import {
  EQUIPMENT_FILTERS,
  getCoachingForClip,
  getEquipmentAlternatives,
  inferClipEquipment,
} from '@/data/exerciseCatalog';
import type { FormLabCatalogItem, UnifiedModelId } from '@/data/programs';
import { Icon } from './Icon';
import { UnifiedStage } from './UnifiedStage';

interface StudioViewProps {
  catalog: FormLabCatalogItem[];
  activeClipId: string;
  onSelectClip: (clipId: string) => void;
  model: UnifiedModelId;
  onModelChange: (model: UnifiedModelId) => void;
  onTrainExercise: (clip: FormLabCatalogItem) => void;
  onBrowse: () => void;
}

function equipment(clip: FormLabCatalogItem) {
  const id = inferClipEquipment(clip);
  return EQUIPMENT_FILTERS.find((item) => item.id === id)?.label;
}

export function StudioView({
  catalog, activeClipId, onSelectClip, model, onModelChange, onTrainExercise, onBrowse,
}: StudioViewProps) {
  const top = useRef<HTMLElement>(null);
  const [focus, setFocus] = useState({ id: '', muscle: 0, mistake: null as string | null });
  const clip = catalog.find((item) => item.id === activeClipId) ?? catalog[0];
  if (!clip) return <div className="loading" role="status">Getting your exercises ready…</div>;

  const { muscle, mistake } = focus.id === clip.id ? focus : { muscle: 0, mistake: null };
  const selectMuscle = (index: number) => {
    setFocus({ id: clip.id, muscle: index, mistake: null });
  };
  const coaching = getCoachingForClip(clip.id);
  const alternatives = getEquipmentAlternatives(clip, catalog, 4);
  const words = clip.name.split(' ');
  const split = Math.floor(words.length / 2);
  const titleSize = clip.name.length > 36 ? 'long' : clip.name.length > 22 ? 'medium' : '';

  return (
    <section className="explore" ref={top} aria-label="Explore exercises">
      <div className="feature">
        <div className="move-heading">
          <div className="eyebrow">
            <Icon name="workout" /> {clip.muscles[0]?.name} <i /> {equipment(clip)}
          </div>
          <h1 className={titleSize}>
            {words.slice(0, split).join(' ')} <em>{words.slice(split).join(' ')}</em>
          </h1>
        </div>
        <UnifiedStage
          clip={clip}
          model={model}
          onModelChange={onModelChange}
          selectedMuscleIdx={muscle}
          onSelectMuscleIdx={selectMuscle}
          activeMistakeId={mistake}
          onSelectMistakeId={(id) => setFocus({ id: clip.id, muscle, mistake: id })}
        />
        <div className="move-intro">
          <p>{coaching?.cue ?? `Watch the movement from any angle. Switch from good form to a common mistake to see what changes.`}</p>
          <div className="move-actions">
            <button className="primary" onClick={() => onTrainExercise(clip)}>
              Start exercise <Icon name="arrow" />
            </button>
            <button className="browse" onClick={onBrowse}>
              <Icon name="grid" size={17} /> Browse all
            </button>
          </div>
        </div>
      </div>

      <section className="muscles">
        <h2>Muscles worked</h2>
        <div className="muscle-list">
          {clip.muscles.map((m, index) => (
            <button key={m.name} aria-pressed={!mistake && muscle === index}
              onClick={() => {
                selectMuscle(index);
                top.current?.querySelector('.stage-shell')?.scrollIntoView({ block: 'nearest' });
              }}>
              <svg width="34" height="34" viewBox="0 0 36 36" aria-hidden="true">
                <circle cx="18" cy="18" r="15" />
                <circle cx="18" cy="18" r="15" pathLength="100" strokeDasharray={`${m.share * 100} 100`} />
              </svg>
              <span>{m.name}<small>{Math.round(m.share * 100)}%</small></span>
            </button>
          ))}
        </div>
      </section>
      {coaching && <p className="tip"><strong>Watch out for:</strong> {coaching.watchFor}</p>}
      {alternatives.length > 0 && (
        <section className="variations">
          <h2>Try a different variation</h2>
          <div>
            {alternatives.map((alt) => (
              <button key={alt.id} onClick={() => {
                onSelectClip(alt.id);
                top.current?.scrollIntoView();
              }}>
                <span><small>{equipment(alt)}</small>{alt.name}</span>
                <Icon name="arrow" />
              </button>
            ))}
          </div>
        </section>
      )}
    </section>
  );
}
