'use client';

export default function AppError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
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
          Refreshing Gym for Free
        </h1>
        <p style={{ color: '#9ca3bc', marginBottom: '1.5rem' }}>
          A cached version conflicted with the latest studio update. Tap below
          to clear stale cache and load cleanly.
        </p>
        <button type="button" className="bt" onClick={handleHardReload}>
          Clear cache &amp; reload
        </button>
      </div>
    </main>
  );
}
