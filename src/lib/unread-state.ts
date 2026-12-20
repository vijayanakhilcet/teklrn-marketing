type Listener = (count: number) => void;
let count = 0;
const listeners = new Set<Listener>();

export function getUnread(): number {
  return count;
}
export function setUnread(c: number): void {
  count = c;
  listeners.forEach((l) => l(c));
}
export function subscribeUnread(l: Listener): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}
