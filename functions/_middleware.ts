/**
 * Cloudflare Pages Middleware
 * Handles SPA client-side routing fallback and dynamic OpenGraph meta injection for /id/<nickname>.
 */

import { fetchPublicPlayerProfile, type PlayerLookupEnv } from './api/utils/playerProfile.ts';

interface Env extends PlayerLookupEnv {
  ASSETS: {
    fetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function injectProfileMeta(
  html: string,
  origin: string,
  slug: string,
  profile: Awaited<ReturnType<typeof fetchPublicPlayerProfile>>
): string {
  const nickname = profile?.nickname || decodeURIComponent(slug);
  const eloText = profile?.elo != null ? `${profile.elo} ELO` : null;
  const levelText = profile?.level != null ? `Level ${profile.level}` : null;
  const kdText = profile?.kd != null ? `K/D ${profile.kd}` : null;
  const wrText = profile?.winrate != null ? `WR ${profile.winrate}%` : null;

  const statsSummary = [eloText, levelText, kdText, wrText].filter(Boolean).join(' · ');
  const title = statsSummary
    ? `${nickname} — ${statsSummary} | Peekly`
    : `${nickname} — CS2 FACEIT Profile | Peekly`;
  const description = statsSummary
    ? `CS2 FACEIT Profile for ${nickname} on Peekly: ${statsSummary}.`
    : `View ${nickname}'s CS2 FACEIT profile, ELO, skill level, and matchroom stats on Peekly.`;

  const canonicalUrl = `${origin}/id/${encodeURIComponent(nickname)}`;
  const ogImageUrl = `${origin}/api/og/profile?id=${encodeURIComponent(nickname)}`;

  const safeTitle = escapeHtml(title);
  const safeDesc = escapeHtml(description);
  const safeCanonical = escapeHtml(canonicalUrl);
  const safeOgImage = escapeHtml(ogImageUrl);

  let result = html;
  result = result.replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`);
  result = result.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${safeDesc}" />`
  );
  result = result.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="canonical" href="${safeCanonical}" />`
  );
  result = result.replace(
    /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:type" content="profile" />`
  );
  result = result.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:url" content="${safeCanonical}" />`
  );
  result = result.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${safeTitle}" />`
  );
  result = result.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${safeDesc}" />`
  );
  result = result.replace(
    /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image" content="${safeOgImage}" />\n    <meta property="og:image:type" content="image/png" />\n    <meta property="og:image:width" content="1200" />\n    <meta property="og:image:height" content="630" />`
  );
  result = result.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:title" content="${safeTitle}" />`
  );
  result = result.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:description" content="${safeDesc}" />`
  );
  result = result.replace(
    /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:image" content="${safeOgImage}" />`
  );

  return result;
}

export const onRequest = async (context: {
  request: Request;
  env: Env;
  next: () => Promise<Response>;
}): Promise<Response> => {
  const url = new URL(context.request.url);

  // Do not rewrite API routes or static assets
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/assets/')) {
    return context.next();
  }

  // Attempt to serve static asset
  const response = await context.next();

  // If route is not a static asset, serve SPA index.html with 200 OK
  if (response.status === 404 && (context.request.method === 'GET' || context.request.method === 'HEAD')) {
    const rootUrl = new URL('/', context.request.url);
    const spaRequest = new Request(rootUrl.toString(), context.request);
    const spaResponse = await context.env.ASSETS.fetch(spaRequest);

    const profileMatch = url.pathname.match(/^\/id\/([^/?#]+)\/?$/i);
    if (profileMatch) {
      const slug = profileMatch[1];
      try {
        const [html, profile] = await Promise.all([
          spaResponse.text(),
          fetchPublicPlayerProfile(slug, context.env),
        ]);
        const modifiedHtml = injectProfileMeta(html, url.origin, slug, profile);
        const headers = new Headers(spaResponse.headers);
        headers.set('Content-Type', 'text/html; charset=utf-8');
        headers.delete('Content-Length');
        return new Response(context.request.method === 'HEAD' ? null : modifiedHtml, {
          status: 200,
          headers,
        });
      } catch {
        // Fallback to plain SPA index.html if lookup fails
      }
    }

    return new Response(spaResponse.body, {
      status: 200,
      headers: spaResponse.headers,
    });
  }

  return response;
};
