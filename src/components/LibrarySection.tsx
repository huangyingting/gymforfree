'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  PUBLISHER_DOMAINS,
  PUBLISHER_ICONS,
  PUBLISHER_MONOS,
  THEMED_RESOURCES,
  type ThemedReadingResource,
} from '@/data/resources';

interface LibrarySectionProps {
  openResourceIndex: number | null;
  onOpenResource: (index: number | null) => void;
}

function PublisherBadge({ publisher }: { publisher: string }) {
  const [faviconLoaded, setFaviconLoaded] = useState(false);
  const icon = PUBLISHER_ICONS[publisher];

  if (icon) {
    return (
      <u style={{ background: icon.bg }}>
        <img
          src={icon.src}
          alt=""
          style={{ width: `${icon.widthPct}%` }}
        />
      </u>
    );
  }

  const domain = PUBLISHER_DOMAINS[publisher];
  const mono = PUBLISHER_MONOS[publisher] || publisher[0];

  return (
    <u className={faviconLoaded ? 'ok' : undefined}>
      <s>{mono}</s>
      {domain ? (
        <img
          className="fv"
          alt=""
          src={`https://www.google.com/s2/favicons?domain=${domain}&sz=64`}
          onLoad={(e) => {
            if (e.currentTarget.naturalWidth > 16) {
              setFaviconLoaded(true);
            }
          }}
        />
      ) : null}
    </u>
  );
}

export function LibrarySection({
  openResourceIndex,
  onOpenResource,
}: LibrarySectionProps) {
  const rackRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const offsetRef = useRef(0);
  const velocityRef = useRef(0);
  const draggingRef = useRef(false);
  const movedDistRef = useRef(0);
  const lastXRef = useRef(0);
  const lastTimeRef = useRef(0);
  const hoveredRef = useRef(false);
  const focusedRef = useRef(false);

  const fitSpineTitles = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const titles = track.querySelectorAll<HTMLSpanElement>('.sp b span');
    titles.forEach((span) => {
      const box = span.parentElement;
      if (!box) return;
      const available = box.clientHeight - 4;
      let size = 1.18 * rem;
      span.style.fontSize = `${size}px`;
      const scrollH = span.scrollHeight;
      if (scrollH > available && scrollH > 0) {
        size = Math.max(11, size * (available / scrollH));
        span.style.fontSize = `${size}px`;
      }
    });
  }, []);

  useEffect(() => {
    document.fonts.ready.then(fitSpineTitles);
    window.addEventListener('resize', fitSpineTitles);
    return () => window.removeEventListener('resize', fitSpineTitles);
  }, [fitSpineTitles]);

  // Continuous gentle scroll + drag inertia loop
  useEffect(() => {
    const track = trackRef.current;
    const rack = rackRef.current;
    if (!track || !rack) return;

    let rafId = 0;
    let prevTime = performance.now();
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - prevTime) / 1000);
      prevTime = now;

      const halfWidth = track.scrollWidth / 2;
      if (halfWidth > 0) {
        if (!draggingRef.current) {
          if (Math.abs(velocityRef.current) > 0.04) {
            offsetRef.current += velocityRef.current * dt * 1000;
            velocityRef.current *= Math.pow(0.92, dt * 60);
          } else {
            velocityRef.current = 0;
            if (!hoveredRef.current && !focusedRef.current && !reducedMotion.matches) {
              offsetRef.current -= 14 * dt;
            }
          }
        }
        offsetRef.current = ((offsetRef.current % halfWidth) + halfWidth) % halfWidth;
        track.style.transform = `translate3d(${offsetRef.current - halfWidth}px, 0, 0)`;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Sync dialog open state
  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (openResourceIndex !== null) {
      if (!dlg.open) dlg.showModal();
    } else if (dlg.open) {
      dlg.close();
    }
  }, [openResourceIndex]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button > 0) return;
    draggingRef.current = true;
    movedDistRef.current = 0;
    velocityRef.current = 0;
    lastXRef.current = e.clientX;
    lastTimeRef.current = performance.now();
    rackRef.current?.classList.add('dr');
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    const dx = e.clientX - lastXRef.current;
    const now = performance.now();
    const dt = Math.max(8, now - lastTimeRef.current);
    offsetRef.current += dx;
    movedDistRef.current += Math.abs(dx);
    velocityRef.current = (dx / dt) * 0.65;
    lastXRef.current = e.clientX;
    lastTimeRef.current = now;
  };

  const endDrag = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    rackRef.current?.classList.remove('dr');
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
      offsetRef.current -= e.deltaX;
      e.preventDefault();
    }
  };

  const activeResource: ThemedReadingResource | null =
    openResourceIndex !== null ? THEMED_RESOURCES[openResourceIndex] ?? null : null;

  const renderSpine = (res: ThemedReadingResource, copyIndex: number) => (
    <button
      key={`${copyIndex}-${res.index}`}
      type="button"
      className={`sp f-${res.theme.fontStyle}`}
      style={{ background: res.theme.bg, color: res.theme.fg }}
      tabIndex={copyIndex === 0 ? 0 : -1}
      aria-hidden={copyIndex === 1 ? true : undefined}
      onClick={() => {
        if (movedDistRef.current < 8) {
          onOpenResource(res.index);
        }
      }}
    >
      <i className={res.theme.pillBadge ? 'pp' : undefined}>{res.category}</i>
      <b>
        <span>{res.title}</span>
      </b>
      <em>{res.publisher}</em>
      <PublisherBadge publisher={res.publisher} />
    </button>
  );

  return (
    <section id="library">
      <div className="w">
        <h2>
          Free <em>reading list</em>
        </h2>
        <p className="sub">
          Guides, programs, courses and textbooks, all free to read. Drag the
          shelf and pick one.
        </p>
      </div>

      <div
        ref={rackRef}
        id="rk"
        aria-label="Free resources"
        onMouseEnter={() => {
          hoveredRef.current = true;
        }}
        onMouseLeave={() => {
          hoveredRef.current = false;
          endDrag();
        }}
        onFocus={() => {
          focusedRef.current = true;
        }}
        onBlur={() => {
          focusedRef.current = false;
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onWheel={handleWheel}
      >
        <div ref={trackRef} className="tk">
          {THEMED_RESOURCES.map((res) => renderSpine(res, 0))}
          {THEMED_RESOURCES.map((res) => renderSpine(res, 1))}
        </div>
      </div>
      <div className="plk" aria-hidden="true" />

      <dialog
        ref={dialogRef}
        id="bk"
        aria-label="Resource"
        onCancel={(e) => {
          e.preventDefault();
          onOpenResource(null);
        }}
        onClick={(e) => {
          if (e.target === dialogRef.current) onOpenResource(null);
        }}
      >
        {activeResource ? (
          <div className="bin">
            <div
              className={`cov2 f-${activeResource.theme.fontStyle}`}
              style={{
                background: activeResource.theme.bg,
                color: activeResource.theme.fg,
              }}
            >
              <i>{activeResource.category}</i>
              <b>{activeResource.title}</b>
              <em>
                <PublisherBadge publisher={activeResource.publisher} />
                {activeResource.publisher}
              </em>
            </div>
            <div className="bt2">
              <div className="ey">{activeResource.category}</div>
              <h3>{activeResource.title}</h3>
              <p className="by">{activeResource.publisher}</p>
              <p>{activeResource.description}</p>
              <div className="row">
                <a
                  className="bt"
                  href={activeResource.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open resource &rarr;
                </a>
                <button
                  type="button"
                  className="bt gh"
                  onClick={() => onOpenResource(null)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </dialog>
    </section>
  );
}
