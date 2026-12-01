/**
 * Cloudflare Pages Function: POST /api/lobby/pro-users
 * Batch lookup for up to 10 FACEIT player IDs in a matchroom to render PRO badges.
 */

import { ensureAuthSchema, memoryAuthUsers } from '../utils/auth.ts';
import {
  buildCorsHeaders,
  computeProStatus,
  jsonResponse,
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
    const body = (await context.request.json().catch(() => null)) as {
      faceitIds?: unknown;
    } | null;

    if (!Array.isArray(body?.faceitIds)) {
      return jsonResponse(
        context.request,
        { ok: false, error: 'faceitIds must be an array of strings', code: 'INVALID_INPUT' },
        400,
        ALLOWED_METHODS
      );
    }

    const faceitIds = Array.from(
      new Set(
        body.faceitIds
          .filter((v): v is string => typeof v === 'string')
          .map((s) => s.trim())
          .filter(Boolean)
      )
    ).slice(0, 10);

    if (faceitIds.length === 0) {
      return jsonResponse(context.request, { ok: true, proUsers: [] }, 200, ALLOWED_METHODS);
    }

    const db = context.env?.DB;
    const now = Date.now();
    const proUsers: Array<{
      faceitId: string;
      nickname: string;
      plan: 'pro';
      isLifetime: boolean;
    }> = [];

    if (db) {
      await ensureAuthSchema(db);
      const placeholders = faceitIds.map(() => '?').join(', ');

      // Query users directly to guarantee fresh expiration accuracy
      const rows = await db
        .prepare(
          `SELECT id, nickname, faceit_id, plan, is_lifetime, pro_expires_at
           FROM users
           WHERE faceit_id IN (${placeholders})
             AND (is_lifetime = 1 OR (LOWER(plan) = 'pro' AND (pro_expires_at IS NULL OR pro_expires_at >= ?)))`
        )
        .bind(...faceitIds, now)
        .all<{
          id: string;
          nickname: string;
          faceit_id: string;
          plan?: string | null;
          is_lifetime?: number | null;
          pro_expires_at?: number | null;
        }>();

      for (const row of rows?.results || []) {
        if (!row.faceit_id) continue;
        proUsers.push({
          faceitId: row.faceit_id,
          nickname: row.nickname,
          plan: 'pro',
          isLifetime: Number(row.is_lifetime || 0) === 1,
        });
      }
    } else {
      for (const u of memoryAuthUsers.values()) {
        if (!u.faceit_id || !faceitIds.includes(u.faceit_id)) continue;
        const status = computeProStatus(u);
        if (status.isPro) {
          proUsers.push({
            faceitId: u.faceit_id,
            nickname: u.nickname,
            plan: 'pro',
            isLifetime: status.isLifetime,
          });
        }
      }
    }

    return jsonResponse(context.request, { ok: true, proUsers }, 200, ALLOWED_METHODS);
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
