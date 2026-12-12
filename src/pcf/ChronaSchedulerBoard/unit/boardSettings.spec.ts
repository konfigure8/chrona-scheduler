/**
 * Scheduler settings inside the board (SchedulerBoard/boardSettings.ts): the board reads again at once after a save of
 * the settings and after a setup is activated, and after nothing else. A refused save or activation reads nothing.
 */
import assert from "node:assert/strict";

import { ACTIVATE_ACTION, activatingThenRead, savingThenRead } from "../SchedulerBoard/boardSettings";

void (async (): Promise<void> => {
  // A save that is done: the row's save runs with the changes, then the board reads, once.
  {
    const heard: string[] = [];
    const save = savingThenRead(
      async (changes) => {
        heard.push(`save ${JSON.stringify(changes)}`);
      },
      () => heard.push("read"),
    );
    await save({ chr_boardlayout: 2 });
    assert.deepEqual(heard, ['save {"chr_boardlayout":2}', "read"]);
  }

  // A save that is refused: its own sentence reaches the settings, and the board reads nothing.
  {
    let reads = 0;
    const save = savingThenRead(
      async () => {
        throw new Error("You don't have permission to change this scheduler.");
      },
      () => {
        reads += 1;
      },
    );
    await assert.rejects(save({ chr_name: "North" }), /permission to change this scheduler/);
    assert.equal(reads, 0);
  }

  // An activation that is done: the board reads. The answer goes back as it came.
  {
    let reads = 0;
    const answer = { ok: true, outputs: { ResultJson: "{}" }, status: 200 };
    const call = activatingThenRead(
      async (_request: { name: string }) => answer,
      () => {
        reads += 1;
      },
    );
    assert.equal(await call({ name: ACTIVATE_ACTION }), answer);
    assert.equal(reads, 1);
    // A draft saved, a check and a read of the setup are no change the board draws.
    for (const name of ["chr_AdapterSaveDraft", "chr_AdapterCheckDraft", "chr_AdapterDescribe"]) {
      await call({ name });
    }
    assert.equal(reads, 1);
  }

  // An activation that is refused, or that nothing answered: the board reads nothing and the refusal goes back.
  {
    let reads = 0;
    const refused = { error: { code: "400", message: "The setup has a problem." }, ok: false, outputs: {}, status: 400 };
    const call = activatingThenRead(
      async (_request: { name: string }) => refused,
      () => {
        reads += 1;
      },
    );
    assert.equal(await call({ name: ACTIVATE_ACTION }), refused);
    assert.equal(reads, 0);
  }

  console.log("boardSettings.spec: ok");
})().catch((problem: unknown) => {
  console.error(problem);
  process.exit(1);
});
