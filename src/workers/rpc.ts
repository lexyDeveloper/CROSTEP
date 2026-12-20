/** 3.5: llamadas a workers con tiempo máximo y cancelación (9.3.11). */
export function serve(handlers: Record<string, (...args: never[]) => unknown>, transferOf?: (result: unknown) => Transferable[]): void {
  self.onmessage = async (e: MessageEvent<{ id: number; method: string; args: never[] }>) => {
    const { id, method, args } = e.data;
    try {
      const fn = Object.hasOwn(handlers, method) ? handlers[method] : undefined;
      if (!fn) throw new Error('method');
      const result = await fn(...args);
      self.postMessage({ id, result }, transferOf ? transferOf(result) : []);
    } catch (err) {
      const x = err as { code?: string; detail?: string };
      self.postMessage({ id, error: { code: x.code ?? 'internal', detail: x.detail ?? '' } });
    }
  };
}

export class WorkerClient {
  private worker: Worker | null = null;
  private seq = 0;
  private pending = new Map<number, { resolve: (v: never) => void; reject: (e: Error) => void; timer: ReturnType<typeof setTimeout> }>();
  constructor(private factory: () => Worker, private timeout = 90_000) {}

  call<T>(method: string, ...args: unknown[]): Promise<T> {
    if (!this.worker) {
      this.worker = this.factory();
      this.worker.onmessage = (e: MessageEvent<{ id: number; result?: unknown; error?: { code: string; detail: string } }>) => {
        const p = this.pending.get(e.data.id);
        if (!p) return;
        this.pending.delete(e.data.id);
        clearTimeout(p.timer);
        if (e.data.error) p.reject(Object.assign(new Error(e.data.error.code), e.data.error));
        else p.resolve(e.data.result as never);
      };
      this.worker.onerror = () => this.cancel('internal');
    }
    const id = ++this.seq;
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => this.cancel('timeout'), this.timeout);
      this.pending.set(id, { resolve: resolve as (v: never) => void, reject, timer });
      this.worker!.postMessage({ id, method, args });
    });
  }

  cancel(code = 'cancelled'): void {
    this.worker?.terminate();
    this.worker = null;
    for (const p of this.pending.values()) {
      clearTimeout(p.timer);
      p.reject(Object.assign(new Error(code), { code }));
    }
    this.pending.clear();
  }
}
