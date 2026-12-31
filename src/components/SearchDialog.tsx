'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { EXERCISES } from '@/data/exercises';
import { EQUIPMENT_LABELS, MUSCLE_IDS, MUSCLES } from '@/data/muscles';
import { TRAINING_SPLITS, type FormLabCatalogItem } from '@/data/programs';
import { READING_RESOURCES } from '@/data/resources';
import type { MuscleId } from '@/types/gym';

export type SearchAction =
  | { kind: 'muscle'; id: MuscleId }
  | { kind: 'exercise'; id: string }
  | { kind: 'formlab'; id: string }
  | { kind: 'split'; id: string }
  | { kind: 'resource'; index: number };

interface SearchEntry {
  title: string;
  subtitle: string;
  searchText: string;
  action: SearchAction;
}

interface SearchDialogProps {
  open: boolean;
  formLabCatalog: FormLabCatalogItem[];
  onClose: () => void;
  onSelect: (action: SearchAction) => void;
}

const STATIC_ENTRIES: SearchEntry[] = [
  ...MUSCLE_IDS.map((id) => ({
    title: MUSCLES[id].name,
    subtitle: 'Muscle · 3D Studio',
    searchText: `${MUSCLES[id].name} ${MUSCLES[id].description}`.toLowerCase(),
    action: { kind: 'muscle', id } as SearchAction,
  })),
  ...EXERCISES.map((ex) => ({
    title: ex.name,
    subtitle: `${MUSCLES[ex.primaryMuscle].name} · ${EQUIPMENT_LABELS[ex.equipment]}`,
    searchText: `${ex.name} ${MUSCLES[ex.primaryMuscle].name} ${EQUIPMENT_LABELS[ex.equipment]} ${ex.cue}`.toLowerCase(),
    action: { kind: 'exercise', id: ex.id } as SearchAction,
  })),
  ...TRAINING_SPLITS.map((sp) => ({
    title: sp.title,
    subtitle: `Curated Split · ${sp.days} · ${sp.place}`,
    searchText: `${sp.title} ${sp.days} ${sp.place} ${sp.goal} ${sp.desc}`.toLowerCase(),
    action: { kind: 'split', id: sp.id } as SearchAction,
  })),
  ...READING_RESOURCES.map((res, index) => ({
    title: res.title,
    subtitle: `${res.publisher} · ${res.category}`,
    searchText: `${res.title} ${res.publisher} ${res.category} ${res.description}`.toLowerCase(),
    action: { kind: 'resource', index } as SearchAction,
  })),
];

export function SearchDialog({
  open,
  formLabCatalog,
  onClose,
  onSelect,
}: SearchDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const allEntries = useMemo<SearchEntry[]>(() => {
    const labEntries: SearchEntry[] = formLabCatalog.map((item) => ({
      title: item.name,
      subtitle: `3D MoCap · ${item.muscles[0]?.name ?? 'Movement'} · ${item.mistakes.length} mistake${item.mistakes.length === 1 ? '' : 's'}`,
      searchText: `${item.name} ${item.muscles.map((m) => m.name).join(' ')} form lab mocap mistake`.toLowerCase(),
      action: { kind: 'formlab', id: item.id },
    }));
    return [...STATIC_ENTRIES, ...labEntries];
  }, [formLabCatalog]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (q ? allEntries.filter((e) => e.searchText.includes(q)) : allEntries).slice(
      0,
      16
    );
  }, [query, allEntries]);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open) {
      if (!dlg.open) dlg.showModal();
      const raf = requestAnimationFrame(() => {
        setQuery('');
        setActiveIndex(0);
        inputRef.current?.focus();
      });
      return () => cancelAnimationFrame(raf);
    } else if (dlg.open) {
      dlg.close();
    }
  }, [open]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (matches.length === 0) return;
      setActiveIndex(
        (prev) =>
          (prev + (e.key === 'ArrowDown' ? 1 : -1) + matches.length) %
          matches.length
      );
    } else if (e.key === 'Enter' && matches[activeIndex]) {
      e.preventDefault();
      const chosen = matches[activeIndex];
      onClose();
      onSelect(chosen.action);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      id="cmd"
      aria-label="Search"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      <input
        ref={inputRef}
        id="ci"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActiveIndex(0);
        }}
        onKeyDown={handleKeyDown}
        placeholder="Search 684 3D clips, muscles, splits, guides"
        autoComplete="off"
        spellCheck={false}
      />
      <div id="cr">
        {matches.map((entry, idx) => (
          <button
            key={`${entry.action.kind}-${entry.title}-${idx}`}
            type="button"
            className={idx === activeIndex ? 'on' : undefined}
            onMouseEnter={() => setActiveIndex(idx)}
            onClick={() => {
              onClose();
              onSelect(entry.action);
            }}
          >
            <b>{entry.title}</b>
            <span>{entry.subtitle}</span>
          </button>
        ))}
      </div>
    </dialog>
  );
}
