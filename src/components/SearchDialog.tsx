'use client';

import { useEffect, useRef, useState } from 'react';
import {
  BODY_ZONES, DEMO_VARIATIONS, EQUIPMENT_FILTERS, getPlanExercisesForClip, inferClipEquipment,
} from '@/data/exerciseCatalog';
import type { FormLabCatalogItem } from '@/data/programs';
import { Dropdown } from './Dropdown';
import { Icon } from './Icon';
import { useLanguage } from './Language';

interface SearchDialogProps {
  open: boolean;
  catalog: FormLabCatalogItem[];
  onClose: () => void;
  onSelectClip: (clipId: string) => void;
  onTrainClip: (clip: FormLabCatalogItem) => void;
}

export function SearchDialog({ open, catalog, onClose, onSelectClip, onTrainClip }: SearchDialogProps) {
  const { zh, t } = useLanguage();
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState('');
  const [zone, setZone] = useState(BODY_ZONES[0]);
  const [muscle, setMuscle] = useState('');
  const [gear, setGear] = useState('all');
  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);

  if (!open) return null;
  const q = query.trim().toLowerCase();
  const searchLabel = zh ? '搜索动作' : 'Search exercises';
  const matches = (text: string) => text.toLowerCase().includes(q) || (zh && t(text).includes(q));
  const results = catalog.flatMap((item) => {
    const primary = item.muscles[0]?.name;
    if (zone.id !== 'all' && !zone.muscles.includes(primary)) return [];
    if (muscle && primary !== muscle) return [];
    const equipment = inferClipEquipment(item);
    if (gear !== 'all' && gear !== equipment) return [];
    const gearName = EQUIPMENT_FILTERS.find((g) => g.id === equipment)?.label ?? equipment;
    const planMatch = q && getPlanExercisesForClip(item.id).find((ex) => matches(ex.name));
    const text = `${item.name} ${item.muscles.map((m) => m.name).join(' ')} ${equipment}`;
    if (q && !planMatch && !text.toLowerCase().includes(q) && !matches(item.name)
      && !matches(gearName) && !item.muscles.some((m) => matches(m.name))) return [];
    const variation = planMatch && DEMO_VARIATIONS[planMatch.id];
    return [{ item, equipment: zh ? t(gearName) : equipment, variation }];
  });

  return (
    <dialog ref={dialog} aria-label={zh ? '动作库' : 'Exercise library'} onCancel={onClose}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="library">
        <div className="search-input-row">
          <Icon name="search" />
          <input type="search" aria-label={searchLabel} placeholder={searchLabel}
            value={query} onChange={(e) => setQuery(e.target.value)} />
          <button aria-label={zh ? '关闭搜索' : 'Close search'} onClick={onClose}><Icon name="close" /></button>
        </div>
        <div className="zones">
          {BODY_ZONES.map((z) => (
            <button key={z.id} className={`pill-sm${z === zone ? ' active' : ''}`}
              aria-pressed={z === zone} onClick={() => { setZone(z); setMuscle(''); }}>
              {t(z.label)}
            </button>
          ))}
        </div>
        <div className="filters">
          <Dropdown label="Equipment" value={gear} onChange={setGear} options={EQUIPMENT_FILTERS} />
          {zone.muscles.length > 1 && (
            <Dropdown label="Muscle" value={muscle} onChange={setMuscle}
              options={[{ id: '', label: zh ? `全部${t(zone.label)}` : `All ${zone.label}` }, ...zone.muscles.map((m) => ({ id: m, label: m }))]} />
          )}
          <small>{results.length} {zh ? '个动作' : 'moves'}</small>
        </div>
        <div className="search-results" key={`${query}:${zone.id}:${gear}:${muscle}`}>
          {results.map(({ item, equipment, variation }) => (
            <div key={item.id} className="search-row">
              <button className="search-row-main" onClick={() => { onSelectClip(item.id); onClose(); }}>
                {t(item.name)}
                <small>{t(item.muscles[0]?.name ?? '')} · {equipment}</small>
                {variation && <small className="demo-note">{zh ? '相关示范：' : 'Related demo: '}{t(variation)}</small>}
              </button>
              <button className="btn-ghost-sm" onClick={() => { onTrainClip(item); onClose(); }}>
                {zh ? '+ 训练' : '+ Train'}
              </button>
            </div>
          ))}
          {!results.length && (
            <p>{zh ? '没有匹配的动作。' : 'No moves found. '}<button className="link-btn" onClick={() => {
              setZone(BODY_ZONES[0]); setMuscle(''); setGear('all'); setQuery('');
            }}>{zh ? '清除筛选' : 'Clear filters'}</button></p>
          )}
        </div>
      </div>
    </dialog>
  );
}
