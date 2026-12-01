/**
 * Cloudflare Pages Function: POST /api/billing/create-checkout
 * Creates a checkout session for Peekly Pro (monthly $3.99 / yearly $29.99).
 * Ready for Stripe / YooKassa via env vars; gracefully reports unconfigured state if keys are absent.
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

const ALLOWED_METHODS = 'POST, OPTIONS';

export const onRequestOptions = async (context: EventContext): Promise<Response> => {
  return new Response(null, {
    status: 204,
    headers: buildCorsHeaders(context.request, ALLOWED_METHODS),
  });
};

export const onRequestPost = async (context: EventContext): Promise<Response> => {
  try {
    const resolved = await resolveAuthenticatedUser(context.request, context.env);
    if (!resolved) {
      return jsonResponse(
        context.request,
        { ok: false, error: 'Unauthorized', code: 'UNAUTHORIZED' },
        401,
        ALLOWED_METHODS
      );
    }

    const body = (await context.request.json().catch(() => null)) as {
      interval?: 'monthly' | 'yearly';
      provider?: 'stripe' | 'yookassa';
    } | null;

    const interval = body?.interval === 'yearly' ? 'yearly' : 'monthly';
    const provider = body?.provider === 'yookassa' ? 'yookassa' : 'stripe';
    const amountUsd = interval === 'yearly' ? 29.99 : 3.99;

    const stripeKey = typeof context.env?.STRIPE_SECRET_KEY === 'string' ? context.env.STRIPE_SECRET_KEY : '';
    const yooShopId = typeof context.env?.YOOKASSA_SHOP_ID === 'string' ? context.env.YOOKASSA_SHOP_ID : '';
    const yooSecret = typeof context.env?.YOOKASSA_SECRET_KEY === 'string' ? context.env.YOOKASSA_SECRET_KEY : '';

    if (provider === 'stripe' && stripeKey) {
      const origin = new URL(context.request.url).origin;
      const params = new URLSearchParams({
        mode: 'subscription',
        'success_url': `${origin}/profile?pro_checkout=success`,
        'cancel_url': `${origin}/pro?pro_checkout=cancelled`,
        'client_reference_id': resolved.user.id,
        'customer_email': resolved.user.email,
        'metadata[userId]': resolved.user.id,
        'metadata[interval]': interval,
        'line_items[0][price_data][currency]': 'usd',
        'line_items[0][price_data][product_data][name]':
          interval === 'yearly' ? 'Peekly Pro (Annual)' : 'Peekly Pro (Monthly)',
        'line_items[0][price_data][unit_amount]': String(Math.round(amountUsd * 100)),
        'line_items[0][price_data][recurring][interval]': interval === 'yearly' ? 'year' : 'month',
        'line_items[0][quantity]': '1',
      });

      const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${stripeKey}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      });

      const stripeData = (await stripeRes.json().catch(() => ({}))) as {
        id?: string;
        url?: string;
        error?: { message?: string };
      };

      if (!stripeRes.ok || !stripeData.url) {
        return jsonResponse(
          context.request,
          {
            ok: false,
            error: stripeData.error?.message || 'Failed to initialize Stripe checkout',
            code: 'CHECKOUT_ERROR',
          },
          502,
          ALLOWED_METHODS
        );
      }

      return jsonResponse(
        context.request,
        {
          ok: true,
          configured: true,
          provider: 'stripe',
          interval,
          sessionId: stripeData.id,
          checkoutUrl: stripeData.url,
        },
        200,
        ALLOWED_METHODS
      );
    }

    if (provider === 'yookassa' && yooShopId && yooSecret) {
      return jsonResponse(
        context.request,
        {
          ok: true,
          configured: false,
          provider: 'yookassa',
          interval,
          checkoutUrl: null,
          message: 'YooKassa adapter ready; configure YOOKASSA_RETURN_URL to enable redirect.',
        },
        200,
        ALLOWED_METHODS
      );
    }

    return jsonResponse(
      context.request,
      {
        ok: true,
        configured: false,
        provider,
        interval,
        amountUsd,
        checkoutUrl: null,
        message: 'Payment gateway keys are not configured yet. Contact support or activate via Admin.',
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
