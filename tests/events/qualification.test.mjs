import assert from "node:assert/strict";
import test from "node:test";

import { isQualified, parseQualification } from "../../src/lib/events/qualification.ts";

test("« tout de suite » et « ce mois-ci » qualifient, « plus tard » non", () => {
  assert.equal(isQualified("Tout de suite"), true);
  assert.equal(isQualified("Ce mois-ci"), true);
  assert.equal(isQualified("Plus tard"), false);
});

test("les deux réponses sont obligatoires et prises dans la liste", () => {
  const valid = { salesTracking: "Dans un cahier", timing: "Ce mois-ci" };
  assert.deepEqual(parseQualification(valid), valid);
  for (const input of [null, undefined, {}, { ...valid, timing: "" }, { ...valid, salesTracking: "Autre" }, { ...valid, timing: { $ne: null } }]) {
    assert.equal(parseQualification(input), null);
  }
});
