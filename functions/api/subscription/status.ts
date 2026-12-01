/**
 * Cloudflare Pages Function: GET /api/subscription/status
 * Checks session (Cookie or Authorization: Bearer <token>), auto-expires Pro if needed,
 * and returns current Peekly Pro status.
 */

import {
  buildCorsHeaders,
  jsonResponse,
  resolveAuthenticatedUser,
  type ProEnv,
} from '../utils/pro.ts';

interface EventContext {
  request: Request;
  env?: ProEnv;
}

export const onRequestOptions = async (context: EventContext): Promise<Response> => {
  return new Response(null, {
    status: 204,
    headers: buildCorsHeaders(context.request, 'GET, OPTIONS'),
  });
};

export const onRequestGet = async (context: EventContext): Promise<Response> => {
  try {
    const resolved = await resolveAuthenticatedUser(context.request, context.env);
    if (!resolved) {
      return jsonResponse(
        context.request,
        { ok: false, error: 'Unauthorized', code: 'UNAUTHORIZED' },
        401,
        'GET, OPTIONS'
      );
    }

    return jsonResponse(
      context.request,
      {
        ok: true,
        plan: resolved.proStatus.plan,
        isPro: resolved.proStatus.isPro,
        isLifetime: resolved.proStatus.isLifetime,
        expiresAt: resolved.proStatus.expiresAt,
      },
      200,
      'GET, OPTIONS'
    );
  } catch (err) {
    return jsonResponse(
      context.request,
      { ok: false, error: `Server error: ${String(err)}` },
      500,
      'GET, OPTIONS'
    );
  }
};

export const onRequest = onRequestGet;
