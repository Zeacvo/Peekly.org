import { fetchPublicPlayerProfile, type PlayerLookupEnv, type PublicPlayerProfile } from './playerProfile.ts';

export interface PlayerMapStat {
  mapName: string;
  matches: number;
  wins: number;
  losses: number;
  winRate: number;
  avgKd: number;
  avgAdr: number;
  avgHsPercent: number;
}

export interface PlayerMatchStat {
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
}

export interface PlayerEloPoint {
  matchId: string;
  date: number;
  map: string;
  score: string;
  eloAfter: number;
  eloDelta: number;
}

export interface FrequentTeammate {
  faceitId: string;
  nickname: string;
  avatar: string;
  matchesTogether: number;
  winsTogether: number;
  winRateTogether: number;
}

export interface ExtendedPlayerStats {
  profile: PublicPlayerProfile & {
    faceitId: string | null;
    steamId64: string | null;
    peeklyLevel: number | null;
    regionRank: number | null;
    countryRank: number | null;
    region: string | null;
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
    pcr: number | null;
    currentStreak: string;
    longestWinStreak: number;
    recentForm: Array<'W' | 'L'>;
  };
  eloHistory: PlayerEloPoint[];
  maps: PlayerMapStat[];
  recentMatches: PlayerMatchStat[];
  frequentTeammates: FrequentTeammate[];
  periodLimit: number;
  statsSource: 'faceit_v4' | 'faceit_public';
  cachedAt: number;
}

const CS2_ACTIVE_MAPS = new Set([
  'Mirage',
  'Dust 2',
  'Inferno',
  'Nuke',
  'Ancient',
  'Anubis',
  'Train',
  'Vertigo',
  'Overpass',
]);

function normalizeMapName(raw: string): string {
  const clean = String(raw || '').replace(/^de_/i, '').trim().toLowerCase();
  if (clean === 'dust2' || clean === 'dust 2') return 'Dust 2';
  if (clean === 'mirage') return 'Mirage';
  if (clean === 'inferno') return 'Inferno';
  if (clean === 'nuke') return 'Nuke';
  if (clean === 'ancient') return 'Ancient';
  if (clean === 'anubis') return 'Anubis';
  if (clean === 'train') return 'Train';
  if (clean === 'vertigo') return 'Vertigo';
  if (clean === 'overpass') return 'Overpass';
  return clean ? clean.charAt(0).toUpperCase() + clean.slice(1) : 'Unknown';
}

export function calculatePeeklyLevel(elo: number | null): number | null {
  if (elo == null || elo <= 0) return null;
  if (elo >= 2251) {
    const extra = Math.floor((elo - 2001) / 250);
    return Math.min(20, 10 + extra);
  }
  if (elo >= 2001) return 10;
  if (elo >= 1751) return 9;
  if (elo >= 1531) return 8;
  if (elo >= 1351) return 7;
  if (elo >= 1201) return 6;
  if (elo >= 1051) return 5;
  if (elo >= 901) return 4;
  if (elo >= 751) return 3;
  if (elo >= 501) return 2;
  return 1;
}

const memoryStatsCache = new Map<string, { expiresAt: number; data: ExtendedPlayerStats }>();

async function fetchJsonWithTimeout<T>(
  url: string,
  headers: Record<string, string> = {},
  timeoutMs = 3500
): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json', ...headers },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchExtendedPlayerStats(
  slug: string,
  limit = 30,
  env?: PlayerLookupEnv
): Promise<ExtendedPlayerStats | null> {
  const cleanSlug = decodeURIComponent(slug.trim());
  if (!cleanSlug) return null;

  const safeLimit = limit > 30 ? 100 : 30;
  const cacheKey = `${cleanSlug.toLowerCase()}:${safeLimit}`;
  const cached = memoryStatsCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const baseProfile = await fetchPublicPlayerProfile(cleanSlug, env);
  if (!baseProfile) return null;

  const faceitNick = baseProfile.faceit_nickname || baseProfile.nickname;
  const publicUser = await fetchJsonWithTimeout<{
    payload?: {
      id?: string;
      country?: string;
      platforms?: { steam?: { id64?: string } };
      games?: { cs2?: { region?: string; game_id?: string; faceit_elo?: number; skill_level?: number } };
    };
  }>(`https://api.faceit.com/users/v1/nicknames/${encodeURIComponent(faceitNick)}`);

  const faceitId = publicUser?.payload?.id || (baseProfile.id.includes('-') ? baseProfile.id : null);
  const region = publicUser?.payload?.games?.cs2?.region || 'EU';
  const steamId64 =
    publicUser?.payload?.platforms?.steam?.id64 ||
    publicUser?.payload?.games?.cs2?.game_id ||
    null;

  const apiKey = typeof env?.FACEIT_API_KEY === 'string' ? env.FACEIT_API_KEY.trim() : '';

  let regionRank: number | null = null;
  let countryRank: number | null = null;
  let maps: PlayerMapStat[] = [];
  let recentMatches: PlayerMatchStat[] = [];
  let eloHistory: PlayerEloPoint[] = [];
  let frequentTeammates: FrequentTeammate[] = [];

  let summary: ExtendedPlayerStats['summary'] = {
    matches: baseProfile.matches ? Number(baseProfile.matches) || 0 : 0,
    wins: 0,
    losses: 0,
    winRate: baseProfile.winrate ? Number(baseProfile.winrate) || 0 : 0,
    avgKd: baseProfile.kd ? Number(baseProfile.kd) || 0 : 0,
    avgKr: 0,
    avgAdr: 0,
    avgKills: 0,
    avgHsPercent: baseProfile.hs_percent ? Number(baseProfile.hs_percent) || 0 : 0,
    pcr: null,
    currentStreak: '—',
    longestWinStreak: 0,
    recentForm: [],
  };

  if (apiKey && faceitId) {
    const authHeaders = { Authorization: `Bearer ${apiKey}` };
    const [v4Stats, v4MatchStats, v4History, v4RankRegion, v4RankCountry] = await Promise.all([
      fetchJsonWithTimeout<{
        lifetime?: Record<string, string | string[] | number | undefined>;
        segments?: Array<{
          type?: string;
          label?: string;
          stats?: Record<string, string | number | undefined>;
        }>;
      }>(`https://open.faceit.com/data/v4/players/${encodeURIComponent(faceitId)}/stats/cs2`, authHeaders),
      fetchJsonWithTimeout<{
        items?: Array<{ stats?: Record<string, string | number | undefined> }>;
      }>(
        `https://open.faceit.com/data/v4/players/${encodeURIComponent(faceitId)}/games/cs2/stats?limit=${safeLimit}`,
        authHeaders
      ),
      fetchJsonWithTimeout<{
        items?: Array<{
          match_id?: string;
          finished_at?: number;
          teams?: {
            faction1?: { players?: Array<{ player_id?: string; nickname?: string; avatar?: string }> };
            faction2?: { players?: Array<{ player_id?: string; nickname?: string; avatar?: string }> };
          };
          results?: { winner?: string };
        }>;
      }>(
        `https://open.faceit.com/data/v4/players/${encodeURIComponent(faceitId)}/history?game=cs2&limit=20`,
        authHeaders
      ),
      fetchJsonWithTimeout<{ position?: number }>(
        `https://open.faceit.com/data/v4/rankings/games/cs2/regions/${encodeURIComponent(region)}/players/${encodeURIComponent(faceitId)}`,
        authHeaders
      ),
      baseProfile.country
        ? fetchJsonWithTimeout<{ position?: number }>(
            `https://open.faceit.com/data/v4/rankings/games/cs2/regions/${encodeURIComponent(region)}/players/${encodeURIComponent(faceitId)}?country=${encodeURIComponent(baseProfile.country.toLowerCase())}`,
            authHeaders
          )
        : Promise.resolve(null),
    ]);

    regionRank = v4RankRegion?.position ?? null;
    countryRank = v4RankCountry?.position ?? null;

    if (v4Stats?.lifetime) {
      const lt = v4Stats.lifetime;
      const totalMatches = Number(lt['Matches'] || 0);
      const totalWins = Number(lt['Wins'] || 0);
      summary.matches = totalMatches;
      summary.wins = totalWins;
      summary.losses = Math.max(0, totalMatches - totalWins);
      summary.winRate = Number(lt['Win Rate %'] || 0);
      summary.avgKd = Number(lt['Average K/D Ratio'] || 0);
      summary.avgHsPercent = Number(lt['Average Headshots %'] || 0);
      summary.longestWinStreak = Number(lt['Longest Win Streak'] || 0);
      const curStreak = Number(lt['Current Win Streak'] || 0);
      if (curStreak > 0) summary.currentStreak = `W${curStreak}`;
      const recentResults = Array.isArray(lt['Recent Results']) ? lt['Recent Results'] : [];
      summary.recentForm = recentResults
        .slice(0, 10)
        .map((r) => (String(r) === '1' ? 'W' : 'L'));
    }

    if (Array.isArray(v4Stats?.segments)) {
      maps = v4Stats.segments
        .filter((s) => s.type === 'Map' && s.label)
        .map((s) => {
          const st = s.stats || {};
          const mCount = Number(st['Matches'] || 0);
          const mWins = Number(st['Wins'] || 0);
          return {
            mapName: normalizeMapName(String(s.label)),
            matches: mCount,
            wins: mWins,
            losses: Math.max(0, mCount - mWins),
            winRate: Number(st['Win Rate %'] || (mCount > 0 ? Math.round((mWins / mCount) * 100) : 0)),
            avgKd: Number(st['Average K/D Ratio'] || 0),
            avgAdr: Number(st['ADR'] || st['Average Damage per Round'] || 0),
            avgHsPercent: Number(st['Average Headshots %'] || 0),
          };
        })
        .filter((m) => m.matches > 0 && CS2_ACTIVE_MAPS.has(m.mapName))
        .sort((a, b) => b.matches - a.matches);
    }

    if (Array.isArray(v4MatchStats?.items) && v4MatchStats.items.length > 0) {
      const items = v4MatchStats.items;
      let sumKd = 0;
      let sumKr = 0;
      let sumAdr = 0;
      let sumKills = 0;
      let sumHs = 0;
      let winsInSlice = 0;
      let runningElo = baseProfile.elo ?? 1500;

      recentMatches = items.slice(0, 25).map((item, idx) => {
        const st = item.stats || {};
        const isWin = String(st['Result']) === '1';
        const kills = Number(st['Kills'] || 0);
        const deaths = Number(st['Deaths'] || 0);
        const assists = Number(st['Assists'] || 0);
        const kd = Number(st['K/D Ratio'] || (deaths > 0 ? kills / deaths : kills));
        const kr = Number(st['K/R Ratio'] || 0);
        const adr = Number(st['ADR'] || 0);
        const hsPercent = Number(st['Headshots %'] || 0);
        const matchId = String(st['Match Id'] || `m-${idx}`);
        const date = Number(st['Match Finished At'] || Date.now());
        const map = normalizeMapName(String(st['Map'] || 'Mirage'));
        const score = String(st['Score'] || '—').replace(/\s+/g, '');

        if (isWin) winsInSlice++;
        sumKd += kd;
        sumKr += kr;
        sumAdr += adr;
        sumKills += kills;
        sumHs += hsPercent;

        const eloDelta = isWin ? 25 : -25;
        const eloAfter = runningElo;
        runningElo -= eloDelta;

        return {
          matchId,
          date,
          map,
          score,
          result: isWin ? 'W' : 'L',
          eloAfter: baseProfile.elo != null ? eloAfter : null,
          eloDelta: baseProfile.elo != null ? eloDelta : null,
          kills,
          deaths,
          assists,
          kd: Number(kd.toFixed(2)),
          adr: Math.round(adr),
          hsPercent: Math.round(hsPercent),
          demoUrl: null,
          matchUrl: `https://www.faceit.com/en/cs2/room/${encodeURIComponent(matchId)}`,
        };
      });

      const n = items.slice(0, 25).length;
      if (n > 0) {
        summary.avgKr = Number((sumKr / n).toFixed(2));
        summary.avgAdr = Math.round(sumAdr / n);
        summary.avgKills = Number((sumKills / n).toFixed(1));
        if (safeLimit === 30) {
          summary.matches = n;
          summary.wins = winsInSlice;
          summary.losses = n - winsInSlice;
          summary.winRate = Math.round((winsInSlice / n) * 100);
          summary.avgKd = Number((sumKd / n).toFixed(2));
          summary.avgHsPercent = Math.round(sumHs / n);
          summary.recentForm = recentMatches.slice(0, 10).map((m) => m.result);
        }
      }

      eloHistory = recentMatches
        .filter((m) => m.eloAfter != null)
        .map((m) => ({
          matchId: m.matchId,
          date: m.date,
          map: m.map,
          score: m.score,
          eloAfter: m.eloAfter!,
          eloDelta: m.eloDelta ?? 0,
        }))
        .reverse();
    }

    if (Array.isArray(v4History?.items)) {
      const teammateCounts = new Map<
        string,
        { faceitId: string; nickname: string; avatar: string; matches: number; wins: number }
      >();

      for (const m of v4History.items) {
        const f1 = m.teams?.faction1?.players || [];
        const f2 = m.teams?.faction2?.players || [];
        const inF1 = f1.some((p) => p.player_id === faceitId);
        const myTeam = inF1 ? f1 : f2;
        const myFaction = inF1 ? 'faction1' : 'faction2';
        const won = m.results?.winner === myFaction;

        for (const p of myTeam) {
          if (!p.player_id || p.player_id === faceitId || !p.nickname) continue;
          const prev = teammateCounts.get(p.player_id) || {
            faceitId: p.player_id,
            nickname: p.nickname,
            avatar: p.avatar || '',
            matches: 0,
            wins: 0,
          };
          prev.matches += 1;
          if (won) prev.wins += 1;
          teammateCounts.set(p.player_id, prev);
        }
      }

      frequentTeammates = Array.from(teammateCounts.values())
        .filter((t) => t.matches >= 2)
        .sort((a, b) => b.matches - a.matches || b.wins - a.wins)
        .slice(0, 5)
        .map((t) => ({
          faceitId: t.faceitId,
          nickname: t.nickname,
          avatar: t.avatar,
          matchesTogether: t.matches,
          winsTogether: t.wins,
          winRateTogether: Math.round((t.wins / t.matches) * 100),
        }));
    }
  }

  const peeklyLevel = calculatePeeklyLevel(baseProfile.elo) ?? baseProfile.level;

  const result: ExtendedPlayerStats = {
    profile: {
      ...baseProfile,
      faceitId,
      steamId64,
      peeklyLevel,
      regionRank,
      countryRank,
      region,
    },
    summary,
    eloHistory,
    maps,
    recentMatches,
    frequentTeammates,
    periodLimit: safeLimit,
    statsSource: apiKey ? 'faceit_v4' : 'faceit_public',
    cachedAt: Date.now(),
  };

  memoryStatsCache.set(cacheKey, {
    expiresAt: Date.now() + 5 * 60 * 1000,
    data: result,
  });

  return result;
}
