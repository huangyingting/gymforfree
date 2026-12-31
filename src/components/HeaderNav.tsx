'use client';

import { useEffect, useState } from 'react';
import { LogoMark } from '@/components/LogoMark';

interface HeaderNavProps {
  onOpenSearch: () => void;
}

export function HeaderNav({ onOpenSearch }: HeaderNavProps) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header id="hd" className={scrolled ? 'on' : undefined}>
      <div className="w">
        <a className="lg" href="#hero">
          <LogoMark />
          Gym for Free
        </a>
        <nav>
          <a href="#hero">Studio</a>
          <a href="#plan">Blueprint</a>
          <a href="#fuel">Fuel</a>
          <a href="#train">Train</a>
          <a href="#library">Library</a>
          <a href="#faq">Questions</a>
        </nav>
        <button type="button" className="sk" id="sk" onClick={onOpenSearch}>
          Search <kbd>&#x2318;K</kbd>
        </button>
      </div>
    </header>
  );
}
