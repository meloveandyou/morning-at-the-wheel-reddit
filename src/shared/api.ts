/** Keys the game saves under. Only these are stored for a player. */
export const SAVE_KEYS = ['wheel-orders-v1', 'wheel-gallery-v1'] as const;
export type SaveKey = (typeof SAVE_KEYS)[number];

export type SaveResponse = {
  type: 'save';
  username: string | null;
  data: Partial<Record<SaveKey, string>>;
};

export type SaveRequest = {
  key: SaveKey;
  value: string;
};

export type Potter = { username: string; orders: number };

export type LeaderboardResponse = {
  type: 'leaderboard';
  top: Potter[];
  me: Potter | null;
};
