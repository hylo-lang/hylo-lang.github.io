/** What a page and its workers (`compiler-worker.ts`, `program-worker.ts`) say to each other. */
import type { Compilation as CompilerOutput, Execution, Request } from '@hylo-lang/hylo-wasm';

/** What compiling a request produced, besides the executable. */
export interface Compilation extends Omit<CompilerOutput, 'executable'> {
  /** A failure that is not a diagnostic of the program, such as a crash of the compiler. */
  error?: string;
  /** How long compiling took, in milliseconds. */
  milliseconds: number;
}

/** A message to the compiler worker: compile `request`. */
export interface CompilerWorkerRequest {
  /** An identifier the answer carries. */
  id: number;
  request: Request;
}

/** A message from the compiler worker. */
export type CompilerWorkerMessage =
  /** The compiler is downloading, and `loaded` bytes of it have arrived. */
  | { type: 'progress'; loaded: number }
  /** The compiler is ready to serve requests. */
  | { type: 'ready' }
  /** The compiler failed to load, for the reason `error` gives. */
  | { type: 'failed'; error: string }
  /** The answer to the request `id`. */
  | {
      type: 'result';
      id: number;
      compilation: Compilation;
      executable?: Uint8Array<ArrayBuffer>;
    };

/** A message to the program worker: run `executable`. */
export interface ProgramWorkerRequest {
  /** An identifier the answer carries. */
  id: number;
  executable: Uint8Array<ArrayBuffer>;
}

/** The program worker's answer to a request. */
export type ProgramWorkerResult =
  /** The program ran: it returned, exited, or trapped. */
  | { type: 'ran'; id: number; execution: Execution }
  /** The program could not be run, for the reason `error` gives. */
  | { type: 'failed'; id: number; error: string };
