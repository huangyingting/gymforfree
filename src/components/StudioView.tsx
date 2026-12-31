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
import { useLanguage } from './Language';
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
  return EQUIPMENT_FILTERS.find((item) => item.id === id)?.label ?? '';
}

export function StudioView({
  catalog, activeClipId, onSelectClip, model, onModelChange, onTrainExercise, onBrowse,
}: StudioViewProps) {
  const { zh, t } = useLanguage();
  const top = useRef<HTMLElement>(null);
  const [focus, setFocus] = useState({ id: '', muscle: 0, mistake: null as string | null });
  const clip = catalog.find((item) => item.id === activeClipId) ?? catalog[0];
  if (!clip) return <div className="loading" role="status">{zh ? '正在准备动作…' : 'Getting your exercises ready…'}</div>;

  const { muscle, mistake } = focus.id === clip.id ? focus : { muscle: 0, mistake: null };
  const selectMuscle = (index: number) => {
    setFocus({ id: clip.id, muscle: index, mistake: null });
  };
  const coaching = getCoachingForClip(clip.id);
  const alternatives = getEquipmentAlternatives(clip, catalog, 4);
  const title = t(clip.name);
  const words = title.split(' ');
  const split = Math.floor(words.length / 2);
  const prefix = zh ? title.match(/^(?:史密斯机|弹力带|杠铃片|徒手|杠铃|哑铃|壶铃|绳索|器械|悬吊|站姿|坐姿|俯卧|仰卧|跪姿|上斜|下斜|单腿|单臂)(?=..)/)?.[0] ?? '' : '';
  const length = zh ? title.length * 3 : title.length;
  const titleSize = length > 36 ? 'long' : length > 22 ? 'medium' : '';

  return (
    <section className="explore" ref={top} aria-label={zh ? '探索动作' : 'Explore exercises'}>
      <div className="feature">
        <div className="move-heading">
          <div className="eyebrow">
            <Icon name="workout" /> {t(clip.muscles[0]?.name ?? '')} <i /> {t(equipment(clip))}
          </div>
          <h1 className={titleSize}>
            {zh ? prefix : `${words.slice(0, split).join(' ')} `}
            <em>{zh ? title.slice(prefix.length) : words.slice(split).join(' ')}</em>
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
          <p>{coaching ? t(coaching.cue) : zh
            ? '拖动模型，从不同角度观察动作。切换标准动作和常见错误，看看区别在哪里。'
            : 'Watch the movement from any angle. Switch from good form to a common mistake to see what changes.'}</p>
          <div className="move-actions">
            <button className="primary" onClick={() => onTrainExercise(clip)}>
              {zh ? '开始训练' : 'Start exercise'} <Icon name="arrow" />
            </button>
            <button className="browse" onClick={onBrowse}>
              <Icon name="grid" size={17} /> {zh ? '全部动作' : 'Browse all'}
            </button>
          </div>
        </div>
      </div>

      <section className="muscles">
        <h2>{zh ? '发力肌群' : 'Muscles worked'}</h2>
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
              <span>{t(m.name)}<small>{Math.round(m.share * 100)}%</small></span>
            </button>
          ))}
        </div>
      </section>
      {coaching && <p className="tip"><strong>{zh ? '注意：' : 'Watch out for: '}</strong>{t(coaching.watchFor)}</p>}
      {alternatives.length > 0 && (
        <section className="variations">
          <h2>{zh ? '试试其他变式' : 'Try a different variation'}</h2>
          <div>
            {alternatives.map((alt) => (
              <button key={alt.id} onClick={() => {
                onSelectClip(alt.id);
                top.current?.scrollIntoView();
              }}>
                <span><small>{t(equipment(alt))}</small>{t(alt.name)}</span>
                <Icon name="arrow" />
              </button>
            ))}
          </div>
        </section>
      )}
    </section>
  );
}
