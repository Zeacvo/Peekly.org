/**
 * Cloudflare Pages Function: GET /api/og/profile?id=<nickname>
 * Generates a 1200x630 PNG OpenGraph preview card for Telegram, Discord, and X.
 */

import { ImageResponse, GoogleFont, cache, type ImageResponseOptions } from '@cf-wasm/og';
import { fetchPublicPlayerProfile, type PlayerLookupEnv } from '../utils/playerProfile.ts';

interface EventContext {
  request: Request;
  env?: PlayerLookupEnv;
  waitUntil?: (promise: Promise<unknown>) => void;
}

function getLevelAccent(level: number | null): string {
  if (!level) return '#FFFFFF';
  if (level >= 8) return '#FF5500';
  if (level >= 4) return '#FFC800';
  return '#E5E5E5';
}

function getLevelTierLabel(level: number | null, elo: number | null): string {
  if (elo && elo >= 2001) return 'CHALLENGER TIER';
  if (!level) return 'UNRANKED';
  if (level === 10) return 'LEVEL 10 ELITE';
  if (level >= 8) return 'HIGH ELO DIVISION';
  if (level >= 4) return 'COMPETITIVE TIER';
  return 'ENTRY DIVISION';
}

async function fetchSafeAvatarDataUri(avatarUrl: string): Promise<string | null> {
  if (!avatarUrl) return null;
  if (avatarUrl.startsWith('data:image/png;base64,') || avatarUrl.startsWith('data:image/jpeg;base64,')) {
    return avatarUrl;
  }
  if (!avatarUrl.startsWith('http://') && !avatarUrl.startsWith('https://')) {
    return null;
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1800);
    const res = await fetch(avatarUrl, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return null;
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (!contentType.includes('image/png') && !contentType.includes('image/jpeg') && !contentType.includes('image/jpg')) {
      return null;
    }
    const buf = await res.arrayBuffer();
    if (buf.byteLength > 1024 * 1024) return null; // skip >1MB avatars
    const bytes = new Uint8Array(buf);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    const base64 = btoa(binary);
    const mime = contentType.includes('image/png') ? 'image/png' : 'image/jpeg';
    return `data:${mime};base64,${base64}`;
  } catch {
    return null;
  }
}

export const onRequestGet = async (context: EventContext): Promise<Response> => {
  try {
    if (typeof context.waitUntil === 'function') {
      try {
        cache.setExecutionContext(context as unknown as Parameters<typeof cache.setExecutionContext>[0]);
      } catch {}
    }

    const url = new URL(context.request.url);
    const idParam =
      url.searchParams.get('id') ||
      url.searchParams.get('nickname') ||
      url.searchParams.get('slug') ||
      'Zeacvo';

    const profile = await fetchPublicPlayerProfile(idParam, context.env);

    const nickname = profile?.nickname || idParam.trim() || 'Player';
    const elo = profile?.elo ?? null;
    const level = profile?.level ?? null;
    const kd = profile?.kd ?? null;
    const winrate = profile?.winrate ?? null;
    const matches = profile?.matches ?? null;
    const country = profile?.country ? profile.country.toUpperCase() : null;
    const isOwner = profile?.role?.toUpperCase() === 'OWNER';
    const isPro = Boolean(profile?.isPro || String(profile?.plan || '').toLowerCase() === 'pro');
    const levelAccent = getLevelAccent(level);

    const avatarDataUri = profile?.avatar ? await fetchSafeAvatarDataUri(profile.avatar) : null;

    // Load Inter font with graceful fallback to built-in defaultFont if Google Fonts is unreachable
    let fonts: ImageResponseOptions['fonts'] = undefined;
    try {
      fonts = [
        new GoogleFont('Inter', { weight: 400 }),
        new GoogleFont('Inter', { weight: 700 }),
      ];
    } catch {
      fonts = undefined;
    }

    const eloDisplay = elo != null ? elo.toLocaleString('en-US') : '—';
    const levelDisplay = level != null ? String(level) : '—';
    const kdDisplay = kd != null ? kd : '—';
    const thirdStatLabel = winrate != null ? 'WIN RATE' : 'TIER STATUS';
    const thirdStatValue = winrate != null ? `${winrate}%` : `LVL ${levelDisplay}`;
    const thirdStatSub =
      winrate != null
        ? matches
          ? `${matches} MATCHES`
          : 'CS2 LIFETIME'
        : getLevelTierLabel(level, elo);

    const cardNode = {
      type: 'div',
      props: {
        style: {
          display: 'flex',
          flexDirection: 'column',
          width: '100%',
          height: '100%',
          backgroundColor: '#000000',
          padding: '40px',
          fontFamily: 'Inter, sans-serif',
          color: '#FFFFFF',
        },
        children: [
          {
            type: 'div',
            props: {
              style: {
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                width: '100%',
                height: '100%',
                backgroundColor: '#090909',
                border: '2px solid #222228',
                padding: '44px 48px',
              },
              children: [
                // Top Brand Bar
                {
                  type: 'div',
                  props: {
                    style: {
                      display: 'flex',
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      width: '100%',
                      paddingBottom: '28px',
                      borderBottom: '1px solid #1A1A1F',
                    },
                    children: [
                      {
                        type: 'div',
                        props: {
                          style: {
                            display: 'flex',
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: '14px',
                          },
                          children: [
                            // Peekly Eye Logo SVG
                            {
                              type: 'svg',
                              props: {
                                width: '34',
                                height: '34',
                                viewBox: '0 0 24 24',
                                fill: 'none',
                                children: [
                                  {
                                    type: 'path',
                                    props: {
                                      d: 'M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5z',
                                      stroke: '#FFFFFF',
                                      strokeWidth: '1.8',
                                    },
                                  },
                                  {
                                    type: 'circle',
                                    props: {
                                      cx: '12',
                                      cy: '12',
                                      r: '3.2',
                                      fill: '#FF5500',
                                    },
                                  },
                                ],
                              },
                            },
                            {
                              type: 'span',
                              props: {
                                style: {
                                  fontSize: '24px',
                                  fontWeight: 700,
                                  letterSpacing: '0.12em',
                                  color: '#FFFFFF',
                                },
                                children: 'PEEKLY',
                              },
                            },
                            {
                              type: 'span',
                              props: {
                                style: {
                                  fontSize: '14px',
                                  fontWeight: 400,
                                  color: '#929292',
                                  marginLeft: '8px',
                                  paddingLeft: '14px',
                                  borderLeft: '1px solid #222228',
                                },
                                children: 'CS2 FACEIT PROFILE',
                              },
                            },
                          ],
                        },
                      },
                      {
                        type: 'div',
                        props: {
                          style: {
                            display: 'flex',
                            alignItems: 'center',
                            backgroundColor: '#000000',
                            border: '1px solid #222228',
                            padding: '8px 16px',
                            fontSize: '15px',
                            color: '#929292',
                          },
                          children: `peekly.org/id/${nickname}`,
                        },
                      },
                    ],
                  },
                },

                // Middle Player Identity Row
                {
                  type: 'div',
                  props: {
                    style: {
                      display: 'flex',
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      width: '100%',
                      paddingTop: '24px',
                      paddingBottom: '24px',
                    },
                    children: [
                      {
                        type: 'div',
                        props: {
                          style: {
                            display: 'flex',
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: '28px',
                          },
                          children: [
                            // Avatar Box
                            {
                              type: 'div',
                              props: {
                                style: {
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  width: '124px',
                                  height: '124px',
                                  backgroundColor: '#000000',
                                  border: '2px solid #222228',
                                  overflow: 'hidden',
                                },
                                children: avatarDataUri
                                  ? [
                                      {
                                        type: 'img',
                                        props: {
                                          src: avatarDataUri,
                                          width: 124,
                                          height: 124,
                                          style: {
                                            width: '124px',
                                            height: '124px',
                                            objectFit: 'cover',
                                          },
                                        },
                                      },
                                    ]
                                  : [
                                      {
                                        type: 'svg',
                                        props: {
                                          width: '56',
                                          height: '56',
                                          viewBox: '0 0 24 24',
                                          fill: 'none',
                                          children: [
                                            {
                                              type: 'circle',
                                              props: {
                                                cx: '12',
                                                cy: '8',
                                                r: '4',
                                                stroke: '#FFFFFF',
                                                strokeWidth: '1.75',
                                              },
                                            },
                                            {
                                              type: 'path',
                                              props: {
                                                d: 'M4 20c0-3.5 3.6-6 8-6s8 2.5 8 6',
                                                stroke: '#FFFFFF',
                                                strokeWidth: '1.75',
                                              },
                                            },
                                          ],
                                        },
                                      },
                                    ],
                              },
                            },
                            // Nickname + Badges
                            {
                              type: 'div',
                              props: {
                                style: {
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '12px',
                                },
                                children: [
                                  {
                                    type: 'div',
                                    props: {
                                      style: {
                                        fontSize: nickname.length > 14 ? '42px' : '54px',
                                        fontWeight: 700,
                                        color: '#FFFFFF',
                                        lineHeight: 1.05,
                                      },
                                      children: nickname,
                                    },
                                  },
                                  {
                                    type: 'div',
                                    props: {
                                      style: {
                                        display: 'flex',
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        gap: '10px',
                                      },
                                      children: [
                                        ...(country
                                          ? [
                                              {
                                                type: 'span',
                                                props: {
                                                  style: {
                                                    backgroundColor: '#000000',
                                                    border: '1px solid #222228',
                                                    color: '#FFFFFF',
                                                    fontSize: '14px',
                                                    fontWeight: 700,
                                                    padding: '5px 12px',
                                                  },
                                                  children: country,
                                                },
                                              },
                                            ]
                                          : []),
                                        {
                                          type: 'span',
                                          props: {
                                            style: {
                                              backgroundColor: '#000000',
                                              border: '1px solid #222228',
                                              color: '#929292',
                                              fontSize: '14px',
                                              fontWeight: 700,
                                              padding: '5px 12px',
                                            },
                                            children: 'FACEIT CS2',
                                          },
                                        },
                                        ...(isPro
                                          ? [
                                              {
                                                type: 'span',
                                                props: {
                                                  style: {
                                                    backgroundColor: '#FF5500',
                                                    border: '1px solid #FF5500',
                                                    color: '#000000',
                                                    fontSize: '14px',
                                                    fontWeight: 700,
                                                    padding: '5px 12px',
                                                  },
                                                  children: 'PRO',
                                                },
                                              },
                                            ]
                                          : []),
                                        ...(isOwner
                                          ? [
                                              {
                                                type: 'span',
                                                props: {
                                                  style: {
                                                    backgroundColor: '#000000',
                                                    border: '1px solid #FF5500',
                                                    color: '#FF5500',
                                                    fontSize: '14px',
                                                    fontWeight: 700,
                                                    padding: '5px 12px',
                                                  },
                                                  children: 'OWNER',
                                                },
                                              },
                                            ]
                                          : []),
                                      ],
                                    },
                                  },
                                ],
                              },
                            },
                          ],
                        },
                      },

                      // Right: Skill Level Badge
                      {
                        type: 'div',
                        props: {
                          style: {
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: '124px',
                            height: '124px',
                            backgroundColor: '#000000',
                            border: `2px solid ${levelAccent}`,
                          },
                          children: [
                            {
                              type: 'span',
                              props: {
                                style: {
                                  fontSize: '13px',
                                  fontWeight: 700,
                                  color: '#929292',
                                  letterSpacing: '0.12em',
                                },
                                children: 'LEVEL',
                              },
                            },
                            {
                              type: 'span',
                              props: {
                                style: {
                                  fontSize: '56px',
                                  fontWeight: 700,
                                  color: levelAccent,
                                  lineHeight: 1.0,
                                  marginTop: '4px',
                                },
                                children: levelDisplay,
                              },
                            },
                          ],
                        },
                      },
                    ],
                  },
                },

                // Bottom Stats Grid (Flexbox)
                {
                  type: 'div',
                  props: {
                    style: {
                      display: 'flex',
                      flexDirection: 'row',
                      gap: '20px',
                      width: '100%',
                    },
                    children: [
                      // Stat 1: ELO
                      {
                        type: 'div',
                        props: {
                          style: {
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            flex: 1,
                            backgroundColor: '#000000',
                            border: '1px solid #1A1A1F',
                            padding: '22px 26px',
                          },
                          children: [
                            {
                              type: 'span',
                              props: {
                                style: {
                                  fontSize: '13px',
                                  fontWeight: 700,
                                  color: '#929292',
                                  letterSpacing: '0.1em',
                                },
                                children: 'FACEIT ELO',
                              },
                            },
                            {
                              type: 'span',
                              props: {
                                style: {
                                  fontSize: '46px',
                                  fontWeight: 700,
                                  color: '#FFFFFF',
                                  marginTop: '6px',
                                  lineHeight: 1.05,
                                },
                                children: eloDisplay,
                              },
                            },
                            {
                              type: 'span',
                              props: {
                                style: {
                                  fontSize: '13px',
                                  color: '#929292',
                                  marginTop: '8px',
                                },
                                children: 'COMPETITIVE RATING',
                              },
                            },
                          ],
                        },
                      },

                      // Stat 2: K/D Ratio
                      {
                        type: 'div',
                        props: {
                          style: {
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            flex: 1,
                            backgroundColor: '#000000',
                            border: '1px solid #1A1A1F',
                            padding: '22px 26px',
                          },
                          children: [
                            {
                              type: 'span',
                              props: {
                                style: {
                                  fontSize: '13px',
                                  fontWeight: 700,
                                  color: '#929292',
                                  letterSpacing: '0.1em',
                                },
                                children: 'K/D RATIO',
                              },
                            },
                            {
                              type: 'span',
                              props: {
                                style: {
                                  fontSize: '46px',
                                  fontWeight: 700,
                                  color: '#FFFFFF',
                                  marginTop: '6px',
                                  lineHeight: 1.05,
                                },
                                children: kdDisplay,
                              },
                            },
                            {
                              type: 'span',
                              props: {
                                style: {
                                  fontSize: '13px',
                                  color: '#929292',
                                  marginTop: '8px',
                                },
                                children: profile?.hs_percent ? `HS ${profile.hs_percent}%` : 'AVERAGE K/D',
                              },
                            },
                          ],
                        },
                      },

                      // Stat 3: Win Rate or Skill Tier
                      {
                        type: 'div',
                        props: {
                          style: {
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            flex: 1,
                            backgroundColor: '#000000',
                            border: '1px solid #1A1A1F',
                            padding: '22px 26px',
                          },
                          children: [
                            {
                              type: 'span',
                              props: {
                                style: {
                                  fontSize: '13px',
                                  fontWeight: 700,
                                  color: '#929292',
                                  letterSpacing: '0.1em',
                                },
                                children: thirdStatLabel,
                              },
                            },
                            {
                              type: 'span',
                              props: {
                                style: {
                                  fontSize: '46px',
                                  fontWeight: 700,
                                  color: levelAccent,
                                  marginTop: '6px',
                                  lineHeight: 1.05,
                                },
                                children: thirdStatValue,
                              },
                            },
                            {
                              type: 'span',
                              props: {
                                style: {
                                  fontSize: '13px',
                                  color: '#929292',
                                  marginTop: '8px',
                                },
                                children: thirdStatSub,
                              },
                            },
                          ],
                        },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    };

    const imgResponse = await ImageResponse.async(
      cardNode as unknown as Parameters<typeof ImageResponse.async>[0],
      {
        width: 1200,
        height: 630,
        fonts,
        headers: {
          'Cache-Control': 'public, max-age=300, s-maxage=300',
          'Access-Control-Allow-Origin': '*',
        },
      }
    );

    return imgResponse;
  } catch (err) {
    return new Response(`OG image error: ${String(err)}`, { status: 500 });
  }
};

export const onRequest = onRequestGet;
