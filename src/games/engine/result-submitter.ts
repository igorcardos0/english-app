"use client";

// Envio do resultado da partida, independente do componente (continua se o aluno sair da tela):
// guarda no localStorage ANTES de enviar, espera o tempo mínimo do servidor, envia, reenvia 2 s / 5 s / 10 s e
// no evento `online`, depois só manual. Resposta definitiva (concluída, recusada ou sessão já encerrada) apaga o
// pendente. Contrato O2-FE-02 §2; jogos/README.md › Estados do envio.
import { completeGameSessionAction } from "@/lib/study/actions";
import type { GameResultPayload } from "@/lib/study/types";

import { RETRY_DELAYS_MS, type PendingResult } from "./logic";
import { recordStageRun, removePending, savePending } from "./storage";

export type SubmitState =
  | { status: "waiting" }
  | { status: "sending" }
  | { status: "retrying"; attempt: number }
  | { status: "failed" }
  | { status: "done"; result: GameResultPayload }
  | { status: "rejected"; message: string }
  | { status: "discarded"; message: string };

type Job = {
  entry: PendingResult;
  state: SubmitState;
  attempt: number;
  timer: ReturnType<typeof setTimeout> | null;
  inFlight: boolean;
};

type CompleteFn = typeof completeGameSessionAction;

const jobs = new Map<string, Job>();
const listeners = new Map<string, Set<(state: SubmitState) => void>>();
let complete: CompleteFn = completeGameSessionAction;
let onlineBound = false;

function emit(job: Job, state: SubmitState) {
  job.state = state;
  for (const cb of listeners.get(job.entry.sessionId) ?? []) cb(state);
}

function isFinal(state: SubmitState): boolean {
  return state.status === "done" || state.status === "rejected" || state.status === "discarded";
}

function bindOnline() {
  if (onlineBound || typeof window === "undefined") return;
  onlineBound = true;
  window.addEventListener("online", () => {
    for (const job of jobs.values()) {
      if (job.state.status === "failed" || job.state.status === "retrying") send(job);
    }
  });
}

function scheduleRetry(job: Job) {
  const delay = RETRY_DELAYS_MS[job.attempt];
  if (delay === undefined) {
    emit(job, { status: "failed" });
    return;
  }
  job.attempt += 1;
  emit(job, { status: "retrying", attempt: job.attempt });
  job.timer = setTimeout(() => send(job), delay);
}

async function send(job: Job) {
  if (job.inFlight || isFinal(job.state)) return;
  if (job.timer) clearTimeout(job.timer);
  job.timer = null;
  job.inFlight = true;
  emit(job, { status: "sending" });
  const { entry } = job;
  try {
    const res = await complete({ sessionId: entry.sessionId, ...entry.payload });
    if (res.ok) {
      removePending(entry.sessionId);
      if (res.result.status === "rejected") {
        emit(job, { status: "rejected", message: res.result.message });
      } else {
        if (entry.mode === "stage" && entry.stageId && res.result.status === "completed") {
          recordStageRun(entry.stageId, {
            slug: entry.slug,
            sessionId: entry.sessionId,
            perfect: entry.perfect,
            payload: res.result,
          });
        }
        emit(job, { status: "done", result: res.result });
      }
    } else if (!res.retryable) {
      removePending(entry.sessionId);
      emit(job, { status: "discarded", message: res.message });
    } else {
      scheduleRetry(job);
    }
  } catch {
    scheduleRetry(job);
  } finally {
    job.inFlight = false;
  }
}

/**
 * Agenda o envio de uma partida encerrada. `waitMs` = quanto falta para o tempo mínimo do servidor.
 * Chamar de novo para a mesma sessão não duplica o envio.
 */
export function submitResult(entry: PendingResult, waitMs: number): void {
  bindOnline();
  if (jobs.has(entry.sessionId)) return;
  savePending(entry);
  const job: Job = {
    entry,
    state: { status: "waiting" },
    attempt: 0,
    timer: null,
    inFlight: false,
  };
  jobs.set(entry.sessionId, job);
  emit(job, job.state);
  job.timer = setTimeout(() => send(job), Math.max(0, waitMs));
}

/** "Tentar de novo" manual (ou rede voltou). */
export function retrySubmit(sessionId: string): void {
  const job = jobs.get(sessionId);
  if (!job || isFinal(job.state)) return;
  job.attempt = 0;
  void send(job);
}

export function getSubmitState(sessionId: string): SubmitState | null {
  return jobs.get(sessionId)?.state ?? null;
}

export function isSubmitting(sessionId: string): boolean {
  return jobs.has(sessionId);
}

export function subscribeSubmit(sessionId: string, cb: (state: SubmitState) => void): () => void {
  let set = listeners.get(sessionId);
  if (!set) {
    set = new Set();
    listeners.set(sessionId, set);
  }
  set.add(cb);
  return () => {
    set.delete(cb);
  };
}

/** Só para testes: troca a ação e limpa o estado do módulo. */
export function __resetSubmitterForTests(fn?: CompleteFn): void {
  for (const job of jobs.values()) if (job.timer) clearTimeout(job.timer);
  jobs.clear();
  listeners.clear();
  complete = fn ?? completeGameSessionAction;
}
