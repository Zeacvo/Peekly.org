import { calculateFaceitLevel, getPlayerById, type PlayerUser } from '../storage/usersDb.ts';
import { ensureAuthSchema, type D1Database } from './auth.ts';

export interface PublicPlayerProfile {
  id: string;
  guid: string;
  nickname: string;
  avatar: string;
  country: string | null;
  elo: number | null;
  level: number | null;
  kd: string | null;
  winrate: string | null;
  matches: string | null;
  hs_percent: string | null;
  role: string;
  plan: string;
  isPro?: boolean;
  isLifetime?: boolean;
  proExpiresAt?: number | null;
  faceit_connected: boolean;
  faceit_nickname: string | null;
  created_at: string | number | null;
  is_peekly_user: boolean;
}

export interface PlayerLookupEnv {
  DB?: D1Database;
  FACEIT_API_KEY?: string;
  [key: string]: unknown;
}

interface FaceitNicknamePayload {
  payload?: {
    id?: string;
    nickname?: string;
    avatar?: string;
    country?: string;
    games?: {
      cs2?: { faceit_elo?: number; skill_level?: number };
      csgo?: { faceit_elo?: number; skill_level?: number };
    };
  };
}

interface FaceitStatsV4Response {
  lifetime?: Record<string, string | number | undefined>;
}

async function fetchWithTimeout(url: string, init: RequestInit = {}, timeoutMs = 2500): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchLiveFaceitPlayer(nickname: string): Promise<{
  faceitId: string | null;
  nickname: string | null;
  avatar: string | null;
  country: string | null;
  elo: number | null;
  level: number | null;
} | null> {
  try {
    const res = await fetchWithTimeout(
      `https://api.faceit.com/users/v1/nicknames/${encodeURIComponent(nickname)}`,
      { headers: { Accept: 'application/json' } },
      2500
    );
    if (!res.ok) return null;
    const data = (await res.json()) as FaceitNicknamePayload;
    const p = data?.payload;
    if (!p || !p.id) return null;

    const cs2 = p.games?.cs2;
    const csgo = p.games?.csgo;
    const rawElo = cs2?.faceit_elo ?? csgo?.faceit_elo ?? null;
    const rawLevel = cs2?.skill_level ?? csgo?.skill_level ?? null;

    const elo = rawElo != null ? Number(rawElo) : null;
    const level =
      rawLevel != null
        ? Number(rawLevel)
        : elo != null
          ? calculateFaceitLevel(elo)
          : null;

    return {
      faceitId: p.id,
      nickname: p.nickname || nickname,
      avatar: p.avatar || null,
      country: p.country ? String(p.country).toUpperCase() : null,
      elo,
      level,
    };
  } catch {
    return null;
  }
}

async function fetchFaceitCs2Stats(
  faceitId: string,
  apiKey?: string
): Promise<{
  kd: string | null;
  winrate: string | null;
  matches: string | null;
  hs_percent: string | null;
}> {
  if (!apiKey || !faceitId) {
    return { kd: null, winrate: null, matches: null, hs_percent: null };
  }
  try {
    const res = await fetchWithTimeout(
      `https://open.faceit.com/data/v4/players/${encodeURIComponent(faceitId)}/stats/cs2`,
      {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
      },
      2500
    );
    if (!res.ok) {
      return { kd: null, winrate: null, matches: null, hs_percent: null };
    }
    const data = (await res.json()) as FaceitStatsV4Response;
    const lt = data?.lifetime || {};
    const rawKd = lt['Average K/D Ratio'];
    const rawWr = lt['Win Rate %'];
    const rawMatches = lt['Matches'];
    const rawHs = lt['Average Headshots %'];

    return {
      kd: rawKd != null ? String(rawKd) : null,
      winrate: rawWr != null ? String(rawWr) : null,
      matches: rawMatches != null ? String(rawMatches) : null,
      hs_percent: rawHs != null ? String(rawHs) : null,
    };
  } catch {
    return { kd: null, winrate: null, matches: null, hs_percent: null };
  }
}

export async function fetchPublicPlayerProfile(
  slug: string,
  env?: PlayerLookupEnv
): Promise<PublicPlayerProfile | null> {
  const target = decodeURIComponent(slug.trim());
  if (!target) return null;

  const db = env?.DB;
  if (db) {
    try {
      await ensureAuthSchema(db);
    } catch {}
  }

  let dbUser: {
    id: string;
    nickname: string;
    email: string;
    role: string;
    created_at: number;
    avatar_url?: string | null;
    country?: string | null;
    level?: number | null;
    elo?: number | null;
    faceit_id?: string | null;
    faceit_nickname?: string | null;
    plan?: string | null;
    is_lifetime?: number | null;
    pro_expires_at?: number | null;
  } | null = null;

  if (db) {
    try {
      dbUser = await db
        .prepare(
          `SELECT id, nickname, email, role, created_at, avatar_url, country, level, elo, faceit_id, faceit_nickname, plan, is_lifetime, pro_expires_at
           FROM users
           WHERE LOWER(nickname) = LOWER(?) OR LOWER(faceit_nickname) = LOWER(?) OR LOWER(id) = LOWER(?)`
        )
        .bind(target, target, target)
        .first();
    } catch (err) {
      console.warn('[D1] Public profile query error:', err);
    }
  }

  let fallbackPlayer: PlayerUser | null = null;
  if (!dbUser && !db) {
    fallbackPlayer = await getPlayerById(env, target);
  } else if (!dbUser && target.toLowerCase() === 'zeacvo') {
    // Allow fallback for initial owner if not yet in D1
    fallbackPlayer = await getPlayerById(env, target);
  }

  const baseNick = dbUser?.faceit_nickname || dbUser?.nickname || fallbackPlayer?.nickname || target;
  const liveFaceit = await fetchLiveFaceitPlayer(baseNick);

  if (!dbUser && !fallbackPlayer && !liveFaceit) {
    return null;
  }

  const faceitId = dbUser?.faceit_id || liveFaceit?.faceitId || null;
  const apiKey = typeof env?.FACEIT_API_KEY === 'string' ? env.FACEIT_API_KEY : undefined;
  const stats = faceitId ? await fetchFaceitCs2Stats(faceitId, apiKey) : { kd: null, winrate: null, matches: null, hs_percent: null };

  if (dbUser) {
    const isOwner =
      dbUser.nickname.toLowerCase() === 'zeacvo' ||
      dbUser.nickname.toLowerCase() === 'zeacvo123' ||
      dbUser.email.toLowerCase() === 'zeacvo@icloud.com' ||
      dbUser.role?.toUpperCase() === 'OWNER' ||
      dbUser.role?.toUpperCase() === 'CEO';

    const elo = liveFaceit?.elo ?? (dbUser.elo || null);
    const level = liveFaceit?.level ?? (dbUser.level || (elo ? calculateFaceitLevel(elo) : null));
    const avatar = dbUser.avatar_url || liveFaceit?.avatar || '';
    const country = dbUser.country || liveFaceit?.country || null;

    const isLifetime = Number(dbUser.is_lifetime || 0) === 1;
    const proExpiresAt = dbUser.pro_expires_at != null ? Number(dbUser.pro_expires_at) : null;
    const rawPlan = String(dbUser.plan || 'free').toLowerCase();
    const isPro = isLifetime || (rawPlan === 'pro' && (proExpiresAt == null || proExpiresAt >= Date.now()));

    return {
      id: dbUser.id,
      guid: dbUser.id,
      nickname: dbUser.nickname,
      avatar,
      country,
      elo,
      level,
      kd: stats.kd,
      winrate: stats.winrate,
      matches: stats.matches,
      hs_percent: stats.hs_percent,
      role: isOwner ? 'OWNER' : dbUser.role || 'USER',
      plan: isPro ? 'pro' : 'free',
      isPro,
      isLifetime,
      proExpiresAt: isPro ? proExpiresAt : null,
      faceit_connected: Boolean(dbUser.faceit_id || dbUser.faceit_nickname || liveFaceit || (elo && elo > 0)),
      faceit_nickname: dbUser.faceit_nickname || liveFaceit?.nickname || dbUser.nickname,
      created_at: dbUser.created_at,
      is_peekly_user: true,
    };
  }

  if (fallbackPlayer) {
    const isOwner =
      fallbackPlayer.nickname.toLowerCase() === 'zeacvo' ||
      fallbackPlayer.email.toLowerCase() === 'zeacvo@icloud.com' ||
      fallbackPlayer.role?.toUpperCase() === 'OWNER' ||
      fallbackPlayer.role?.toUpperCase() === 'CEO';

    const elo = liveFaceit?.elo ?? (fallbackPlayer.elo || null);
    const level = liveFaceit?.level ?? (fallbackPlayer.level || (elo ? calculateFaceitLevel(elo) : null));

    const isPro = Boolean(
      fallbackPlayer.isPro ||
        String(fallbackPlayer.plan || '').toLowerCase() === 'pro' ||
        fallbackPlayer.is_lifetime
    );
    const isLifetime = Boolean(fallbackPlayer.is_lifetime);
    const proExpiresAt = fallbackPlayer.pro_expires_at ?? null;

    return {
      id: fallbackPlayer.guid,
      guid: fallbackPlayer.guid,
      nickname: fallbackPlayer.nickname,
      avatar: fallbackPlayer.avatar || liveFaceit?.avatar || '',
      country: fallbackPlayer.country || liveFaceit?.country || null,
      elo,
      level,
      kd: stats.kd,
      winrate: stats.winrate,
      matches: stats.matches,
      hs_percent: stats.hs_percent,
      role: isOwner ? 'OWNER' : fallbackPlayer.role || 'USER',
      plan: isPro ? 'pro' : 'free',
      isPro,
      isLifetime,
      proExpiresAt: isPro ? proExpiresAt : null,
      faceit_connected: Boolean(fallbackPlayer.is_faceit_linked ?? true),
      faceit_nickname: liveFaceit?.nickname || fallbackPlayer.nickname,
      created_at: fallbackPlayer.created_at,
      is_peekly_user: true,
    };
  }

  // Public FACEIT-only player profile (not registered on Peekly yet)
  return {
    id: liveFaceit!.faceitId || target,
    guid: liveFaceit!.faceitId || target,
    nickname: liveFaceit!.nickname || target,
    avatar: liveFaceit!.avatar || '',
    country: liveFaceit!.country,
    elo: liveFaceit!.elo,
    level: liveFaceit!.level,
    kd: stats.kd,
    winrate: stats.winrate,
    matches: stats.matches,
    hs_percent: stats.hs_percent,
    role: 'FACEIT',
    plan: 'FREE',
    faceit_connected: true,
    faceit_nickname: liveFaceit!.nickname || target,
    created_at: null,
    is_peekly_user: false,
  };
}
