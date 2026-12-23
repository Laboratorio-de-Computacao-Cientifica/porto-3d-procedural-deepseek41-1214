import type { PortEvent } from "../types/index.ts";

type Handler = (payload?: unknown) => void;

/** Barramento de eventos simples para desacoplar simulação, UI e cena. */
export class EventBus {
  private handlers = new Map<string, Set<Handler>>();
  private history: Array<{ event: string; time: number; payload?: unknown }> = [];

  on(event: PortEvent | string, handler: Handler): () => void {
    let set = this.handlers.get(event);
    if (!set) {
      set = new Set();
      this.handlers.set(event, set);
    }
    set.add(handler);
    return () => set!.delete(handler);
  }

  emit(event: PortEvent | string, payload?: unknown): void {
    this.history.push({ event, time: Date.now(), payload });
    if (this.history.length > 200) this.history.shift();
    const set = this.handlers.get(event);
    if (!set) return;
    for (const h of set) h(payload);
  }

  getHistory(): ReadonlyArray<{ event: string; time: number; payload?: unknown }> {
    return this.history;
  }
}
