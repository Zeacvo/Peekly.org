/**
 * Cloudflare Pages Function: POST /api/admin/grant-pro
 * Admin-only endpoint to grant or revoke Peekly Pro by nickname or email.
 */

import { isAuthorizedCeo } from './users.ts';
import { ensureAuthSchema, memoryAuthUsers } from '../utils/auth.ts';
import { memoryUsers } from '../storage/usersDb.ts';
import {
  buildCorsHeaders,
  computeProStatus,
  jsonResponse,
  resolveAuthenticatedUser,
  syncProBadgeCache,
  type ProEnv,
} from '../utils/pro.ts';

interface EventContext {
  request: Request;
  env?: ProEnv;
}

const ALLOWED_METHODS = 'POST, OPTIONS';

export const onRequestOptions = async (context: EventContext): Promise<Response> => {
  return new Response(null, {
    status: 204,
    headers: buildCorsHeaders(context.request, ALLOWED_METHODS),
  });
};

export const onRequestPost = async (context: EventContext): Promise<Response> => {
  try {
    const ceoCheck = isAuthorizedCeo(context.request);
    let authorized = ceoCheck.authorized;

    if (!authorized) {
      const resolved = await resolveAuthenticatedUser(context.request, context.env);
      if (
        resolved &&
        (resolved.user.nickname.toLowerCase() === 'zeacvo' ||
          resolved.user.email.toLowerCase() === 'zeacvo@icloud.com' ||
          resolved.user.role?.toUpperCase() === 'OWNER' ||
          resolved.user.role?.toUpperCase() === 'CEO')
      ) {
        authorized = true;
      }
    }

    if (!authorized) {
      return jsonResponse(
        context.request,
        { ok: false, error: 'Forbidden: Admin access required', code: 'FORBIDDEN' },
        403,
        ALLOWED_METHODS
      );
    }

    const body = (await context.request.json().catch(() => null)) as {
      identifier?: string;
      durationDays?: number | 'lifetime' | 'revoke';
    } | null;

    const identifier = String(body?.identifier || '').trim();
    const durationDays = body?.durationDays;

    if (!identifier) {
      return jsonResponse(
        context.request,
        { ok: false, error: 'Missing identifier (nickname or email)', code: 'INVALID_INPUT' },
        400,
        ALLOWED_METHODS
      );
    }

    const isRevoke = durationDays === 'revoke' || durationDays === 0;
    const isLifetime = durationDays === 'lifetime';
    const numericDays =
      typeof durationDays === 'number' && Number.isFinite(durationDays) && durationDays > 0
        ? durationDays
        : null;

    if (!isRevoke && !isLifetime && numericDays === null) {
      return jsonResponse(
        context.request,
        {
          ok: false,
          error: "durationDays must be a positive number, 'lifetime', or 'revoke'",
          code: 'INVALID_INPUT',
        },
        400,
        ALLOWED_METHODS
      );
    }

    const now = Date.now();
    const nextPlan: 'free' | 'pro' = isRevoke ? 'free' : 'pro';
    const nextLifetime = isLifetime ? 1 : 0;
    const nextExpiresAt = isRevoke || isLifetime ? null : now + numericDays! * 24 * 60 * 60 * 1000;
    const nextProvider = isRevoke ? null : 'manual';

    const db = context.env?.DB;
    if (db) {
      await ensureAuthSchema(db);
      const user = await db
        .prepare(
          `SELECT id, nickname, email, faceit_id, plan, is_lifetime, pro_expires_at
           FROM users
           WHERE LOWER(nickname) = LOWER(?) OR LOWER(email) = LOWER(?) OR LOWER(id) = LOWER(?)
           LIMIT 1`
        )
        .bind(identifier, identifier, identifier)
        .first<{
          id: string;
          nickname: string;
          email: string;
          faceit_id?: string | null;
        }>();

      if (!user) {
        return jsonResponse(
          context.request,
          { ok: false, error: 'User not found', code: 'NOT_FOUND' },
          404,
          ALLOWED_METHODS
        );
      }

      await db
        .prepare(
          `UPDATE users
           SET plan = ?, pro_expires_at = ?, is_lifetime = ?, subscription_provider = ?
           WHERE id = ?`
        )
        .bind(nextPlan, nextExpiresAt, nextLifetime, nextProvider, user.id)
        .run();

      await syncProBadgeCache(db, {
        id: user.id,
        nickname: user.nickname,
        faceit_id: user.faceit_id,
        plan: nextPlan,
        is_lifetime: nextLifetime,
        pro_expires_at: nextExpiresAt,
      });

      const status = computeProStatus({
        plan: nextPlan,
        is_lifetime: nextLifetime,
        pro_expires_at: nextExpiresAt,
      });

      return jsonResponse(
        context.request,
        {
          ok: true,
          user: {
            id: user.id,
            nickname: user.nickname,
            email: user.email,
            ...status,
          },
        },
        200,
        ALLOWED_METHODS
      );
    }

    // In-memory fallback (dev mode without D1)
    let foundMemUser: {
      id: string;
      nickname: string;
      email: string;
      plan?: string | null;
      is_lifetime?: number | boolean | null;
      pro_expires_at?: number | null;
    } | null = null;

    for (const u of memoryAuthUsers.values()) {
      if (
        u.nickname.toLowerCase() === identifier.toLowerCase() ||
        u.email.toLowerCase() === identifier.toLowerCase() ||
        u.id.toLowerCase() === identifier.toLowerCase()
      ) {
        u.plan = nextPlan;
        u.is_lifetime = nextLifetime;
        u.pro_expires_at = nextExpiresAt;
        u.subscription_provider = nextProvider;
        foundMemUser = u;
        break;
      }
    }

    for (const p of memoryUsers.values()) {
      if (
        p.nickname.toLowerCase() === identifier.toLowerCase() ||
        p.email.toLowerCase() === identifier.toLowerCase() ||
        p.guid.toLowerCase() === identifier.toLowerCase()
      ) {
        p.plan = nextPlan === 'pro' ? 'PRO' : 'FREE';
        p.isPro = nextPlan === 'pro';
        p.is_lifetime = nextLifetime === 1;
        p.pro_expires_at = nextExpiresAt;
        if (!foundMemUser) {
          foundMemUser = {
            id: p.guid,
            nickname: p.nickname,
            email: p.email,
            plan: nextPlan,
            is_lifetime: nextLifetime,
            pro_expires_at: nextExpiresAt,
          };
        }
        break;
      }
    }

    if (!foundMemUser) {
      return jsonResponse(
        context.request,
        { ok: false, error: 'User not found', code: 'NOT_FOUND' },
        404,
        ALLOWED_METHODS
      );
    }

    const status = computeProStatus(foundMemUser);
    return jsonResponse(
      context.request,
      {
        ok: true,
        user: {
          id: foundMemUser.id,
          nickname: foundMemUser.nickname,
          email: foundMemUser.email,
          ...status,
        },
      },
      200,
      ALLOWED_METHODS
    );
  } catch (err) {
    return jsonResponse(
      context.request,
      { ok: false, error: `Server error: ${String(err)}` },
      500,
      ALLOWED_METHODS
    );
  }
};

export const onRequest = onRequestPost;
