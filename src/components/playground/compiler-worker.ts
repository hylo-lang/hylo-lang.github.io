/** A worker that loads the compiler and answers every `CompilerWorkerRequest`, one at a time. */
import { load } from '@hylo-lang/hylo-wasm';
import type { CompilerWorkerMessage, CompilerWorkerRequest } from './protocol';

const send = (message: CompilerWorkerMessage, transfer: Transferable[] = []): void =>
  self.postMessage(message, { transfer });

const loading = load((loaded) => send({ type: 'progress', loaded })).then(async (compiler) => {
  // The first request loads the standard library, which the reader's should not have to wait for.
  await compiler.compile({ files: {}, stopAfter: 'parsing' });
  return compiler;
});

loading.then(
  () => send({ type: 'ready' }),
  (error: unknown) => send({ type: 'failed', error: String(error) }),
);

self.onmessage = async ({ data: { id, request } }: MessageEvent<CompilerWorkerRequest>) => {
  const compiler = await loading;
  const start = performance.now();
  try {
    const { executable, ...output } = await compiler.compile(request);
    const compilation = { ...output, milliseconds: performance.now() - start };
    send(
      { type: 'result', id, compilation, executable },
      executable === undefined ? [] : [executable.buffer],
    );
  } catch (thrown) {
    const error = thrown instanceof Error ? thrown.message : String(thrown);
    const compilation = { diagnostics: [], artifacts: {}, error, milliseconds: 0 };
    send({ type: 'result', id, compilation });
  }
};
