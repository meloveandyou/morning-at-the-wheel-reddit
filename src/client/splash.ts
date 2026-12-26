import { requestExpandedMode } from '@devvit/web/client';
import type { LeaderboardResponse } from '../shared/api';

const play = document.getElementById('play') as HTMLButtonElement;
play.addEventListener('click', (e) => {
  requestExpandedMode(e, 'game');
});

const orders = (n: number) => `${n} ${n === 1 ? 'order' : 'orders'}`;

async function showBoard(): Promise<void> {
  try {
    const res = await fetch('/api/leaderboard');
    if (!res.ok) return;
    const data = (await res.json()) as LeaderboardResponse;
    if (!data.top.length) return;
    const list = document.getElementById('top') as HTMLOListElement;
    data.top.forEach((p, i) => {
      const li = document.createElement('li');
      const name = document.createElement('span');
      const score = document.createElement('span');
      name.textContent = `${i + 1}. u/${p.username}`;
      score.textContent = orders(p.orders);
      li.append(name, score);
      list.append(li);
    });
    const me = document.getElementById('me') as HTMLParagraphElement;
    me.textContent = data.me ? `You: ${orders(data.me.orders)} filled` : '';
    (document.getElementById('board') as HTMLElement).hidden = false;
  } catch (err) {
    console.error('Could not load the leaderboard', err);
  }
}

void showBoard();
