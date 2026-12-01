import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';
import { onRequest as onCallbackRequest, generateErrorHtml } from './functions/api/auth/faceit/callback.ts';
import { onRequest as onLoginRequest } from './functions/api/auth/faceit/login.ts';
import { onRequest as onSuccessRequest } from './functions/auth/extension-success.ts';
import { onRequest as onFeedbackRequest } from './functions/api/feedback.ts';
import { onRequest as onAdminUsersRequest } from './functions/api/admin/users.ts';
import { onRequest as onRegisterRequest } from './functions/api/auth/register.ts';
import { onRequest as onAuthLoginRequest } from './functions/api/auth/login.ts';
import { onRequest as onAuthMeRequest } from './functions/api/auth/me.ts';
import { onRequest as onAuthLogoutRequest } from './functions/api/auth/logout.ts';
import { onRequest as onGoogleCallbackRequest } from './functions/api/auth/callback/google.ts';
import { onRequestGet as onBySlugRequest } from './functions/api/users/by-slug/[slug].ts';
import { onRequestGet as onPlayerStatsRequest } from './functions/api/player/[nickname]/stats.ts';
import { onRequestGet as onUserProfileRequest } from './functions/api/users/profile.ts';
import { onRequestGet as onOgProfileRequest } from './functions/api/og/profile.ts';
import { onRequest as onSubscriptionStatusRequest } from './functions/api/subscription/status.ts';
import { onRequest as onNotesRequest } from './functions/api/notes.ts';
import { onRequest as onLobbyProUsersRequest } from './functions/api/lobby/pro-users.ts';
import { onRequest as onGrantProRequest } from './functions/api/admin/grant-pro.ts';
import { onRequest as onCreateCheckoutRequest } from './functions/api/billing/create-checkout.ts';
import { onRequest as onBillingWebhookRequest } from './functions/api/webhooks/billing.ts';
import { onRequestPost as onUpdateProfileRequest } from './functions/api/auth/update-profile.ts';
import { onRequestPost as onDeleteAccountRequest } from './functions/api/auth/delete-account.ts';

function loadDevVars(): Record<string, string> {
  const vars: Record<string, string> = {};
  try {
    const devVarsPath = path.resolve(import.meta.dirname, '.dev.vars');
    if (fs.existsSync(devVarsPath)) {
      const content = fs.readFileSync(devVarsPath, 'utf8');
      for (const line of content.split('\n')) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const [k, ...v] = trimmed.split('=');
        if (k && v.length) vars[k.trim()] = v.join('=').trim();
      }
    }
  } catch {}
  return vars;
}

function spa404Plugin(): Plugin {
  return {
    name: 'spa-404-fallback',
    closeBundle() {
      const distDir = path.resolve(import.meta.dirname, 'dist');
      const indexPath = path.join(distDir, 'index.html');
      const notFoundPath = path.join(distDir, '404.html');
      if (fs.existsSync(indexPath)) {
        fs.copyFileSync(indexPath, notFoundPath);
      }
    },
  };
}

function faceitOAuthDevPlugin(): Plugin {
  return {
    name: 'faceit-oauth-dev-middleware',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url) return next();
        const url = new URL(req.url, 'http://localhost:5173');
        if (
          url.pathname === '/api/auth/faceit/callback' ||
          url.pathname === '/api/auth/faceit/login' ||
          url.pathname === '/auth/extension-success' ||
          url.pathname === '/api/feedback' ||
          url.pathname === '/api/admin/users' ||
          url.pathname === '/api/auth/register' ||
          url.pathname === '/api/auth/login' ||
          url.pathname === '/api/auth/me' ||
          url.pathname === '/api/auth/logout' ||
          url.pathname === '/api/auth/callback/google' ||
          url.pathname === '/api/auth/update-profile' ||
          url.pathname === '/api/auth/delete-account' ||
          url.pathname === '/api/users/profile' ||
          url.pathname === '/api/og/profile' ||
          url.pathname === '/api/subscription/status' ||
          url.pathname === '/api/notes' ||
          url.pathname === '/api/lobby/pro-users' ||
          url.pathname === '/api/admin/grant-pro' ||
          url.pathname === '/api/billing/create-checkout' ||
          url.pathname === '/api/webhooks/billing' ||
          url.pathname.startsWith('/api/player/') ||
          url.pathname.startsWith('/api/users/by-slug/')
        ) {
          try {
            const fullUrl = `http://localhost:5173${req.url}`;
            const headers = new Headers();
            for (const [key, val] of Object.entries(req.headers)) {
              if (Array.isArray(val)) {
                for (const v of val) headers.append(key, v);
              } else if (typeof val === 'string') {
                headers.set(key, val);
              }
            }

            let reqBody: Buffer | undefined;
            if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS') {
              const chunks: Buffer[] = [];
              for await (const chunk of req) {
                chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
              }
              if (chunks.length > 0) {
                reqBody = Buffer.concat(chunks);
              }
            }

            const webReq = new Request(fullUrl, {
              method: req.method,
              headers,
              body: reqBody,
              duplex: 'half',
            } as RequestInit);

            let response: Response;
            if (url.pathname === '/api/auth/faceit/login') {
              response = await onLoginRequest();
            } else if (url.pathname === '/auth/extension-success') {
              response = await onSuccessRequest({ request: webReq });
            } else if (url.pathname === '/api/feedback') {
              response = await onFeedbackRequest({ request: webReq });
            } else if (url.pathname === '/api/admin/users') {
              response = await onAdminUsersRequest({ request: webReq, env: {} });
            } else if (url.pathname === '/api/auth/register') {
              response = await onRegisterRequest({ request: webReq, env: {} });
            } else if (url.pathname === '/api/auth/login') {
              response = await onAuthLoginRequest({ request: webReq, env: {} });
            } else if (url.pathname === '/api/auth/me') {
              response = await onAuthMeRequest({ request: webReq, env: {} });
            } else if (url.pathname === '/api/auth/logout') {
              response = await onAuthLogoutRequest({ request: webReq, env: {} });
            } else if (url.pathname === '/api/auth/callback/google') {
              response = await onGoogleCallbackRequest({ request: webReq, env: loadDevVars() });
            } else if (url.pathname === '/api/auth/update-profile') {
              response = await onUpdateProfileRequest({ request: webReq, env: {} });
            } else if (url.pathname === '/api/auth/delete-account') {
              response = await onDeleteAccountRequest({ request: webReq, env: {} });
            } else if (url.pathname.startsWith('/api/player/') && url.pathname.endsWith('/stats')) {
              const nickname = decodeURIComponent(
                url.pathname.replace(/^\/api\/player\//, '').replace(/\/stats$/, '')
              );
              response = await onPlayerStatsRequest({ request: webReq, params: { nickname }, env: loadDevVars() });
            } else if (url.pathname.startsWith('/api/users/by-slug/')) {
              const slug = decodeURIComponent(url.pathname.replace('/api/users/by-slug/', ''));
              response = await onBySlugRequest({ request: webReq, params: { slug }, env: loadDevVars() });
            } else if (url.pathname === '/api/users/profile') {
              response = await onUserProfileRequest({ request: webReq, env: loadDevVars() });
            } else if (url.pathname === '/api/og/profile') {
              response = await onOgProfileRequest({ request: webReq, env: loadDevVars() });
            } else if (url.pathname === '/api/subscription/status') {
              response = await onSubscriptionStatusRequest({ request: webReq, env: loadDevVars() });
            } else if (url.pathname === '/api/notes') {
              response = await onNotesRequest({ request: webReq, env: loadDevVars() });
            } else if (url.pathname === '/api/lobby/pro-users') {
              response = await onLobbyProUsersRequest({ request: webReq, env: loadDevVars() });
            } else if (url.pathname === '/api/admin/grant-pro') {
              response = await onGrantProRequest({ request: webReq, env: loadDevVars() });
            } else if (url.pathname === '/api/billing/create-checkout') {
              response = await onCreateCheckoutRequest({ request: webReq, env: loadDevVars() });
            } else if (url.pathname === '/api/webhooks/billing') {
              response = await onBillingWebhookRequest({ request: webReq, env: loadDevVars() });
            } else {
              response = await onCallbackRequest({ request: webReq });
            }

            res.statusCode = response.status;
            response.headers.forEach((val: string, key: string) => {
              res.setHeader(key, val);
            });
            const body = Buffer.from(await response.arrayBuffer());
            res.end(body);
            return;
          } catch (err) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            res.end(generateErrorHtml(String(err), 500, 'SERVER ERROR'));
            return;
          }
        }
        next();
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    faceitOAuthDevPlugin(),
    spa404Plugin(),
  ],
  build: {
    target: 'es2022',
    cssMinify: true,
    modulePreload: {
      polyfill: false,
    },
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/')) {
            return 'react-vendor';
          }
          if (id.includes('node_modules/lucide-react/')) {
            return 'icons';
          }
          if (id.includes('src/data/locales/')) {
            return 'feature-locales';
          }
        },
      },
    },
  },
});
