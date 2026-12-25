import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { parseQualification } from "../../src/lib/events/qualification.ts";

test("répondre aux questions ne change jamais le statut : la qualification se fait par appel", () => {
  const source = readFileSync(new URL("../../src/actions/events.actions.ts", import.meta.url), "utf8");
  const start = source.indexOf("export async function qualifyRequest");
  assert.notEqual(start, -1);
  const body = source.slice(start, source.indexOf("\n}", start));
  assert.match(body, /\$set: answers/);
  assert.doesNotMatch(body, /status|scheduleInviteStage/);
});

test("les deux réponses sont obligatoires et prises dans la liste", () => {
  const valid = { salesTracking: "Dans un cahier", timing: "Ce mois-ci" };
  assert.deepEqual(parseQualification(valid), valid);
  for (const input of [null, undefined, {}, { ...valid, timing: "" }, { ...valid, salesTracking: "Autre" }, { ...valid, timing: { $ne: null } }]) {
    assert.equal(parseQualification(input), null);
  }
});
