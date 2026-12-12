/*
 * Scheduler settings inside the board (Matt 2026-11-25: "ruled: Settings open inside the board"): what the board adds
 * to the settings' host so it reads again at once after a change the board draws. No React and no package code, so
 * it is tested as it is (unit/boardSettings.spec.ts).
 */

/** The setup action that makes a draft the scheduler's setup: after it the board's rows, bars and settings may differ. */
export const ACTIVATE_ACTION = "chr_AdapterActivate";

/** The part of an action's answer this file reads. */
interface Answer {
  readonly ok: boolean;
}

/**
 * A save of the scheduler's row that tells the board once it is done: the board reads its settings again at once. A
 * save that is refused or fails tells nothing and rejects as it did, so the settings show the failure and the board
 * stays as it was. Closing the dialog without a save calls nothing.
 */
export function savingThenRead(save: (changes: Record<string, unknown>) => Promise<void>, read: () => void): (changes: Record<string, unknown>) => Promise<void> {
  return async (changes) => {
    await save(changes);
    read();
  };
}

/**
 * The caller of the setup actions that tells the board once an activation is done: the board then reads its setup
 * again, without a page reload. Every other action, and an activation that is refused or fails, tells nothing; each
 * answer goes back unchanged.
 */
export function activatingThenRead<Request extends { readonly name: string }, Result extends Answer>(
  call: (request: Request) => Promise<Result>,
  read: () => void,
): (request: Request) => Promise<Result> {
  return async (request) => {
    const answer = await call(request);
    if (answer.ok && request.name === ACTIVATE_ACTION) {
      read();
    }
    return answer;
  };
}
