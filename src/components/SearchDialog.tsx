'use client';

import { useEffect, useRef, useState } from 'react';
import {
  BODY_ZONES, DEMO_VARIATIONS, EQUIPMENT_FILTERS, getPlanExercisesForClip, inferClipEquipment,
} from '@/data/exerciseCatalog';
import type { FormLabCatalogItem } from '@/data/programs';
import { Dropdown } from './Dropdown';
import { Icon } from './Icon';

interface SearchDialogProps {
  open: boolean;
  catalog: FormLabCatalogItem[];
  onClose: () => void;
  onSelectClip: (clipId: string) => void;
  onTrainClip: (clip: FormLabCatalogItem) => void;
}

export function SearchDialog({ open, catalog, onClose, onSelectClip, onTrainClip }: SearchDialogProps) {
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
  const results = catalog.flatMap((item) => {
    const primary = item.muscles[0]?.name;
    if (zone.id !== 'all' && !zone.muscles.includes(primary)) return [];
    if (muscle && primary !== muscle) return [];
    const equipment = inferClipEquipment(item);
    if (gear !== 'all' && gear !== equipment) return [];
    const planMatch = q && getPlanExercisesForClip(item.id).find((ex) => ex.name.toLowerCase().includes(q));
    if (q && !planMatch && !`${item.name} ${item.muscles.map((m) => m.name).join(' ')} ${equipment}`.toLowerCase().includes(q)) return [];
    const variation = planMatch && DEMO_VARIATIONS[planMatch.id];
    return [{ item, equipment, variation }];
  });

  return (
    <dialog ref={dialog} aria-label="Exercise library" onCancel={onClose}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="library">
        <div className="search-input-row">
          <Icon name="search" />
          <input type="search" aria-label="Search exercises" placeholder="Search exercises"
            value={query} onChange={(e) => setQuery(e.target.value)} />
          <button aria-label="Close search" onClick={onClose}><Icon name="close" /></button>
        </div>
        <div className="zones">
          {BODY_ZONES.map((z) => (
            <button key={z.id} className={`pill-sm${z === zone ? ' active' : ''}`}
              aria-pressed={z === zone} onClick={() => { setZone(z); setMuscle(''); }}>
              {z.label}
            </button>
          ))}
        </div>
        <div className="filters">
          <Dropdown label="Equipment" value={gear} onChange={setGear} options={EQUIPMENT_FILTERS} />
          {zone.muscles.length > 1 && (
            <Dropdown label="Muscle" value={muscle} onChange={setMuscle}
              options={[{ id: '', label: `All ${zone.label}` }, ...zone.muscles.map((m) => ({ id: m, label: m }))]} />
          )}
          <small>{results.length} moves</small>
        </div>
        <div className="search-results" key={`${query}:${zone.id}:${gear}:${muscle}`}>
          {results.map(({ item, equipment, variation }) => (
            <div key={item.id} className="search-row">
              <button className="search-row-main" onClick={() => { onSelectClip(item.id); onClose(); }}>
                {item.name}
                <small>{item.muscles[0]?.name} · {equipment}</small>
                {variation && <small className="demo-note">Related demo: {variation}</small>}
              </button>
              <button className="btn-ghost-sm" onClick={() => { onTrainClip(item); onClose(); }}>
                + Train
              </button>
            </div>
          ))}
          {!results.length && (
            <p>No moves found. <button className="link-btn" onClick={() => {
              setZone(BODY_ZONES[0]); setMuscle(''); setGear('all'); setQuery('');
            }}>Clear filters</button></p>
          )}
        </div>
      </div>
    </dialog>
  );
}
