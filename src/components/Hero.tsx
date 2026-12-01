import React, { useState } from 'react';
import { Search } from 'lucide-react';
import { translations } from '../translations';
import type { Language } from '../translations';
import { HeroCtaButtons } from './HeroCtaButtons';

interface HeroProps {
  currentLang: Language;
  onSearchPlayer?: (nickname: string) => void;
}

const searchPlaceholderMap: Partial<Record<Language, string>> = {
  ru: 'Введите никнейм игрока FACEIT...',
  uk: 'Введіть нікнейм гравця FACEIT...',
  en: 'Enter FACEIT player nickname...',
};

const searchButtonMap: Partial<Record<Language, string>> = {
  ru: 'Найти',
  uk: 'Знайти',
  en: 'Search',
};

export const Hero: React.FC<HeroProps> = ({ currentLang, onSearchPlayer }) => {
  const t = translations[currentLang] || translations.en;
  const [query, setQuery] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = query.trim();
    if (!clean) return;
    if (onSearchPlayer) {
      onSearchPlayer(clean);
    } else {
      window.location.href = `/id/${encodeURIComponent(clean)}/`;
    }
  };

  return (
    <section className="relative pt-[calc(6.5rem+env(safe-area-inset-top,0px))] md:pt-28 pb-8 sm:pb-12 md:pb-14 min-h-[calc(100vh-13rem)] sm:min-h-[calc(100vh-13.5rem)] w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col items-center justify-center text-center z-10">

      {/* 1. Dominant Tactical Headline H1 */}
      <h1 className="text-4xl sm:text-6xl md:text-7xl lg:text-8xl font-black tracking-tight text-white max-w-5xl leading-[1.04] mb-6 drop-shadow-[0_8px_32px_rgba(0,0,0,0.95)] break-words">
        {t.hero.title}
      </h1>

      {/* 2. Subtitle */}
      <p className="text-base sm:text-xl md:text-2xl font-normal text-[#929292] tracking-normal leading-relaxed max-w-3xl mb-8 sm:mb-10 drop-shadow-[0_4px_16px_rgba(0,0,0,0.95)]">
        {t.hero.subtitle}
      </p>

      {/* 3. FACEIT Player Search Bar */}
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-xl flex items-stretch gap-0 mb-2 bg-[#090909] border border-white/10 focus-within:border-[#FF5500] transition-colors rounded-none shadow-2xl"
      >
        <div className="flex items-center pl-4 text-[#8E8E93] shrink-0">
          <Search className="w-4 h-4" />
        </div>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={searchPlaceholderMap[currentLang] || searchPlaceholderMap.en}
          aria-label={searchPlaceholderMap[currentLang] || searchPlaceholderMap.en}
          className="flex-1 min-w-0 h-12 px-3 bg-transparent text-white placeholder-[#8E8E93] text-sm font-mono focus:outline-none rounded-none"
        />
        <button
          type="submit"
          className="h-12 px-5 sm:px-7 bg-[#FFFFFF] text-[#000000] hover:bg-[#FF5500] hover:text-[#000000] font-sans text-sm font-semibold transition-colors rounded-none cursor-pointer shrink-0"
        >
          {searchButtonMap[currentLang] || searchButtonMap.en}
        </button>
      </form>

      {/* 4. Multi-Browser CTA Buttons Dock */}
      <HeroCtaButtons />

    </section>
  );
};
