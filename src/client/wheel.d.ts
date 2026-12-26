export function startWheel(store: {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}): void;
