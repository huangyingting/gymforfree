'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { chinese } from '@/lib/chinese';

const Language = createContext({ zh: false, toggle: () => {} });
const key = 'gff_language';
const english = (text: string) => text;

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [zh, setZh] = useState(false);
  useEffect(() => {
    try {
      if (localStorage.getItem(key) === 'zh-CN') queueMicrotask(() => setZh(true));
    } catch { /* Storage can be disabled. */ }
  }, []);

  useEffect(() => {
    document.documentElement.lang = zh ? 'zh-CN' : 'en';
    if (!zh) return;
    const title = document.title;
    document.title = 'GymForFree · 3D 动作示范、训练记录与每日营养';
    return () => { document.title = title; };
  }, [zh]);

  function toggle() {
    setZh(!zh);
    try {
      localStorage.setItem(key, zh ? 'en' : 'zh-CN');
    } catch { /* Keep the current session usable without storage. */ }
  }

  return <Language.Provider value={{ zh, toggle }}>{children}</Language.Provider>;
}

export function useLanguage() {
  const { zh, toggle } = useContext(Language);
  return { zh, toggle, t: zh ? chinese : english };
}
