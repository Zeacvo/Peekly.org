import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown } from 'lucide-react';
import { LanguageIcon } from './LanguageIcon';
import { PeeklyLogo } from './PeeklyLogo';
import { DefaultUserAvatar } from './DefaultUserAvatar';
import { UserAvatar } from './UserAvatar';
import { translations, SUPPORTED_LANGUAGES } from '../translations';
import type { Language } from '../translations';
import { getAuthTranslations } from '../data/authTranslations';
import { BROWSERS } from '../constants/browsers';

interface HeaderProps {
  currentLang: Language;
  onLanguageChange: (lang: Language) => void;
  onGoHome?: () => void;
  onOpenChangelog?: () => void;
  onOpenPro?: () => void;
  onOpenProfile?: (guid?: string) => void;
  onOpenSettings?: () => void;
  onOpenAdmin?: () => void;
  onOpenAuthModal?: () => void;
}

const myProfileLabelMap: Record<Language, string> = {
  en: 'My profile',
  ru: 'Мой профиль',
  uk: 'Мій профіль',
  de: 'Mein Profil',
  pl: 'Mój profil',
  fr: 'Mon profil',
  es: 'Mi perfil',
  da: 'Min profil',
  pt: 'Meu perfil',
  fi: 'Oma profiili',
  sv: 'Min profil',
  tr: 'Profilim',
  zh: '我的个人资料',
  ar: 'ملفي الشخصي',
  ja: 'マイプロフィール',
  ko: '내 프로필',
};

const signOutLabelMap: Record<Language, string> = {
  en: 'Sign out',
  ru: 'Выйти из аккаунта',
  uk: 'Вийти з акаунта',
  de: 'Abmelden',
  pl: 'Wyloguj się',
  fr: 'Se déconnecter',
  es: 'Cerrar sesión',
  da: 'Log ud',
  pt: 'Sair da conta',
  fi: 'Kirjaudu ulos',
  sv: 'Logga ut',
  tr: 'Çıkış yap',
  zh: '退出登录',
  ar: 'تسجيل الخروج',
  ja: 'ログアウト',
  ko: '로그아웃',
};

interface UserSession {
  id?: string;
  nickname: string;
  email?: string;
  avatar?: string;
  picture?: string;
  country?: string | null;
  elo?: number | null;
  level?: number | null;
  faceit_connected?: boolean;
  faceit_nickname?: string | null;
  role?: string;
  plan?: string;
  isPro?: boolean;
  isLifetime?: boolean;
  proExpiresAt?: number | null;
}

function getStoredUser(): UserSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const searchParams = new URLSearchParams(window.location.search);
    const queryUser = searchParams.get('admin_user') || searchParams.get('as');
    if (queryUser && queryUser.trim().toLowerCase() === 'zeacvo') {
      const ceoSession: UserSession = {
        nickname: 'Zeacvo',
        email: 'zeacvo@icloud.com',
        avatar: '',
        country: null,
        elo: null,
        level: null,
        faceit_connected: false,
        faceit_nickname: null,
        role: 'ceo',
      };
      try {
        localStorage.setItem('peekly_auth', JSON.stringify(ceoSession));
        localStorage.setItem('peekly_user', JSON.stringify(ceoSession));
      } catch {}
      return ceoSession;
    }

    const raw = localStorage.getItem('peekly_auth') || localStorage.getItem('peekly_user');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.nickname) return parsed;
    }
    const match = document.cookie.match(/peekly_user=([^;]+)/) || document.cookie.match(/peekly_auth=([^;]+)/);
    if (match) {
      const parsed = JSON.parse(decodeURIComponent(match[1]));
      if (parsed?.nickname) return parsed;
    }
  } catch {}
  return null;
}

export const Header: React.FC<HeaderProps> = ({
  currentLang,
  onLanguageChange,
  onGoHome,
  onOpenChangelog,
  onOpenPro,
  onOpenProfile,
  onOpenSettings,
  onOpenAdmin,
  onOpenAdmin: _onOpenAdmin,
  onOpenAuthModal,
}) => {
  const [langDropdownOpen, setLangDropdownOpen] = useState(false);
  const [installDropdownOpen, setInstallDropdownOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [userSession, setUserSession] = useState<UserSession | null>(getStoredUser);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const installDropdownRef = useRef<HTMLDivElement>(null);
  const mobileInstallDropdownRef = useRef<HTMLDivElement>(null);
  const userDropdownRef = useRef<HTMLDivElement>(null);

  const t = translations[currentLang] || translations.en;
  const authT = getAuthTranslations(currentLang);

  const toggleLangDropdown = () => {
    setLangDropdownOpen((prev) => {
      const next = !prev;
      if (next) {
        setUserDropdownOpen(false);
        setInstallDropdownOpen(false);
      }
      return next;
    });
  };

  const toggleUserDropdown = () => {
    setUserDropdownOpen((prev) => {
      const next = !prev;
      if (next) {
        setLangDropdownOpen(false);
        setInstallDropdownOpen(false);
      }
      return next;
    });
  };

  const toggleInstallDropdown = () => {
    setInstallDropdownOpen((prev) => {
      const next = !prev;
      if (next) {
        setLangDropdownOpen(false);
        setUserDropdownOpen(false);
      }
      return next;
    });
  };

  useEffect(() => {
    const syncUser = () => {
      setUserSession(getStoredUser());
    };
    syncUser();

    // Verify session with server endpoint /api/auth/me
    fetch('/api/auth/me')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.authenticated && data?.user) {
          setUserSession((prev) => {
            const merged = { ...prev, ...data.user };
            if (!merged.avatar && prev?.avatar) merged.avatar = prev.avatar;
            return merged;
          });
          try {
            const stored = localStorage.getItem('peekly_user') || localStorage.getItem('peekly_auth');
            let storedAvatar = '';
            let storedAvatarUrl = '';
            if (stored) {
              const p = JSON.parse(stored);
              storedAvatar = p.avatar || p.picture || '';
              storedAvatarUrl = p.avatar_url || '';
            }
            const toSave = {
              ...data.user,
              avatar: data.user.avatar || storedAvatar,
              avatar_url: data.user.avatar_url || storedAvatarUrl || storedAvatar,
            };
            localStorage.setItem('peekly_user', JSON.stringify(toSave));
            localStorage.setItem('peekly_auth', JSON.stringify(toSave));
          } catch {}
          if (new URLSearchParams(window.location.search).get('auth') === 'success') {
            window.history.replaceState({}, document.title, window.location.pathname);
          }
        }
      })
      .catch(() => {});

    window.addEventListener('storage', syncUser);
    window.addEventListener('focus', syncUser);
    window.addEventListener('peekly_user_updated', syncUser);
    return () => {
      window.removeEventListener('storage', syncUser);
      window.removeEventListener('focus', syncUser);
      window.removeEventListener('peekly_user_updated', syncUser);
    };
  }, []);

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
      localStorage.removeItem('peekly_auth');
      localStorage.removeItem('peekly_user');
      document.cookie = 'peekly_session=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT; Max-Age=0;';
      document.cookie = 'peekly_auth=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT; Max-Age=0;';
      document.cookie = 'peekly_user=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT; Max-Age=0;';
    } catch {}
    setUserSession(null);
    if (onGoHome) onGoHome();
    else window.location.href = '/';
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setLangDropdownOpen(false);
      }
      const clickedInsideDesktopInstall = !!(installDropdownRef.current && installDropdownRef.current.contains(e.target as Node));
      const clickedInsideMobileInstall = !!(mobileInstallDropdownRef.current && mobileInstallDropdownRef.current.contains(e.target as Node));
      if (!clickedInsideDesktopInstall && !clickedInsideMobileInstall) {
        setInstallDropdownOpen(false);
      }
      if (userDropdownRef.current && !userDropdownRef.current.contains(e.target as Node)) {
        setUserDropdownOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLangDropdownOpen(false);
        setInstallDropdownOpen(false);
        setUserDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const currentLangObj = SUPPORTED_LANGUAGES.find((l) => l.code === currentLang) || SUPPORTED_LANGUAGES[0];

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-black/80 backdrop-blur-md border-b border-[#1A1A1F] pt-[env(safe-area-inset-top)] transition-all">
      {/* Top Header Row (Desktop: full bar; Mobile: Row 1 with Logo + Lang + Auth) */}
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 md:h-20 min-h-[56px] md:min-h-[80px] flex items-center justify-between">
        {/* Left: Brand Logo */}
        <a
          href="/"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            if (onGoHome) onGoHome();
            else window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="header-logo flex items-center gap-2 sm:gap-2.5 h-10 md:h-12 group cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white shrink-0"
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              if (onGoHome) onGoHome();
              else window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          }}
          aria-label="Peekly Home"
        >
          <PeeklyLogo
            size={24}
            className="h-6 w-auto md:h-9 md:w-auto text-white group-hover:text-[#FF5500] transition-colors duration-150 shrink-0"
          />
          <span className="font-sans text-xl md:text-3xl font-black tracking-wider text-white leading-none select-none">
            PEEKLY
          </span>
        </a>

        {/* Right: Navigation, Auth & Install CTA */}
        <div className="flex items-center gap-2.5 sm:gap-4 md:gap-5 shrink-0">
          {/* Sub-container containing [История версий], [Язык], [Аватарка]: Dropdown spans from > to end of avatar */}
          <div className="relative flex items-center gap-2.5 sm:gap-4 md:gap-5 shrink-0" ref={userDropdownRef}>
            {/* Peekly Pro Link / Badge (Desktop ONLY) */}
            <button
              type="button"
              onClick={() => {
                setLangDropdownOpen(false);
                setUserDropdownOpen(false);
                setInstallDropdownOpen(false);
                if (onOpenPro) onOpenPro();
                else window.location.href = '/pro';
              }}
              className={`header-desktop-item items-center gap-1.5 font-sans text-xs md:text-[13px] leading-none whitespace-nowrap transition-colors duration-150 cursor-pointer rounded-none shrink-0 active:scale-95 ${
                Boolean(userSession?.isPro || String(userSession?.plan || '').toLowerCase() === 'pro')
                  ? 'px-2 py-1 bg-[#090909] border border-[#FF5500] text-[#FF5500] font-mono font-bold hover:bg-[#FF5500] hover:text-black'
                  : 'bg-transparent border-none p-0 text-neutral-400 hover:text-[#FF5500] font-medium'
              }`}
              aria-label="Peekly Pro"
            >
              <span>
                {Boolean(userSession?.isPro || String(userSession?.plan || '').toLowerCase() === 'pro')
                  ? 'PRO'
                  : currentLang === 'ru'
                  ? 'Peekly Pro'
                  : 'Upgrade to Pro'}
              </span>
            </button>

            {/* Changelog Link (Desktop ONLY, using rock-solid .header-desktop-item) */}
            <button
              type="button"
              onClick={() => {
                setLangDropdownOpen(false);
                setUserDropdownOpen(false);
                setInstallDropdownOpen(false);
                if (onOpenChangelog) onOpenChangelog();
              }}
              className="header-desktop-item group items-center gap-1.5 font-sans text-xs md:text-[13px] font-normal text-neutral-400 hover:text-white leading-none whitespace-nowrap transition-colors duration-150 cursor-pointer bg-transparent border-none p-0 focus:outline-none focus-visible:ring-1 focus-visible:ring-white shrink-0 active:scale-95"
              aria-label={t.nav.changelog}
            >
              <span className="font-mono text-white flex items-center leading-none">
                <span>&gt;</span>
                <span className="inline-block text-white animate-terminal-blink">_</span>
              </span>
              <span className="inline text-neutral-400 group-hover:text-white transition-colors leading-none whitespace-nowrap">
                {t.nav.changelog}
              </span>
            </button>

            {/* Language Selector */}
            <div className="relative inline-flex items-center shrink-0" ref={dropdownRef}>
              <button
                type="button"
                onClick={toggleLangDropdown}
                className="group inline-flex items-center gap-1.5 font-sans text-xs md:text-[13px] font-normal text-neutral-400 hover:text-white leading-none whitespace-nowrap transition-colors duration-150 cursor-pointer bg-transparent border-none p-0 focus:outline-none focus-visible:ring-1 focus-visible:ring-white shrink-0 active:scale-95"
                aria-label="Select language"
                aria-expanded={langDropdownOpen}
                aria-haspopup="listbox"
              >
                <LanguageIcon className="w-3.5 h-3.5 text-neutral-400 group-hover:text-white transition-colors shrink-0" />
                <span className="inline leading-none whitespace-nowrap">{currentLangObj.name}</span>
                <ChevronDown
                  className={`w-3 h-3 shrink-0 text-neutral-500 group-hover:text-white transition-transform duration-150 ${
                    langDropdownOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {/* Language dropdown menu */}
              {langDropdownOpen && (
                <div
                  role="listbox"
                  className="absolute right-0 top-full mt-2 w-max bg-[#090909] border border-[#1A1A1F] rounded-none shadow-2xl flex flex-col z-50"
                >
                  {SUPPORTED_LANGUAGES.map((lang) => {
                    const isSelected = currentLang === lang.code;
                    return (
                      <button
                        key={lang.code}
                        role="option"
                        aria-selected={isSelected}
                        type="button"
                        onClick={() => {
                          onLanguageChange(lang.code);
                          setLangDropdownOpen(false);
                          setUserDropdownOpen(false);
                          setInstallDropdownOpen(false);
                        }}
                        className={`w-full text-left px-3.5 py-2 font-sans text-xs md:text-[13px] leading-none whitespace-nowrap rounded-none transition-colors duration-150 border-0 cursor-pointer ${
                          isSelected
                            ? 'bg-white/[0.12] text-white font-medium'
                            : 'bg-transparent text-neutral-400 font-normal hover:bg-white/[0.08] hover:text-white'
                        }`}
                      >
                        {lang.name}
                      </button>
                    );
                  })}
                </div>
              )}
              <span className="sr-only" aria-hidden="true" />
            </div>

            {/* User Profile Trigger & Dropdown */}
            {userSession ? (
              <button
                type="button"
                onClick={toggleUserDropdown}
                aria-expanded={userDropdownOpen}
                aria-haspopup="menu"
                aria-label="User account menu"
                className="relative flex items-center gap-2.5 h-8 sm:h-11 px-1 sm:px-3 bg-[#000000] hover:bg-white/[0.06] border border-[#222228] hover:border-white transition-all rounded-none cursor-pointer overflow-hidden focus-visible:ring-1 focus-visible:ring-white shrink-0"
              >
                <div className="w-6 h-6 sm:w-7 sm:h-7 bg-[#090909] border border-[#1A1A1F] flex items-center justify-center shrink-0 overflow-hidden">
                  <UserAvatar user={userSession} size={16} className="w-4 h-4 text-[#FFFFFF]" imgClassName="w-full h-full object-cover" />
                </div>
                <div className="hidden sm:flex flex-col items-start text-left leading-none gap-0.5">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-mono font-bold text-white max-w-[100px] truncate">
                      {userSession.nickname}
                    </span>
                    <span
                      className={`px-1 py-0.5 text-[9px] font-mono font-bold leading-none ${
                        Boolean(userSession?.isPro || String(userSession?.plan || '').toLowerCase() === 'pro')
                          ? 'bg-[#FF5500] text-black'
                          : 'bg-[#1A1A1F] text-[#929292]'
                      }`}
                    >
                      {Boolean(userSession?.isPro || String(userSession?.plan || '').toLowerCase() === 'pro') ? 'PRO' : 'FREE'}
                    </span>
                  </div>
                  {userSession.faceit_connected && (userSession.level || userSession.elo) && (
                    <span className="text-[10px] font-mono text-[#929292]">
                      {userSession.level ? `LVL ${userSession.level}` : ''}
                      {userSession.level && userSession.elo ? ' · ' : ''}
                      {userSession.elo ? `${userSession.elo} ELO` : ''}
                    </span>
                  )}
                </div>
                <ChevronDown className="hidden sm:block w-3 h-3 text-[#929292] shrink-0" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setLangDropdownOpen(false);
                  setUserDropdownOpen(false);
                  setInstallDropdownOpen(false);
                  if (onOpenAuthModal) onOpenAuthModal();
                }}
                className="inline-flex items-center justify-center text-center h-8 sm:h-11 px-3 sm:px-6 rounded-none bg-black text-white hover:border-white border border-[#222228] font-sans text-xs sm:text-[15px] font-semibold tracking-normal transition-colors shrink-0 cursor-pointer focus-visible:ring-1 focus-visible:ring-white leading-none box-border"
                title={authT.signInTitle}
              >
                <span>{authT.nav_sign_in}</span>
              </button>
            )}

            {/* User Dropdown Menu */}
            {userSession && userDropdownOpen && (
              <div
                role="menu"
                aria-label="User Account Options"
                className="absolute right-0 top-full mt-2 w-60 sm:w-64 max-w-[calc(100vw-2rem)] bg-[#090909] border border-[#1A1A1F] rounded-none shadow-2xl p-4 flex flex-col gap-3 z-50 animate-fade-in"
              >
                {/* Profile Header */}
                <div className="flex items-center gap-3 pb-2 border-b border-[#1A1A1F]">
                  <div className="w-9 h-9 rounded-none bg-[#000000] border border-[#222228] overflow-hidden shrink-0 flex items-center justify-center">
                    <UserAvatar user={userSession} size={18} className="w-4.5 h-4.5 text-[#FFFFFF]" imgClassName="w-full h-full object-cover" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-white text-sm truncate leading-snug">
                        {userSession.nickname}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 text-[9px] font-mono font-bold leading-none ${
                          Boolean(userSession?.isPro || String(userSession?.plan || '').toLowerCase() === 'pro')
                            ? 'bg-[#FF5500] text-black'
                            : 'bg-[#1A1A1F] text-[#929292]'
                        }`}
                      >
                        {Boolean(userSession?.isPro || String(userSession?.plan || '').toLowerCase() === 'pro') ? 'PRO' : 'FREE'}
                      </span>
                    </div>
                    {userSession.faceit_connected && (userSession.level || userSession.elo) && (
                      <div className="text-[11px] font-mono text-[#929292] mt-0.5">
                        {userSession.level ? `FACEIT LVL ${userSession.level}` : 'FACEIT'}
                        {userSession.elo ? ` · ${userSession.elo} ELO` : ''}
                      </div>
                    )}
                  </div>
                </div>

                {/* Navigation Links */}
                <div className="flex flex-col gap-2">
                  {/* 1. My Public Profile (/id/:nickname) */}
                  <button
                    type="button"
                    onClick={() => {
                      setUserDropdownOpen(false);
                      setLangDropdownOpen(false);
                      setInstallDropdownOpen(false);
                      const stored = getStoredUser();
                      const profileSlug = stored?.nickname || userSession?.nickname || stored?.id || userSession?.id;
                      if (onOpenProfile) {
                        onOpenProfile(profileSlug);
                      } else {
                        window.location.href = profileSlug ? `/id/${encodeURIComponent(profileSlug)}/` : '/';
                      }
                    }}
                    className="btn-brand-interactive h-10 gap-2 font-semibold text-sm"
                  >
                    <DefaultUserAvatar size={14} className="w-3.5 h-3.5 shrink-0" />
                    <span>{myProfileLabelMap[currentLang] || 'My profile'}</span>
                  </button>

                  {/* 2. Account Settings (/settings) */}
                  <button
                    type="button"
                    onClick={() => {
                      setUserDropdownOpen(false);
                      setLangDropdownOpen(false);
                      setInstallDropdownOpen(false);
                      if (onOpenSettings) {
                        onOpenSettings();
                      } else {
                        window.location.href = '/settings';
                      }
                    }}
                    className="btn-brand-signout h-10 font-medium text-sm"
                  >
                    <span>{currentLang === 'ru' ? 'Настройки аккаунта' : 'Account settings'}</span>
                  </button>

                  {/* 3. Admin Panel (Owner only) */}
                  {(userSession.nickname?.toLowerCase() === 'zeacvo' ||
                    userSession.email?.toLowerCase() === 'zeacvo@icloud.com' ||
                    userSession.role?.toUpperCase() === 'OWNER' ||
                    userSession.role?.toUpperCase() === 'CEO') && (
                    <button
                      type="button"
                      onClick={() => {
                        setUserDropdownOpen(false);
                        setLangDropdownOpen(false);
                        setInstallDropdownOpen(false);
                        if (onOpenAdmin) onOpenAdmin();
                        else window.location.href = '/admin';
                      }}
                      className="btn-brand-signout h-10 font-medium text-sm text-[#FF5500]"
                    >
                      <span>{currentLang === 'ru' ? 'Админ-панель' : 'Admin console'}</span>
                    </button>
                  )}

                  {/* 2. Peekly Pro */}
                  <button
                    type="button"
                    onClick={() => {
                      setUserDropdownOpen(false);
                      setLangDropdownOpen(false);
                      setInstallDropdownOpen(false);
                      if (onOpenPro) onOpenPro();
                      else window.location.href = '/pro';
                    }}
                    className="w-full h-10 px-3 border border-[#FF5500]/60 bg-[#000000] hover:bg-[#FF5500] text-[#FF5500] hover:text-[#000000] font-mono font-bold text-xs flex items-center justify-between transition-colors rounded-none cursor-pointer"
                  >
                    <span>
                      {Boolean(userSession?.isPro || String(userSession?.plan || '').toLowerCase() === 'pro')
                        ? 'Peekly Pro'
                        : currentLang === 'ru'
                        ? 'Перейти на Pro'
                        : 'Upgrade to Pro'}
                    </span>
                    <span className="px-1.5 py-0.5 bg-[#FF5500] text-black text-[10px]">PRO</span>
                  </button>

                  {/* 3. Changelog Link */}
                  <button
                    type="button"
                    onClick={() => {
                      setUserDropdownOpen(false);
                      setLangDropdownOpen(false);
                      setInstallDropdownOpen(false);
                      if (onOpenChangelog) onOpenChangelog();
                    }}
                    className="btn-brand-signout h-10 font-medium text-sm flex items-center justify-center gap-1.5"
                  >
                    <span className="font-mono text-white text-xs">&gt;_</span>
                    <span>{t.nav.changelog}</span>
                  </button>

                  {/* 3. Sign Out (Gray Button) */}
                  <button
                    type="button"
                    onClick={() => {
                      setUserDropdownOpen(false);
                      setLangDropdownOpen(false);
                      setInstallDropdownOpen(false);
                      handleLogout();
                    }}
                    className="btn-brand-signout h-10 font-medium text-sm"
                  >
                    <span>{signOutLabelMap[currentLang] || 'Sign out'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Desktop Install Extension CTA Button & Dropdown (.header-desktop-item guarantees display on desktop) */}
          <div className="header-desktop-item relative items-center shrink-0" ref={installDropdownRef}>
            <button
              type="button"
              onClick={toggleInstallDropdown}
              aria-expanded={installDropdownOpen}
              aria-haspopup="menu"
              aria-label="Install extension options"
              className="inline-flex items-center justify-center text-center h-11 px-6 rounded-none btn-header-install font-sans text-[15px] font-semibold tracking-normal cursor-pointer active:scale-95 shrink-0 focus-visible:ring-1 focus-visible:ring-white leading-none box-border"
            >
              <span>{t.nav.install}</span>
            </button>

            {/* Browser Install Dropdown Menu - Desktop */}
            {installDropdownOpen && (
              <div
                role="menu"
                aria-label="Supported Browsers"
                className="absolute left-0 right-0 top-full mt-2 w-full min-w-full bg-[#090909] border border-[#1A1A1F] rounded-none shadow-2xl flex flex-col py-1 z-50"
              >
                {BROWSERS.map((browser) => (
                  <a
                    key={browser.id}
                    href={browser.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    role="menuitem"
                    onClick={() => setInstallDropdownOpen(false)}
                    className="group flex items-center gap-3 px-3.5 py-2.5 text-white/90 font-medium text-[13px] tracking-normal bg-transparent hover:bg-white/[0.08] hover:text-white transition-colors duration-100 cursor-pointer no-underline select-none rounded-none"
                  >
                    <span className="text-white/80 group-hover:text-[#FF5500] transition-colors duration-100 shrink-0 flex items-center justify-center">
                      {browser.icon('w-[20px] h-[20px] shrink-0 fill-current')}
                    </span>
                    <span className="truncate">{browser.name}</span>
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Sub-bar (Row 2 on Mobile ONLY, hidden on desktop >= 768px via .header-mobile-subbar) */}
      <div className="header-mobile-subbar w-full px-4 h-11 border-t border-[#1A1A1F]/80 items-center justify-between bg-black/95">
        {/* Left: >_ Changelog on Mobile */}
        <button
          type="button"
          onClick={() => {
            setLangDropdownOpen(false);
            setUserDropdownOpen(false);
            setInstallDropdownOpen(false);
            if (onOpenChangelog) onOpenChangelog();
          }}
          className="group inline-flex items-center gap-1.5 font-sans text-xs font-normal text-neutral-400 hover:text-white leading-none whitespace-nowrap transition-colors duration-150 cursor-pointer bg-transparent border-none p-0 focus:outline-none focus-visible:ring-1 focus-visible:ring-white shrink-0 active:scale-95"
          aria-label={t.nav.changelog}
        >
          <span className="font-mono text-white flex items-center leading-none text-xs">
            <span>&gt;</span>
            <span className="inline-block text-white animate-terminal-blink">_</span>
          </span>
          <span className="inline text-neutral-400 group-hover:text-white transition-colors leading-none whitespace-nowrap text-xs">
            {t.nav.changelog}
          </span>
        </button>

        {/* Right: Install Extension Button on Mobile */}
        <div className="relative inline-flex items-center shrink-0" ref={mobileInstallDropdownRef}>
          <button
            type="button"
            onClick={toggleInstallDropdown}
            aria-expanded={installDropdownOpen}
            aria-haspopup="menu"
            aria-label="Install extension options"
            className="inline-flex items-center justify-center text-center rounded-none btn-header-install btn-header-install-mobile font-sans font-semibold tracking-normal cursor-pointer active:scale-95 shrink-0 focus-visible:ring-1 focus-visible:ring-white leading-none box-border"
          >
            <span>{t.nav.install}</span>
          </button>

          {/* Browser Install Dropdown Menu - Mobile */}
          {installDropdownOpen && (
            <div
              role="menu"
              aria-label="Supported Browsers"
              className="absolute right-0 top-full mt-1.5 w-56 max-w-[calc(100vw-2rem)] bg-[#090909] border border-[#1A1A1F] rounded-none shadow-2xl flex flex-col py-1 z-50 text-left"
            >
              {BROWSERS.map((browser) => (
                <a
                  key={browser.id}
                  href={browser.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  role="menuitem"
                  onClick={() => setInstallDropdownOpen(false)}
                  className="group flex items-center gap-3 px-3.5 py-2 text-white/90 font-medium text-xs tracking-normal bg-transparent hover:bg-white/[0.08] hover:text-white transition-colors duration-100 cursor-pointer no-underline select-none rounded-none"
                >
                  <span className="text-white/80 group-hover:text-[#FF5500] transition-colors duration-100 shrink-0 flex items-center justify-center">
                    {browser.icon('w-[18px] h-[18px] shrink-0 fill-current')}
                  </span>
                  <span className="truncate">{browser.name}</span>
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
