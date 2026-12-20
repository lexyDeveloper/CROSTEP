import type { MeshApi } from '../workers/mesh.worker.ts';
import { WorkerClient } from '../workers/rpc.ts';
const client = new WorkerClient(() => new Worker(new URL('../workers/mesh.worker.ts', import.meta.url), { type: 'module' }), 30_000);
export const meshes = (...args: Parameters<MeshApi['meshes']>) => client.call<ReturnType<MeshApi['meshes']>>('meshes', ...args);
export const cancelMeshes = () => client.cancel();
