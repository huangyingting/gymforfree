'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { inferClipEquipment } from '@/data/exerciseCatalog';
import type { FormLabCatalogItem } from '@/data/programs';

export interface SearchDialogProps {
  open: boolean;
  catalog: FormLabCatalogItem[];
  onClose: () => void;
  onSelectClip: (clipId: string) => void;
  onTrainClip: (clip: FormLabCatalogItem) => void;
}

export function SearchDialog({
  open,
  catalog,
  onClose,
  onSelectClip,
  onTrainClip,
}: SearchDialogProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const id = window.requestAnimationFrame(() => inputRef.current?.focus());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.cancelAnimationFrame(id);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return catalog.slice(0, 14);
    return catalog
      .filter((c) => {
        const hay = `${c.name} ${c.muscles.map((m) => m.name).join(' ')} ${inferClipEquipment(c)}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 20);
  }, [catalog, query]);

  if (!open) return null;

  return (
    <div
      className="search-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Search exercises"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="search-modal">
        <div className="search-input-row">
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${catalog.length || 684} exercises by name, muscle, or equipment…`}
            aria-label="Search 684 exercises"
          />
          <button
            type="button"
            className="search-esc"
            onClick={onClose}
            aria-label="Close search"
          >
            Esc
          </button>
        </div>

        <div className="search-results">
          {results.map((item) => {
            const top = item.muscles[0];
            return (
              <div key={item.id} className="search-row">
                <button
                  type="button"
                  className="search-row-main"
                  onClick={() => {
                    onSelectClip(item.id);
                    onClose();
                  }}
                >
                  <strong>{item.name}</strong>
                  <span>
                    {top ? `${top.name} ${Math.round(top.share * 100)}%` : ''} ·{' '}
                    {inferClipEquipment(item)} · {item.mistakes.length} form checks
                  </span>
                </button>
                <button
                  type="button"
                  className="search-row-train"
                  onClick={() => {
                    onTrainClip(item);
                    onClose();
                  }}
                >
                  + Train
                </button>
              </div>
            );
          })}
          {results.length === 0 && (
            <div className="browser-empty">No matching exercises found.</div>
          )}
        </div>
      </div>
    </div>
  );
}
