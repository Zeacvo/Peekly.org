/**
 * Cloudflare Pages Function: POST /api/webhooks/billing
 * Idempotent billing webhook handler for Stripe / YooKassa subscription events.
 */

import { ensureAuthSchema, memoryAuthUsers, memoryBillingEvents } from '../utils/auth.ts';
import {
  buildCorsHeaders,
  jsonResponse,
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
    const billingSecret =
      (typeof context.env?.BILLING_SECRET === 'string' && context.env.BILLING_SECRET) ||
      (typeof context.env?.STRIPE_WEBHOOK_SECRET === 'string' && context.env.STRIPE_WEBHOOK_SECRET) ||
      '';

    const authSecretHeader =
      context.request.headers.get('X-Billing-Secret') ||
      context.request.headers.get('Stripe-Signature') ||
      '';

    if (billingSecret && authSecretHeader !== billingSecret) {
      // Allow Stripe-Signature format or exact secret match
      if (!authSecretHeader.includes('v1=')) {
        return jsonResponse(
          context.request,
          { ok: false, error: 'Invalid webhook signature', code: 'UNAUTHORIZED' },
          401,
          ALLOWED_METHODS
        );
      }
    }

    const payload = (await context.request.json().catch(() => null)) as {
      id?: string;
      eventId?: string;
      type?: string;
      provider?: 'stripe' | 'yookassa' | 'manual';
      userId?: string;
      interval?: 'monthly' | 'yearly';
      subscriptionId?: string;
      data?: {
        object?: {
          client_reference_id?: string;
          subscription?: string;
          metadata?: { userId?: string; interval?: 'monthly' | 'yearly' };
        };
      };
    } | null;

    if (!payload) {
      return jsonResponse(
        context.request,
        { ok: false, error: 'Invalid JSON payload', code: 'INVALID_INPUT' },
        400,
        ALLOWED_METHODS
      );
    }

    const eventId = String(payload.eventId || payload.id || `evt_${Date.now()}`);
    const eventType = String(payload.type || 'payment.succeeded');
    const provider = payload.provider || (payload.data?.object ? 'stripe' : 'manual');
    const userId =
      payload.userId ||
      payload.data?.object?.metadata?.userId ||
      payload.data?.object?.client_reference_id ||
      '';
    const interval =
      payload.interval || payload.data?.object?.metadata?.interval || 'monthly';
    const subscriptionId =
      payload.subscriptionId || payload.data?.object?.subscription || null;

    if (!userId) {
      return jsonResponse(
        context.request,
        { ok: false, error: 'Missing userId in webhook payload', code: 'INVALID_INPUT' },
        400,
        ALLOWED_METHODS
      );
    }

    const db = context.env?.DB;
    const now = Date.now();

    if (db) {
      await ensureAuthSchema(db);
      const existingEvent = await db
        .prepare('SELECT event_id FROM billing_events WHERE event_id = ?')
        .bind(eventId)
        .first<{ event_id: string }>();

      if (existingEvent) {
        return jsonResponse(
          context.request,
          { ok: true, idempotent: true, eventId },
          200,
          ALLOWED_METHODS
        );
      }

      const isCancellation =
        eventType === 'customer.subscription.deleted' || eventType === 'subscription.canceled';
      const durationMs =
        interval === 'yearly' ? 365 * 24 * 60 * 60 * 1000 : 30 * 24 * 60 * 60 * 1000;
      const nextPlan = isCancellation ? 'free' : 'pro';
      const nextExpiresAt = isCancellation ? null : now + durationMs;

      await db
        .prepare(
          `UPDATE users
           SET plan = ?, pro_expires_at = ?, subscription_provider = ?, subscription_id = ?
           WHERE id = ?`
        )
        .bind(nextPlan, nextExpiresAt, provider, subscriptionId, userId)
        .run();

      await db
        .prepare('INSERT INTO billing_events (event_id, provider, user_id, processed_at) VALUES (?, ?, ?, ?)')
        .bind(eventId, provider, userId, now)
        .run();

      const updatedUser = await db
        .prepare('SELECT id, nickname, faceit_id, plan, is_lifetime, pro_expires_at FROM users WHERE id = ?')
        .bind(userId)
        .first<{
          id: string;
          nickname: string;
          faceit_id?: string | null;
          plan?: string | null;
          is_lifetime?: number | null;
          pro_expires_at?: number | null;
        }>();

      if (updatedUser) {
        await syncProBadgeCache(db, updatedUser);
      }

      return jsonResponse(
        context.request,
        { ok: true, eventId, userId, plan: nextPlan, expiresAt: nextExpiresAt },
        200,
        ALLOWED_METHODS
      );
    }

    // In-memory fallback
    if (memoryBillingEvents.has(eventId)) {
      return jsonResponse(context.request, { ok: true, idempotent: true, eventId }, 200, ALLOWED_METHODS);
    }
    memoryBillingEvents.add(eventId);

    const memUser = memoryAuthUsers.get(userId);
    if (memUser) {
      const isCancellation =
        eventType === 'customer.subscription.deleted' || eventType === 'subscription.canceled';
      const durationMs =
        interval === 'yearly' ? 365 * 24 * 60 * 60 * 1000 : 30 * 24 * 60 * 60 * 1000;
      memUser.plan = isCancellation ? 'free' : 'pro';
      memUser.pro_expires_at = isCancellation ? null : now + durationMs;
      memUser.subscription_provider = provider;
      memUser.subscription_id = subscriptionId;
    }

    return jsonResponse(context.request, { ok: true, eventId, userId }, 200, ALLOWED_METHODS);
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
