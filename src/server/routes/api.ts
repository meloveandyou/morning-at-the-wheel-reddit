import { Hono } from 'hono';
import { redis, reddit } from '@devvit/web/server';
import {
  SAVE_KEYS,
  type LeaderboardResponse,
  type Potter,
  type SaveKey,
  type SaveRequest,
  type SaveResponse,
} from '../../shared/api';

/* Each player's progress (orders, coins, shop items and gallery) is kept per Reddit account,
   so it follows them between posts and devices. Logged-out visitors can play but nothing is kept. */
const MAX_VALUE = 200_000;
const BOARD = 'leaderboard:orders';
const saveKey = (username: string, key: SaveKey) => `save:${username}:${key}`;
const isSaveKey = (k: unknown): k is SaveKey =>
  typeof k === 'string' && (SAVE_KEYS as readonly string[]).includes(k);

export const api = new Hono();

api.get('/save', async (c) => {
  const username = (await reddit.getCurrentUsername()) ?? null;
  const data: SaveResponse['data'] = {};
  if (username) {
    const values = await Promise.all(SAVE_KEYS.map((k) => redis.get(saveKey(username, k))));
    SAVE_KEYS.forEach((k, i) => {
      const v = values[i];
      if (v) data[k] = v;
    });
  }
  return c.json<SaveResponse>({ type: 'save', username, data });
});

api.post('/save', async (c) => {
  const username = await reddit.getCurrentUsername();
  if (!username) return c.json({ status: 'error', message: 'Not logged in' }, 401);
  const body = await c.req.json<SaveRequest>().catch(() => null);
  if (!body || !isSaveKey(body.key) || typeof body.value !== 'string' || body.value.length > MAX_VALUE) {
    return c.json({ status: 'error', message: 'Bad save' }, 400);
  }
  await redis.set(saveKey(username, body.key), body.value);
  if (body.key === 'wheel-orders-v1') {
    try {
      const done = Number(JSON.parse(body.value).done);
      if (Number.isFinite(done) && done > 0) {
        await redis.zAdd(BOARD, { member: username, score: Math.floor(done) });
      }
    } catch {
      /* a save the game wrote badly still counts as saved; it just doesn't touch the board */
    }
  }
  return c.json({ status: 'ok' });
});

api.get('/leaderboard', async (c) => {
  const username = await reddit.getCurrentUsername();
  const rows = await redis.zRange(BOARD, 0, 4, { by: 'rank', reverse: true });
  const top: Potter[] = rows.map((r) => ({ username: r.member, orders: r.score }));
  let me: Potter | null = null;
  if (username) {
    const score = await redis.zScore(BOARD, username);
    if (score !== undefined && score !== null) me = { username, orders: score };
  }
  return c.json<LeaderboardResponse>({ type: 'leaderboard', top, me });
});
