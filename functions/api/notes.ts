/**
 * Cloudflare Pages Function: GET / POST / DELETE /api/notes
 * Cloud-synced player notes & tags for Peekly Pro subscribers.
 */

import { memoryPlayerNotes, type DbPlayerNote } from './utils/auth.ts';
import {
  buildCorsHeaders,
  jsonResponse,
  resolveAuthenticatedUser,
  type ProEnv,
} from './utils/pro.ts';

interface EventContext {
  request: Request;
  env?: ProEnv;
}

const ALLOWED_METHODS = 'GET, POST, DELETE, OPTIONS';

export const onRequestOptions = async (context: EventContext): Promise<Response> => {
  return new Response(null, {
    status: 204,
    headers: buildCorsHeaders(context.request, ALLOWED_METHODS),
  });
};

async function requireProUser(context: EventContext) {
  const resolved = await resolveAuthenticatedUser(context.request, context.env);
  if (!resolved) {
    return {
      errorResponse: jsonResponse(
        context.request,
        { ok: false, error: 'Unauthorized', code: 'UNAUTHORIZED' },
        401,
        ALLOWED_METHODS
      ),
    };
  }
  if (!resolved.proStatus.isPro) {
    return {
      errorResponse: jsonResponse(
        context.request,
        { ok: false, error: 'Peekly Pro subscription required', code: 'PRO_REQUIRED' },
        403,
        ALLOWED_METHODS
      ),
    };
  }
  return { resolved };
}

export const onRequestGet = async (context: EventContext): Promise<Response> => {
  try {
    const auth = await requireProUser(context);
    if (auth.errorResponse) return auth.errorResponse;
    const userId = auth.resolved!.user.id;

    const url = new URL(context.request.url);
    const idsParam = url.searchParams.get('ids') || '';
    const targetIds = idsParam
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 50);

    const db = context.env?.DB;
    if (db) {
      if (targetIds.length > 0) {
        const placeholders = targetIds.map(() => '?').join(', ');
        const res = await db
          .prepare(
            `SELECT id, author_user_id, target_faceit_id, target_nickname, tag, note_text, updated_at
             FROM player_notes
             WHERE author_user_id = ? AND target_faceit_id IN (${placeholders})
             ORDER BY updated_at DESC`
          )
          .bind(userId, ...targetIds)
          .all<DbPlayerNote>();
        return jsonResponse(context.request, { ok: true, notes: res?.results || [] }, 200, ALLOWED_METHODS);
      }

      const res = await db
        .prepare(
          `SELECT id, author_user_id, target_faceit_id, target_nickname, tag, note_text, updated_at
           FROM player_notes
           WHERE author_user_id = ?
           ORDER BY updated_at DESC
           LIMIT 500`
        )
        .bind(userId)
        .all<DbPlayerNote>();
      return jsonResponse(context.request, { ok: true, notes: res?.results || [] }, 200, ALLOWED_METHODS);
    }

    // In-memory fallback
    const allNotes = Array.from(memoryPlayerNotes.values()).filter(
      (n) =>
        n.author_user_id === userId &&
        (targetIds.length === 0 || targetIds.includes(n.target_faceit_id))
    );
    allNotes.sort((a, b) => b.updated_at - a.updated_at);
    return jsonResponse(context.request, { ok: true, notes: allNotes }, 200, ALLOWED_METHODS);
  } catch (err) {
    return jsonResponse(
      context.request,
      { ok: false, error: `Server error: ${String(err)}` },
      500,
      ALLOWED_METHODS
    );
  }
};

export const onRequestPost = async (context: EventContext): Promise<Response> => {
  try {
    const auth = await requireProUser(context);
    if (auth.errorResponse) return auth.errorResponse;
    const userId = auth.resolved!.user.id;

    const body = (await context.request.json().catch(() => null)) as {
      target_faceit_id?: string;
      target_nickname?: string | null;
      tag?: string | null;
      note_text?: string | null;
    } | null;

    const targetFaceitId = String(body?.target_faceit_id || '').trim();
    if (!targetFaceitId) {
      return jsonResponse(
        context.request,
        { ok: false, error: 'Missing target_faceit_id', code: 'INVALID_INPUT' },
        400,
        ALLOWED_METHODS
      );
    }

    const targetNickname = body?.target_nickname ? String(body.target_nickname).trim().slice(0, 64) : null;
    const tag = body?.tag ? String(body.tag).trim().slice(0, 32) : null;
    const noteText = body?.note_text != null ? String(body.note_text).trim().slice(0, 500) : '';
    const updatedAt = Date.now();
    const noteId = `${userId}:${targetFaceitId}`;

    const db = context.env?.DB;
    if (db) {
      await db
        .prepare(
          `INSERT INTO player_notes (id, author_user_id, target_faceit_id, target_nickname, tag, note_text, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(author_user_id, target_faceit_id)
           DO UPDATE SET
             target_nickname = excluded.target_nickname,
             tag = excluded.tag,
             note_text = excluded.note_text,
             updated_at = excluded.updated_at`
        )
        .bind(noteId, userId, targetFaceitId, targetNickname, tag, noteText, updatedAt)
        .run();
    } else {
      memoryPlayerNotes.set(noteId, {
        id: noteId,
        author_user_id: userId,
        target_faceit_id: targetFaceitId,
        target_nickname: targetNickname,
        tag,
        note_text: noteText,
        updated_at: updatedAt,
      });
    }

    return jsonResponse(
      context.request,
      {
        ok: true,
        note: {
          id: noteId,
          author_user_id: userId,
          target_faceit_id: targetFaceitId,
          target_nickname: targetNickname,
          tag,
          note_text: noteText,
          updated_at: updatedAt,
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

export const onRequestDelete = async (context: EventContext): Promise<Response> => {
  try {
    const auth = await requireProUser(context);
    if (auth.errorResponse) return auth.errorResponse;
    const userId = auth.resolved!.user.id;

    const url = new URL(context.request.url);
    let targetFaceitId = url.searchParams.get('target_faceit_id') || url.searchParams.get('id') || '';
    if (!targetFaceitId) {
      const body = (await context.request.json().catch(() => null)) as { target_faceit_id?: string } | null;
      targetFaceitId = String(body?.target_faceit_id || '');
    }
    targetFaceitId = targetFaceitId.trim();

    if (!targetFaceitId) {
      return jsonResponse(
        context.request,
        { ok: false, error: 'Missing target_faceit_id', code: 'INVALID_INPUT' },
        400,
        ALLOWED_METHODS
      );
    }

    const db = context.env?.DB;
    if (db) {
      await db
        .prepare('DELETE FROM player_notes WHERE author_user_id = ? AND target_faceit_id = ?')
        .bind(userId, targetFaceitId)
        .run();
    } else {
      memoryPlayerNotes.delete(`${userId}:${targetFaceitId}`);
    }

    return jsonResponse(context.request, { ok: true, deleted: targetFaceitId }, 200, ALLOWED_METHODS);
  } catch (err) {
    return jsonResponse(
      context.request,
      { ok: false, error: `Server error: ${String(err)}` },
      500,
      ALLOWED_METHODS
    );
  }
};

export const onRequest = async (context: EventContext): Promise<Response> => {
  if (context.request.method === 'OPTIONS') return onRequestOptions(context);
  if (context.request.method === 'GET') return onRequestGet(context);
  if (context.request.method === 'POST') return onRequestPost(context);
  if (context.request.method === 'DELETE') return onRequestDelete(context);
  return jsonResponse(context.request, { ok: false, error: 'Method not allowed' }, 405, ALLOWED_METHODS);
};
