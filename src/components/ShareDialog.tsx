'use client';

import { useEffect, useRef } from 'react';
import type { FigureEngine } from '@/lib/figureEngine';
import { renderShareCard } from '@/lib/shareCard';
import type { MuscleId, ShareCardPayload, WeightUnit } from '@/types/gym';

interface ShareDialogProps {
  open: boolean;
  payload: ShareCardPayload | null;
  engineRef: React.RefObject<FigureEngine | null>;
  figureCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  selectedMuscle: MuscleId;
  totalWorkouts: number;
  unit: WeightUnit;
  onClose: () => void;
  onResetHeroForGeneric: () => void;
  onToast: (message: string) => void;
}

export function ShareDialog({
  open,
  payload,
  engineRef,
  figureCanvasRef,
  selectedMuscle,
  totalWorkouts,
  unit,
  onClose,
  onResetHeroForGeneric,
  onToast,
}: ShareDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;

    if (open) {
      if (!dlg.open) dlg.showModal();
      const canvas = canvasRef.current;
      if (canvas) {
        void renderShareCard({
          canvas,
          figureCanvas: figureCanvasRef.current,
          engine: engineRef.current,
          selectedMuscle,
          totalWorkouts,
          unit,
          payload,
          onResetHeroForGeneric,
        });
      }
    } else if (dlg.open) {
      dlg.close();
    }
  }, [
    open,
    payload,
    engineRef,
    figureCanvasRef,
    selectedMuscle,
    totalWorkouts,
    unit,
    onResetHeroForGeneric,
  ]);

  const handleSave = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'gym-for-free.png';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      onToast('Image saved');
    });
  };

  const handlePostX = () => {
    const siteUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}`
        : '';
    const text = payload
      ? `Finished ${payload.record.name || 'my workout'} on Gym for Free. ${siteUrl}`
      : `Strength training, muscle by muscle. Free 3D exercises, 12-week plan and training log: ${siteUrl}`;
    window.open(
      `https://x.com/intent/tweet?text=${encodeURIComponent(text)}`,
      '_blank',
      'noopener'
    );
  };

  return (
    <dialog
      ref={dialogRef}
      id="sh"
      aria-label="Share card"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      <div className="in">
        <canvas ref={canvasRef} id="sc" width={1600} height={900} />
        <div className="row">
          <button type="button" className="bt" id="shd" onClick={handleSave}>
            Save image
          </button>
          <button type="button" className="bt gh" id="shx" onClick={handlePostX}>
            Post on X
          </button>
          <button type="button" className="bt gh" id="shc" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </dialog>
  );
}
