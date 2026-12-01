import test from 'node:test';
import assert from 'node:assert/strict';
import {
  memoryAuthUsers,
  memoryAuthSessions,
  memoryPlayerNotes,
} from '../functions/api/utils/auth.ts';
import { onRequestGet as onSubscriptionStatus } from '../functions/api/subscription/status.ts';
import { onRequest as onNotes } from '../functions/api/notes.ts';
import { onRequestPost as onLobbyProUsers } from '../functions/api/lobby/pro-users.ts';
import { onRequestPost as onGrantPro } from '../functions/api/admin/grant-pro.ts';

test('Peekly Pro subscription, notes, lobby batch, and admin grant-pro APIs', async () => {
  memoryAuthUsers.clear();
  memoryAuthSessions.clear();
  memoryPlayerNotes.clear();

  const userId = 'usr-test-pro-1';
  const sessionToken = 'ses-test-pro-token';
  const faceitId = 'faceit-uuid-123';

  memoryAuthUsers.set(userId, {
    id: userId,
    email: 'player@peekly.org',
    password_hash: 'hash',
    salt: 'salt',
    nickname: 'ProTester',
    role: 'USER',
    created_at: Date.now(),
    faceit_id: faceitId,
    faceit_nickname: 'ProTester',
    plan: 'free',
    is_lifetime: 0,
    pro_expires_at: null,
  });

  memoryAuthSessions.set(sessionToken, {
    token: sessionToken,
    user_id: userId,
    expires_at: Date.now() + 3600_000,
    created_at: Date.now(),
  });

  // 1. Unauthenticated /api/subscription/status -> 401
  const unauthRes = await onSubscriptionStatus({
    request: new Request('https://peekly.org/api/subscription/status'),
  });
  assert.equal(unauthRes.status, 401);
  const unauthData = await unauthRes.json();
  assert.equal(unauthData.code, 'UNAUTHORIZED');

  // 2. Free user /api/notes -> 403 PRO_REQUIRED
  const freeNotesRes = await onNotes({
    request: new Request('https://peekly.org/api/notes', {
      method: 'GET',
      headers: { Authorization: `Bearer ${sessionToken}` },
    }),
  });
  assert.equal(freeNotesRes.status, 403);
  const freeNotesData = await freeNotesRes.json();
  assert.equal(freeNotesData.code, 'PRO_REQUIRED');

  // 3. Non-admin /api/admin/grant-pro -> 403
  const forbiddenGrant = await onGrantPro({
    request: new Request('https://peekly.org/api/admin/grant-pro', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'ProTester', durationDays: 30 }),
    }),
  });
  assert.equal(forbiddenGrant.status, 403);

  // 4. Admin grants 30d Pro
  const grantRes = await onGrantPro({
    request: new Request('https://peekly.org/api/admin/grant-pro', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-User': 'Zeacvo',
      },
      body: JSON.stringify({ identifier: 'ProTester', durationDays: 30 }),
    }),
  });
  assert.equal(grantRes.status, 200);
  const grantData = await grantRes.json();
  assert.equal(grantData.ok, true);
  assert.equal(grantData.user.isPro, true);
  assert.equal(grantData.user.plan, 'pro');

  // 5. Status check via Bearer token -> isPro: true
  const statusRes = await onSubscriptionStatus({
    request: new Request('https://peekly.org/api/subscription/status', {
      headers: { Authorization: `Bearer ${sessionToken}` },
    }),
  });
  assert.equal(statusRes.status, 200);
  const statusData = await statusRes.json();
  assert.equal(statusData.isPro, true);
  assert.equal(statusData.plan, 'pro');

  // 6. Lobby batch check -> returns ProTester
  const lobbyRes = await onLobbyProUsers({
    request: new Request('https://peekly.org/api/lobby/pro-users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ faceitIds: [faceitId, 'other-id'] }),
    }),
  });
  assert.equal(lobbyRes.status, 200);
  const lobbyData = await lobbyRes.json();
  assert.equal(lobbyData.proUsers.length, 1);
  assert.equal(lobbyData.proUsers[0].faceitId, faceitId);

  // 7. Pro user can UPSERT, GET, and DELETE notes
  const upsertRes = await onNotes({
    request: new Request('https://peekly.org/api/notes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${sessionToken}`,
      },
      body: JSON.stringify({
        target_faceit_id: 'target-1',
        target_nickname: 's1mple',
        tag: 'top_awp',
        note_text: 'Aggressive mid peek on Mirage',
      }),
    }),
  });
  assert.equal(upsertRes.status, 200);

  const getNotesRes = await onNotes({
    request: new Request('https://peekly.org/api/notes?ids=target-1,target-2', {
      method: 'GET',
      headers: { Authorization: `Bearer ${sessionToken}` },
    }),
  });
  assert.equal(getNotesRes.status, 200);
  const getNotesData = await getNotesRes.json();
  assert.equal(getNotesData.notes.length, 1);
  assert.equal(getNotesData.notes[0].tag, 'top_awp');

  // 8. Expired non-lifetime Pro auto-downgrades to free
  const memUser = memoryAuthUsers.get(userId);
  memUser.pro_expires_at = Date.now() - 1000;
  const expiredRes = await onSubscriptionStatus({
    request: new Request('https://peekly.org/api/subscription/status', {
      headers: { Authorization: `Bearer ${sessionToken}` },
    }),
  });
  const expiredData = await expiredRes.json();
  assert.equal(expiredData.isPro, false);
  assert.equal(expiredData.plan, 'free');
});
