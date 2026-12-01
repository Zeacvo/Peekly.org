import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ExternalLink,
  Loader2,
  Settings,
  Share2,
  Users,
} from 'lucide-react';
import type { Language } from '../translations';
import { profileStatsTranslations } from '../data/profileStatsTranslations';
import { DefaultUserAvatar } from '../components/DefaultUserAvatar';
import { FaceitLogo } from '../components/AuthModal';

interface ProfilePageProps {
  currentLang?: Language;
  onGoHome?: () => void;
  onOpenSettings?: () => void;
  onOpenPlayer?: (nickname: string) => void;
}

interface ExtendedStatsResponse {
  ok?: boolean;
  profile: {
    id: string;
    guid: string;
    nickname: string;
    avatar: string;
    country: string | null;
    elo: number | null;
    level: number | null;
    peeklyLevel: number | null;
    faceitId: string | null;
    steamId64: string | null;
    regionRank: number | null;
    countryRank: number | null;
    region: string | null;
    role: string;
    plan: string;
    isPro?: boolean;
    isLifetime?: boolean;
    faceit_connected: boolean;
    faceit_nickname: string | null;
    created_at: string | number | null;
    is_peekly_user: boolean;
  };
  summary: {
    matches: number;
    wins: number;
    losses: number;
    winRate: number;
    avgKd: number;
    avgKr: number;
    avgAdr: number;
    avgKills: number;
    avgHsPercent: number;
    currentStreak: string;
    longestWinStreak: number;
    recentForm: Array<'W' | 'L'>;
  };
  eloHistory: Array<{
    matchId: string;
    date: number;
    map: string;
    score: string;
    eloAfter: number;
    eloDelta: number;
  }>;
  maps: Array<{
    mapName: string;
    matches: number;
    wins: number;
    losses: number;
    winRate: number;
    avgKd: number;
    avgAdr: number;
    avgHsPercent: number;
  }>;
  recentMatches: Array<{
    matchId: string;
    date: number;
    map: string;
    score: string;
    result: 'W' | 'L';
    eloAfter: number | null;
    eloDelta: number | null;
    kills: number;
    deaths: number;
    assists: number;
    kd: number;
    adr: number;
    hsPercent: number;
    demoUrl: string | null;
    matchUrl: string;
  }>;
  frequentTeammates: Array<{
    faceitId: string;
    nickname: string;
    avatar: string;
    matchesTogether: number;
    winsTogether: number;
    winRateTogether: number;
  }>;
  periodLimit: number;
  statsSource: 'faceit_v4' | 'faceit_public';
}

const LEVEL_THRESHOLDS: Array<[number, number]> = [
  [1, 100],
  [2, 501],
  [3, 751],
  [4, 901],
  [5, 1051],
  [6, 1201],
  [7, 1351],
  [8, 1531],
  [9, 1751],
  [10, 2001],
];

function getNextLevelProgress(elo: number | null, level: number | null): {
  progress: number;
  nextElo: number | null;
} {
  if (!elo || !level) return { progress: 0, nextElo: null };
  if (level >= 10) {
    const base = 2001 + (level - 10) * 250;
    const next = base + 250;
    const progress = Math.max(0, Math.min(100, Math.round(((elo - base) / 250) * 100)));
    return { progress, nextElo: level < 20 ? next : null };
  }
  const currentThreshold = LEVEL_THRESHOLDS[level - 1]?.[1] ?? 100;
  const nextThreshold = LEVEL_THRESHOLDS[level]?.[1] ?? 2001;
  const span = Math.max(1, nextThreshold - currentThreshold);
  const progress = Math.max(0, Math.min(100, Math.round(((elo - currentThreshold) / span) * 100)));
  return { progress, nextElo: nextThreshold };
}

function getSlugFromLocation(): string {
  if (typeof window === 'undefined') return '';
  const path = window.location.pathname;
  const idMatch = path.match(/^\/id\/([^/?#]+)/) || path.match(/^\/profile\/([^/?#]+)/);
  if (idMatch) return decodeURIComponent(idMatch[1]);
  const params = new URLSearchParams(window.location.search);
  return params.get('id') || params.get('userId') || params.get('guid') || '';
}

function getViewerAuth(): { nickname?: string; isPro?: boolean } | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem('peekly_user') || localStorage.getItem('peekly_auth');
    if (raw) return JSON.parse(raw);
  } catch {}
  return null;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({
  currentLang = 'en',
  onGoHome,
  onOpenSettings,
  onOpenPlayer,
}) => {
  const t = profileStatsTranslations[currentLang] || profileStatsTranslations.en;

  const [slug, setSlug] = useState<string>(() => getSlugFromLocation());
  const [periodLimit, setPeriodLimit] = useState<30 | 100>(30);
  const [data, setData] = useState<ExtendedStatsResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [notFound, setNotFound] = useState<boolean>(false);
  const [avatarError, setAvatarError] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [mapSortBy, setMapSortBy] = useState<'matches' | 'winRate'>('matches');
  const [hoveredPointIdx, setHoveredPointIdx] = useState<number | null>(null);

  const viewer = useMemo(() => getViewerAuth(), []);

  useEffect(() => {
    const syncSlug = () => {
      const next = getSlugFromLocation();
      if (next) setSlug(next);
    };
    window.addEventListener('popstate', syncSlug);
    window.addEventListener('peekly:navigate', syncSlug);
    return () => {
      window.removeEventListener('popstate', syncSlug);
      window.removeEventListener('peekly:navigate', syncSlug);
    };
  }, []);

  useEffect(() => {
    if (!slug) {
      setNotFound(true);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setNotFound(false);
    setAvatarError(false);

    fetch(`/api/player/${encodeURIComponent(slug)}/stats?limit=${periodLimit}`)
      .then(async (res) => {
        if (!res.ok) throw new Error('Not found');
        return (await res.json()) as ExtendedStatsResponse;
      })
      .then((json) => {
        if (cancelled) return;
        if (json?.profile) {
          setData(json);
        } else {
          setNotFound(true);
        }
      })
      .catch(() => {
        if (!cancelled) setNotFound(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug, periodLimit]);

  const sortedMaps = useMemo(() => {
    if (!data?.maps) return [];
    return [...data.maps].sort((a, b) =>
      mapSortBy === 'winRate' ? b.winRate - a.winRate || b.matches - a.matches : b.matches - a.matches
    );
  }, [data?.maps, mapSortBy]);

  const { bestMapName, worstMapName } = useMemo(() => {
    if (!data?.maps || data.maps.length < 2) return { bestMapName: null, worstMapName: null };
    const eligible = data.maps.filter((m) => m.matches >= 3);
    const pool = eligible.length >= 2 ? eligible : data.maps;
    const byWr = [...pool].sort((a, b) => b.winRate - a.winRate);
    return {
      bestMapName: byWr[0]?.mapName || null,
      worstMapName: byWr[byWr.length - 1]?.mapName || null,
    };
  }, [data?.maps]);

  const handleShare = async () => {
    if (!data?.profile?.nickname) return;
    const url = `${window.location.origin}/id/${encodeURIComponent(data.profile.nickname)}/`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {}
  };

  if (loading) {
    return (
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 pt-36 text-center text-white">
        <Loader2 className="w-8 h-8 mx-auto animate-spin text-white mb-4" />
        <p className="text-xs font-mono text-[#8E8E93]">{t.loading}</p>
      </div>
    );
  }

  if (notFound || !data) {
    return (
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 pt-36 text-center text-white">
        <AlertTriangle className="w-10 h-10 mx-auto text-white mb-4" />
        <h2 className="text-xl font-bold mb-6">{t.notFound}</h2>
        <button
          type="button"
          onClick={onGoHome}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-white text-black text-xs font-semibold hover:bg-[#FF5500] transition-colors rounded-none cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t.backHome}</span>
        </button>
      </div>
    );
  }

  const { profile, summary, eloHistory, recentMatches, frequentTeammates } = data;
  const isProProfile = Boolean(profile.isPro || String(profile.plan || '').toLowerCase() === 'pro');
  const isOwnProfile = Boolean(
    viewer?.nickname && viewer.nickname.toLowerCase() === profile.nickname.toLowerCase()
  );
  const displayLevel = profile.peeklyLevel ?? profile.level;
  const { progress: levelProgress, nextElo } = getNextLevelProgress(profile.elo, displayLevel);
  const faceitUrl = `https://www.faceit.com/en/players/${encodeURIComponent(
    profile.faceit_nickname || profile.nickname
  )}`;
  const steamUrl = profile.steamId64
    ? `https://steamcommunity.com/profiles/${encodeURIComponent(profile.steamId64)}`
    : null;

  return (
    <div className="w-full bg-[#000000] text-white pt-28 pb-16">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* ========================================================= */}
        {/* 1. PLAYER HERO HEADER */}
        {/* ========================================================= */}
        <section
          className={`bg-[#090909] border p-6 sm:p-8 rounded-none ${
            isProProfile ? 'border-[#FF5500]/70' : 'border-white/10'
          }`}
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            {/* Left: Avatar + Nickname + Badges + External Links */}
            <div className="flex items-start sm:items-center gap-5">
              <div className="w-20 h-20 sm:w-24 sm:h-24 bg-[#000000] border border-white/10 shrink-0 overflow-hidden flex items-center justify-center rounded-none">
                {profile.avatar && !avatarError ? (
                  <img
                    src={profile.avatar}
                    alt={profile.nickname}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarError(true)}
                  />
                ) : (
                  <DefaultUserAvatar size={48} className="w-12 h-12 text-white" />
                )}
              </div>

              <div className="min-w-0 flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-2xl sm:text-3xl font-bold font-mono text-white tracking-tight truncate">
                    {profile.nickname}
                  </h1>
                  {profile.country && (
                    <span className="px-2 py-0.5 bg-[#000000] border border-white/10 text-[11px] font-mono font-bold text-white rounded-none">
                      {profile.country.toUpperCase()}
                    </span>
                  )}
                  {isProProfile && (
                    <span className="px-2 py-0.5 bg-[#FF5500] text-black text-[11px] font-mono font-bold rounded-none">
                      PEEKLY PRO
                    </span>
                  )}
                  {profile.is_peekly_user && !isProProfile && (
                    <span className="px-2 py-0.5 bg-[#000000] border border-white/20 text-white text-[11px] font-mono rounded-none">
                      {t.verifiedPeekly}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={faceitUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-8 px-3 bg-[#000000] border border-white/10 hover:border-[#FF5500] text-xs font-mono text-[#8E8E93] hover:text-white inline-flex items-center gap-1.5 transition-colors rounded-none no-underline"
                  >
                    <FaceitLogo className="w-3.5 h-3.5 text-[#FF5500]" />
                    <span>FACEIT</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  {steamUrl && (
                    <a
                      href={steamUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-8 px-3 bg-[#000000] border border-white/10 hover:border-white/30 text-xs font-mono text-[#8E8E93] hover:text-white inline-flex items-center gap-1.5 transition-colors rounded-none no-underline"
                    >
                      <span>Steam</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={handleShare}
                    className="h-8 px-3 bg-[#000000] border border-white/10 hover:border-[#FF5500] text-xs font-mono text-[#8E8E93] hover:text-white inline-flex items-center gap-1.5 transition-colors rounded-none cursor-pointer"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#FF5500]" />
                        <span className="text-white">{t.linkCopied}</span>
                      </>
                    ) : (
                      <>
                        <Share2 className="w-3.5 h-3.5" />
                        <span>{t.shareProfile}</span>
                      </>
                    )}
                  </button>
                  {isOwnProfile && onOpenSettings && (
                    <button
                      type="button"
                      onClick={onOpenSettings}
                      className="h-8 px-3 bg-white text-black hover:bg-[#FF5500] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors rounded-none cursor-pointer"
                    >
                      <Settings className="w-3.5 h-3.5" />
                      <span>{t.accountSettings}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Right: Level Badge + ELO + Progress Bar + Region/Country Rank */}
            <div className="flex items-center gap-4 bg-[#000000] border border-white/10 p-4 rounded-none shrink-0">
              <div
                className={`w-16 h-16 flex flex-col items-center justify-center border-2 rounded-none ${
                  (displayLevel ?? 0) >= 8 ? 'border-[#FF5500] text-[#FF5500]' : 'border-white/30 text-white'
                }`}
              >
                <span className="text-[9px] font-mono text-[#8E8E93]">LVL</span>
                <span className="text-2xl font-bold font-mono leading-none mt-0.5">
                  {displayLevel ?? '—'}
                </span>
              </div>

              <div className="min-w-[160px] flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-2xl font-bold font-mono text-white leading-none">
                    {profile.elo != null ? profile.elo.toLocaleString() : '—'}
                  </span>
                  <span className="text-[11px] font-mono text-[#8E8E93]">ELO</span>
                </div>

                {nextElo && (
                  <div>
                    <div className="w-full h-1.5 bg-[#090909] border border-white/10 overflow-hidden">
                      <div
                        className="h-full bg-[#FF5500]"
                        style={{ width: `${levelProgress}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[10px] font-mono text-[#8E8E93] mt-1">
                      <span>{t.nextLevel}</span>
                      <span>{nextElo}</span>
                    </div>
                  </div>
                )}

                {(profile.regionRank || profile.countryRank) && (
                  <div className="flex items-center gap-3 text-[11px] font-mono text-[#8E8E93]">
                    {profile.regionRank && (
                      <span>
                        {profile.region || 'EU'} #{profile.regionRank.toLocaleString()}
                      </span>
                    )}
                    {profile.countryRank && profile.country && (
                      <span>
                        {profile.country.toUpperCase()} #{profile.countryRank.toLocaleString()}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* ========================================================= */}
        {/* 2. KPI GRID & RECENT FORM */}
        {/* ========================================================= */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {/* Period Switcher */}
            <div className="inline-flex items-center bg-[#090909] border border-white/10 p-1 rounded-none self-start">
              <button
                type="button"
                onClick={() => setPeriodLimit(30)}
                className={`px-3.5 py-1.5 text-xs font-mono transition-colors rounded-none cursor-pointer ${
                  periodLimit === 30 ? 'bg-white text-black font-bold' : 'text-[#8E8E93] hover:text-white'
                }`}
              >
                {t.last30}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!viewer?.isPro && !isProProfile) {
                    window.location.href = '/pro';
                  } else {
                    setPeriodLimit(100);
                  }
                }}
                className={`px-3.5 py-1.5 text-xs font-mono transition-colors rounded-none cursor-pointer ${
                  periodLimit === 100 ? 'bg-[#FF5500] text-black font-bold' : 'text-[#8E8E93] hover:text-[#FF5500]'
                }`}
              >
                {t.allTimePro}
              </button>
            </div>

            {/* Recent Form Strip */}
            <div className="flex items-center gap-3 bg-[#090909] border border-white/10 px-3.5 py-2 rounded-none">
              <span className="text-[11px] font-mono text-[#8E8E93]">{t.recentForm}:</span>
              <div className="flex items-center gap-1">
                {summary.recentForm.length > 0 ? (
                  summary.recentForm.map((res, i) => (
                    <span
                      key={i}
                      className={`w-5 h-5 flex items-center justify-center text-[10px] font-mono font-bold rounded-none ${
                        res === 'W'
                          ? 'bg-emerald-500/20 border border-emerald-500/60 text-emerald-300'
                          : 'bg-red-500/20 border border-red-500/60 text-red-300'
                      }`}
                    >
                      {res}
                    </span>
                  ))
                ) : (
                  <span className="text-xs font-mono text-[#8E8E93]">—</span>
                )}
              </div>
              <span className="text-[11px] font-mono text-[#8E8E93] pl-2 border-l border-white/10">
                {t.streak}: <strong className="text-white">{summary.currentStreak}</strong>
              </span>
            </div>
          </div>

          {/* 6 KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: t.winRate, value: summary.matches > 0 ? `${summary.winRate}%` : '—' },
              { label: t.kdRatio, value: summary.avgKd > 0 ? summary.avgKd.toFixed(2) : '—' },
              { label: t.adr, value: summary.avgAdr > 0 ? String(summary.avgAdr) : '—' },
              { label: t.avgKills, value: summary.avgKills > 0 ? String(summary.avgKills) : '—' },
              { label: t.headshots, value: summary.avgHsPercent > 0 ? `${summary.avgHsPercent}%` : '—' },
              {
                label: t.matchesWL,
                value: summary.matches > 0 ? `${summary.matches} (${summary.wins}/${summary.losses})` : '—',
              },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="bg-[#090909] border border-white/10 hover:border-white/30 transition-colors p-4 rounded-none"
              >
                <div className="text-[11px] font-mono text-[#8E8E93] mb-1.5">{kpi.label}</div>
                <div className="text-xl font-bold font-mono text-white leading-none">{kpi.value}</div>
              </div>
            ))}
          </div>
        </section>

        {/* ========================================================= */}
        {/* 3. ELO PROGRESSION CHART */}
        {/* ========================================================= */}
        <section className="bg-[#090909] border border-white/10 p-5 sm:p-6 rounded-none">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold font-mono text-white">{t.eloProgression}</h2>
            {hoveredPointIdx !== null && eloHistory[hoveredPointIdx] && (
              <div className="text-xs font-mono text-white bg-[#000000] border border-white/20 px-3 py-1">
                {new Date(eloHistory[hoveredPointIdx].date).toLocaleDateString()} ·{' '}
                {eloHistory[hoveredPointIdx].map} ({eloHistory[hoveredPointIdx].score}) ·{' '}
                <span className="text-[#FF5500] font-bold">
                  {eloHistory[hoveredPointIdx].eloAfter} ELO (
                  {eloHistory[hoveredPointIdx].eloDelta >= 0 ? '+' : ''}
                  {eloHistory[hoveredPointIdx].eloDelta})
                </span>
              </div>
            )}
          </div>

          {eloHistory.length >= 2 ? (
            (() => {
              const W = 1000;
              const H = 200;
              const padX = 24;
              const padY = 20;
              const minElo = Math.min(...eloHistory.map((p) => p.eloAfter)) - 20;
              const maxElo = Math.max(...eloHistory.map((p) => p.eloAfter)) + 20;
              const range = Math.max(1, maxElo - minElo);

              const points = eloHistory.map((p, i) => {
                const x = padX + (i / Math.max(1, eloHistory.length - 1)) * (W - padX * 2);
                const y = H - padY - ((p.eloAfter - minElo) / range) * (H - padY * 2);
                return { x, y, ...p };
              });
              const polyline = points.map((p) => `${p.x},${p.y}`).join(' ');

              return (
                <div className="w-full overflow-hidden">
                  <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-48 overflow-visible">
                    {[0.25, 0.5, 0.75].map((ratio) => {
                      const y = padY + ratio * (H - padY * 2);
                      return (
                        <line
                          key={ratio}
                          x1={padX}
                          y1={y}
                          x2={W - padX}
                          y2={y}
                          stroke="rgba(255,255,255,0.08)"
                          strokeDasharray="4 4"
                        />
                      );
                    })}
                    <polyline
                      fill="none"
                      stroke="#FF5500"
                      strokeWidth="2.5"
                      points={polyline}
                    />
                    {points.map((pt, idx) => (
                      <circle
                        key={pt.matchId}
                        cx={pt.x}
                        cy={pt.y}
                        r={hoveredPointIdx === idx ? 6 : 3.5}
                        fill={hoveredPointIdx === idx ? '#FFFFFF' : '#FF5500'}
                        stroke="#000000"
                        strokeWidth="1.5"
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredPointIdx(idx)}
                        onMouseLeave={() => setHoveredPointIdx(null)}
                      />
                    ))}
                  </svg>
                </div>
              );
            })()
          ) : (
            <div className="py-10 text-center text-xs font-mono text-[#8E8E93] border border-dashed border-white/10">
              {t.noDetailedStats}
            </div>
          )}
        </section>

        {/* ========================================================= */}
        {/* 4. MAP POOL STATISTICS */}
        {/* ========================================================= */}
        <section className="bg-[#090909] border border-white/10 p-5 sm:p-6 rounded-none">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="text-sm font-bold font-mono text-white">{t.mapPoolStats}</h2>
            <div className="inline-flex border border-white/10 bg-[#000000]">
              <button
                type="button"
                onClick={() => setMapSortBy('matches')}
                className={`px-3 py-1 text-[11px] font-mono cursor-pointer ${
                  mapSortBy === 'matches' ? 'bg-white text-black font-bold' : 'text-[#8E8E93] hover:text-white'
                }`}
              >
                {t.sortByMatches}
              </button>
              <button
                type="button"
                onClick={() => setMapSortBy('winRate')}
                className={`px-3 py-1 text-[11px] font-mono cursor-pointer ${
                  mapSortBy === 'winRate' ? 'bg-white text-black font-bold' : 'text-[#8E8E93] hover:text-white'
                }`}
              >
                {t.sortByWinRate}
              </button>
            </div>
          </div>

          {sortedMaps.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse font-mono text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-[#8E8E93]">
                    <th className="py-2.5 pr-4 font-normal">{t.colMap}</th>
                    <th className="py-2.5 px-4 font-normal">{t.colMatches}</th>
                    <th className="py-2.5 px-4 font-normal min-w-[160px]">{t.colWinRate}</th>
                    <th className="py-2.5 px-4 font-normal">{t.colKd}</th>
                    <th className="py-2.5 px-4 font-normal">{t.colAdr}</th>
                    <th className="py-2.5 pl-4 font-normal">{t.colHs}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {sortedMaps.map((m) => {
                    const isBest = m.mapName === bestMapName;
                    const isWorst = m.mapName === worstMapName;
                    return (
                      <tr
                        key={m.mapName}
                        className={`hover:bg-white/[0.03] ${
                          isBest ? 'bg-emerald-500/[0.05]' : isWorst ? 'bg-red-500/[0.05]' : ''
                        }`}
                      >
                        <td className="py-3 pr-4 font-bold text-white">{m.mapName}</td>
                        <td className="py-3 px-4 text-[#8E8E93]">
                          {m.matches} ({m.wins}W / {m.losses}L)
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`w-10 font-bold ${
                                isBest ? 'text-emerald-400' : isWorst ? 'text-red-400' : 'text-white'
                              }`}
                            >
                              {m.winRate}%
                            </span>
                            <div className="flex-1 h-1.5 bg-[#000000] border border-white/10">
                              <div
                                className={`h-full ${
                                  isBest ? 'bg-emerald-400' : isWorst ? 'bg-red-400' : 'bg-[#FF5500]'
                                }`}
                                style={{ width: `${Math.min(100, m.winRate)}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-white">{m.avgKd.toFixed(2)}</td>
                        <td className="py-3 px-4 text-white">{m.avgAdr || '—'}</td>
                        <td className="py-3 pl-4 text-white">{m.avgHsPercent}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-8 text-center text-xs font-mono text-[#8E8E93] border border-dashed border-white/10">
              {t.noDetailedStats}
            </div>
          )}
        </section>

        {/* ========================================================= */}
        {/* 5. MATCH HISTORY (70%) + FREQUENT TEAMMATES (30%) */}
        {/* ========================================================= */}
        <section className="grid grid-cols-1 lg:grid-cols-10 gap-6 items-start">
          {/* Match History (70%) */}
          <div className="lg:col-span-7 bg-[#090909] border border-white/10 p-5 sm:p-6 rounded-none">
            <h2 className="text-sm font-bold font-mono text-white mb-4">{t.matchHistory}</h2>
            {recentMatches.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse font-mono text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-[#8E8E93]">
                      <th className="py-2.5 pr-3 font-normal">{t.colDate}</th>
                      <th className="py-2.5 px-3 font-normal">{t.colMap}</th>
                      <th className="py-2.5 px-3 font-normal">{t.colResult}</th>
                      <th className="py-2.5 px-3 font-normal">{t.colElo}</th>
                      <th className="py-2.5 px-3 font-normal">{t.colKda}</th>
                      <th className="py-2.5 px-3 font-normal">{t.colKd}</th>
                      <th className="py-2.5 px-3 font-normal">{t.colAdr}</th>
                      <th className="py-2.5 pl-3 font-normal text-right" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {recentMatches.slice(0, 20).map((m) => (
                      <tr key={m.matchId} className="hover:bg-white/[0.03]">
                        <td className="py-2.5 pr-3 text-[#8E8E93] whitespace-nowrap">
                          {new Date(m.date).toLocaleDateString()}
                        </td>
                        <td className="py-2.5 px-3 text-white font-semibold">{m.map}</td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={`inline-block px-1.5 py-0.5 mr-1.5 text-[10px] font-bold ${
                              m.result === 'W'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-red-500/20 text-red-300'
                            }`}
                          >
                            {m.result}
                          </span>
                          <span className="text-white">{m.score}</span>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap text-white">
                          {m.eloAfter ?? '—'}
                          {m.eloDelta != null && (
                            <span
                              className={`ml-1.5 text-[10px] ${
                                m.eloDelta >= 0 ? 'text-emerald-400' : 'text-red-400'
                              }`}
                            >
                              {m.eloDelta >= 0 ? `+${m.eloDelta}` : m.eloDelta}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-white whitespace-nowrap">
                          {m.kills}/{m.deaths}/{m.assists}
                        </td>
                        <td className="py-2.5 px-3 text-white">{m.kd.toFixed(2)}</td>
                        <td className="py-2.5 px-3 text-white">{m.adr || '—'}</td>
                        <td className="py-2.5 pl-3 text-right">
                          <a
                            href={m.matchUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#8E8E93] hover:text-[#FF5500] inline-flex items-center"
                            title="Open matchroom"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-8 text-center text-xs font-mono text-[#8E8E93] border border-dashed border-white/10">
                {t.noDetailedStats}
              </div>
            )}
          </div>

          {/* Frequent Teammates (30%) */}
          <div className="lg:col-span-3 bg-[#090909] border border-white/10 p-5 sm:p-6 rounded-none">
            <div className="flex items-center gap-2 mb-4">
              <Users className="w-4 h-4 text-[#FF5500]" />
              <h2 className="text-sm font-bold font-mono text-white">{t.frequentTeammates}</h2>
            </div>

            {frequentTeammates.length > 0 ? (
              <div className="space-y-2.5">
                {frequentTeammates.map((tm) => (
                  <a
                    key={tm.faceitId}
                    href={`/id/${encodeURIComponent(tm.nickname)}/`}
                    onClick={(e) => {
                      if (onOpenPlayer) {
                        e.preventDefault();
                        onOpenPlayer(tm.nickname);
                      }
                    }}
                    className="flex items-center justify-between p-3 bg-[#000000] border border-white/10 hover:border-[#FF5500] transition-colors rounded-none no-underline"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 bg-[#090909] border border-white/10 shrink-0 overflow-hidden flex items-center justify-center">
                        {tm.avatar ? (
                          <img
                            src={tm.avatar}
                            alt={tm.nickname}
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <DefaultUserAvatar size={16} className="w-4 h-4 text-white" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-mono font-bold text-white truncate">
                          {tm.nickname}
                        </div>
                        <div className="text-[10px] font-mono text-[#8E8E93]">
                          {tm.matchesTogether} {t.together}
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-mono font-bold text-[#FF5500] shrink-0">
                      {tm.winRateTogether}%
                    </span>
                  </a>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center text-xs font-mono text-[#8E8E93] border border-dashed border-white/10">
                {t.noTeammates}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
