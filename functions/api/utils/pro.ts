import {
  ensureAuthSchema,
  memoryAuthSessions,
  memoryAuthUsers,
  parseCookies,
  type D1Database,
  type DbUser,
} from './auth.ts';

export interface ProEnv {
  DB?: D1Database;
  BILLING_SECRET?: string;
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  YOOKASSA_SHOP_ID?: string;
  YOOKASSA_SECRET_KEY?: string;
  [key: string]: unknown;
}

export interface ProStatus {
  plan: 'free' | 'pro';
  isPro: boolean;
  isLifetime: boolean;
  expiresAt: number | null;
}

export interface AuthenticatedUserRecord extends DbUser {
  sessionToken?: string;
}

export function buildCorsHeaders(
  request: Request,
  methods = 'GET, POST, DELETE, OPTIONS'
): Record<string, string> {
  const origin = request.headers.get('Origin') || '';
  const isAllowedOrigin =
    origin === 'https://peekly.org' ||
    origin === 'https://www.peekly.org' ||
    origin === 'https://www.faceit.com' ||
    origin === 'https://faceit.com' ||
    origin.startsWith('chrome-extension://') ||
    origin.startsWith('http://localhost:') ||
    origin.startsWith('http://127.0.0.1:');

  return {
    'Access-Control-Allow-Origin': isAllowedOrigin ? origin : '*',
    'Access-Control-Allow-Methods': methods,
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Admin-User',
    ...(isAllowedOrigin ? { 'Access-Control-Allow-Credentials': 'true' } : {}),
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
}

export function jsonResponse(
  request: Request,
  body: unknown,
  status = 200,
  methods = 'GET, POST, DELETE, OPTIONS'
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...buildCorsHeaders(request, methods),
    },
  });
}

export function computeProStatus(user: {
  plan?: string | null;
  is_lifetime?: number | boolean | null;
  pro_expires_at?: number | null;
}): ProStatus {
  const isLifetime = Number(user.is_lifetime || 0) === 1 || user.is_lifetime === true;
  const rawPlan = String(user.plan || 'free').toLowerCase();
  const expiresAt = user.pro_expires_at != null ? Number(user.pro_expires_at) : null;

  if (isLifetime) {
    return { plan: 'pro', isPro: true, isLifetime: true, expiresAt: null };
  }

  if (rawPlan === 'pro') {
    if (expiresAt != null && expiresAt < Date.now()) {
      return { plan: 'free', isPro: false, isLifetime: false, expiresAt: null };
    }
    return { plan: 'pro', isPro: true, isLifetime: false, expiresAt };
  }

  return { plan: 'free', isPro: false, isLifetime: false, expiresAt: null };
}

export async function syncProBadgeCache(
  db: D1Database | undefined,
  user: {
    id: string;
    nickname: string;
    faceit_id?: string | null;
    plan?: string | null;
    is_lifetime?: number | null;
    pro_expires_at?: number | null;
  }
): Promise<void> {
  if (!db) return;
  try {
    const status = computeProStatus(user);
    if (status.isPro && user.faceit_id) {
      await db
        .prepare(
          `INSERT OR REPLACE INTO pro_badges_cache
           (faceit_id, user_id, nickname, plan, is_lifetime, pro_expires_at, updated_at)
           VALUES (?, ?, ?, 'pro', ?, ?, ?)`
        )
        .bind(
          user.faceit_id,
          user.id,
          user.nickname,
          status.isLifetime ? 1 : 0,
          status.expiresAt,
          Date.now()
        )
        .run();
    } else {
      await db
        .prepare('DELETE FROM pro_badges_cache WHERE user_id = ?')
        .bind(user.id)
        .run();
    }
  } catch (err) {
    console.warn('[D1] pro_badges_cache sync warning:', err);
  }
}

export async function enforceProExpiration(
  db: D1Database | undefined,
  user: DbUser
): Promise<ProStatus> {
  const isLifetime = Number(user.is_lifetime || 0) === 1;
  const rawPlan = String(user.plan || 'free').toLowerCase();
  const expiresAt = user.pro_expires_at != null ? Number(user.pro_expires_at) : null;

  if (rawPlan === 'pro' && !isLifetime && expiresAt != null && expiresAt < Date.now()) {
    user.plan = 'free';
    user.pro_expires_at = null;
    if (db) {
      try {
        await db
          .prepare("UPDATE users SET plan = 'free', pro_expires_at = NULL WHERE id = ?")
          .bind(user.id)
          .run();
        await syncProBadgeCache(db, user);
      } catch (err) {
        console.warn('[D1] Auto-expire Pro warning:', err);
      }
    }
    return { plan: 'free', isPro: false, isLifetime: false, expiresAt: null };
  }

  return computeProStatus(user);
}

export function extractSessionToken(request: Request): string | null {
  const authHeader = request.headers.get('Authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  const cookies = parseCookies(request.headers.get('Cookie'));
  return cookies['peekly_session'] || null;
}

export async function resolveAuthenticatedUser(
  request: Request,
  env?: ProEnv
): Promise<{ user: AuthenticatedUserRecord; proStatus: ProStatus } | null> {
  const db = env?.DB;
  if (db) {
    await ensureAuthSchema(db);
  }

  const sessionToken = extractSessionToken(request);
  const now = Date.now();

  if (sessionToken) {
    if (db) {
      const row = await db
        .prepare(
          `SELECT u.id, u.email, u.password_hash, u.salt, u.nickname, u.role, u.created_at,
                  u.avatar_url, u.country, u.level, u.elo, u.faceit_id, u.faceit_nickname,
                  u.plan, u.pro_expires_at, u.is_lifetime, u.subscription_provider, u.subscription_id
           FROM sessions s
           JOIN users u ON s.user_id = u.id
           WHERE s.token = ? AND s.expires_at > ?`
        )
        .bind(sessionToken, now)
        .first<DbUser>();

      if (row) {
        const proStatus = await enforceProExpiration(db, row);
        return { user: { ...row, sessionToken }, proStatus };
      }
    } else {
      const session = memoryAuthSessions.get(sessionToken);
      if (session && session.expires_at > now) {
        const memUser = memoryAuthUsers.get(session.user_id);
        if (memUser) {
          const proStatus = await enforceProExpiration(undefined, memUser);
          return { user: { ...memUser, sessionToken }, proStatus };
        }
      }
    }
  }

  // Fallback: legacy peekly_user / peekly_auth cookie lookup by id/nickname in D1 or memory
  const cookies = parseCookies(request.headers.get('Cookie'));
  const legacyRaw = cookies['peekly_user'] || cookies['peekly_auth'];
  if (legacyRaw) {
    try {
      const parsed = JSON.parse(decodeURIComponent(legacyRaw)) as {
        id?: string;
        guid?: string;
        nickname?: string;
        email?: string;
        role?: string;
        plan?: string;
        is_lifetime?: number | boolean;
        pro_expires_at?: number | null;
      };
      const lookupId = parsed?.id || parsed?.guid;
      const lookupNick = parsed?.nickname;
      if (db && (lookupId || lookupNick)) {
        const row = await db
          .prepare(
            `SELECT id, email, password_hash, salt, nickname, role, created_at,
                    avatar_url, country, level, elo, faceit_id, faceit_nickname,
                    plan, pro_expires_at, is_lifetime, subscription_provider, subscription_id
             FROM users
             WHERE id = ? OR LOWER(nickname) = LOWER(?)
             LIMIT 1`
          )
          .bind(lookupId || '', lookupNick || '')
          .first<DbUser>();
        if (row) {
          const proStatus = await enforceProExpiration(db, row);
          return { user: row, proStatus };
        }
      } else if (!db && (lookupId || lookupNick)) {
        for (const u of memoryAuthUsers.values()) {
          if (u.id === lookupId || u.nickname.toLowerCase() === (lookupNick || '').toLowerCase()) {
            const proStatus = await enforceProExpiration(undefined, u);
            return { user: u, proStatus };
          }
        }
      }
    } catch {}
  }

  return null;
}
