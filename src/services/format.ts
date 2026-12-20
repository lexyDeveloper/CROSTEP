import type { FormatApi } from '../workers/format.worker.ts';
import { WorkerClient } from '../workers/rpc.ts';

const client = new WorkerClient(() => new Worker(new URL('../workers/format.worker.ts', import.meta.url), { type: 'module' }));
export const format = <K extends keyof FormatApi>(method: K, ...args: Parameters<FormatApi[K]>) =>
  client.call<Awaited<ReturnType<FormatApi[K]>>>(method, ...args);
export const cancelFormat = () => client.cancel();
