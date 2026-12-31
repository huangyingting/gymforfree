'use client';

import { useLanguage } from '@/components/Language';

export default function AppError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { zh } = useLanguage();
  const handleHardReload = () => {
    try {
      if ('caches' in window) {
        caches.keys().then((keys) => keys.forEach((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker
          .getRegistrations()
          .then((regs) => regs.forEach((r) => r.unregister()));
      }
    } catch {
      // ignore
    }
    reset();
    window.location.reload();
  };

  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        padding: '2rem',
        textAlign: 'center',
      }}
    >
      <div style={{ maxWidth: '28rem' }}>
        <h1 style={{ fontSize: '1.8rem', marginBottom: '0.75rem' }}>
          {zh ? '正在刷新 GymForFree' : 'Refreshing Gym for Free'}
        </h1>
        <p style={{ color: '#9ca3bc', marginBottom: '1.5rem' }}>
          {zh ? '缓存版本与最新版本不兼容。请点击下方按钮，清除旧缓存并重新加载。'
            : 'A cached version conflicted with the latest studio update. Tap below to clear stale cache and load cleanly.'}
        </p>
        <button type="button" className="bt" onClick={handleHardReload}>
          {zh ? '清除缓存并重新加载' : 'Clear cache & reload'}
        </button>
      </div>
    </main>
  );
}
