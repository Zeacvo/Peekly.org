/**
 * Cloudflare Pages Function: GET /api/auth/me
 * Returns current authenticated user profile using session cookie or Bearer token in D1.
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
        { authenticated: false, user: null },
        200,
        'GET, OPTIONS'
      );
    }

    const { user, proStatus } = resolved;

    return jsonResponse(
      context.request,
      {
        authenticated: true,
        user: {
          id: user.id,
          email: user.email,
          nickname: user.nickname,
          role: user.role,
          avatar: user.avatar_url || '',
          country: user.country || null,
          elo: user.elo || null,
          level: user.level || null,
          faceit_connected: Boolean(user.faceit_id || user.faceit_nickname),
          faceit_nickname: user.faceit_nickname || null,
          plan: proStatus.plan,
          isPro: proStatus.isPro,
          isLifetime: proStatus.isLifetime,
          proExpiresAt: proStatus.expiresAt,
          ...(user.sessionToken ? { sessionToken: user.sessionToken } : {}),
        },
      },
      200,
      'GET, OPTIONS'
    );
  } catch (err) {
    return jsonResponse(
      context.request,
      { error: `Server error: ${String(err)}` },
      500,
      'GET, OPTIONS'
    );
  }
};

export const onRequest = onRequestGet;
