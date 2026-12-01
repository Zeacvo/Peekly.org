/**
 * Cloudflare Pages Function: GET /api/player/:nickname/stats
 * Returns full FACEIT CS2 player analytics (KPIs, ELO history, maps, recent matches, teammates).
 */

import { buildCorsHeaders, jsonResponse, type ProEnv } from '../../utils/pro.ts';
import { fetchExtendedPlayerStats } from '../../utils/playerStats.ts';

interface EventContext {
  request: Request;
  params: {
    nickname?: string;
  };
  env?: ProEnv & { FACEIT_API_KEY?: string };
}

export const onRequestOptions = async (context: EventContext): Promise<Response> => {
  return new Response(null, {
    status: 204,
    headers: buildCorsHeaders(context.request, 'GET, OPTIONS'),
  });
};

export const onRequestGet = async (context: EventContext): Promise<Response> => {
  try {
    const nickname = context.params?.nickname;
    if (!nickname || !nickname.trim()) {
      return jsonResponse(
        context.request,
        { ok: false, error: 'Missing nickname parameter' },
        400,
        'GET, OPTIONS'
      );
    }

    const url = new URL(context.request.url);
    const limitParam = Number(url.searchParams.get('limit') || '30');
    const limit = limitParam > 30 ? 100 : 30;

    const stats = await fetchExtendedPlayerStats(nickname, limit, context.env);
    if (!stats) {
      return jsonResponse(
        context.request,
        { ok: false, error: 'Player not found' },
        404,
        'GET, OPTIONS'
      );
    }

    const headers = new Headers({
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=300, s-maxage=300',
      ...buildCorsHeaders(context.request, 'GET, OPTIONS'),
    });

    return new Response(JSON.stringify({ ok: true, ...stats }), {
      status: 200,
      headers,
    });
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
