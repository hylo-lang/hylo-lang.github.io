/**
 * A worker that runs programs, apart from the compiler's, so that a page can stop a program by
 * terminating it without losing the compiler.
 */
import { run } from '@hylo-lang/hylo-wasm';
import type { ProgramWorkerRequest, ProgramWorkerResult } from './protocol';

const send = (result: ProgramWorkerResult): void => self.postMessage(result);

self.onmessage = async ({ data: { id, executable } }: MessageEvent<ProgramWorkerRequest>) => {
  try {
    send({ type: 'ran', id, execution: await run(executable) });
  } catch (error) {
    send({ type: 'failed', id, error: String(error) });
  }
};
