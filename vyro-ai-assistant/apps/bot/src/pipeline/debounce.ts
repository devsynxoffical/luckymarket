/**
 * Debounce (spec 7.1): messages that arrive close together are answered together.
 * Each new message restarts the wait for its key. When the wait ends, all buffered items are handed over at once.
 */
export class Debouncer<T> {
  private buffers = new Map<string, { items: T[]; timer: ReturnType<typeof setTimeout> | null }>();

  constructor(private readonly onFlush: (key: string, items: T[]) => void) {}

  /** Number of keys that still wait. */
  get size(): number {
    return this.buffers.size;
  }

  push(key: string, item: T, waitMs: number): void {
    const buf = this.buffers.get(key) ?? { items: [], timer: null };
    buf.items.push(item);
    if (buf.timer) clearTimeout(buf.timer);
    this.buffers.set(key, buf);
    const flush = () => {
      this.buffers.delete(key);
      this.onFlush(key, buf.items);
    };
    if (waitMs <= 0) flush();
    else buf.timer = setTimeout(flush, waitMs);
  }
}
