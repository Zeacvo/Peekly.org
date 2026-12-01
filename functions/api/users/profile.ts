/**
 * Cloudflare Pages Function: GET /api/users/profile
 * Returns public player profile by id / guid / nickname.
 */

import { fetchPublicPlayerProfile, type PlayerLookupEnv } from '../utils/playerProfile.ts';

interface EventContext {
  request: Request;
  env?: PlayerLookupEnv;
}

export const onRequestOptions = async (): Promise<Response> => {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '86400',
    },
  });
};

export const onRequestGet = async (context: EventContext): Promise<Response> => {
  try {
    const url = new URL(context.request.url);
    const id = url.searchParams.get('id') || url.searchParams.get('userId') || url.searchParams.get('guid');

    if (!id || !id.trim()) {
      return new Response(JSON.stringify({ error: 'Missing user id query parameter' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
      });
    }

    const user = await fetchPublicPlayerProfile(id, context.env);
    if (!user) {
      return new Response(JSON.stringify({ error: 'Player not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
      });
    }

    return new Response(
      JSON.stringify({
        success: true,
        user,
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 'public, max-age=60',
        },
      }
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: `Server error: ${String(err)}` }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
    });
  }
};

export const onRequest = onRequestGet;
