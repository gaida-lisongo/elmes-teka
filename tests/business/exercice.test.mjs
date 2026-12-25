import test from "node:test";
import assert from "node:assert/strict";
import { currentExercise, exerciceDays, exercicePeriod, monthOf, overlapMatch, periodError, suggestedMonth } from "../../src/lib/business/exercice.ts";

const overlaps = (a, b) => { const m = overlapMatch(a); return b.debut <= m.debut.$lte && b.fin >= m.fin.$gte; };

test("décembre 2026 finit le 30 novembre 2027", () => {
  const p = exercicePeriod("2026-12");
  assert.equal(p.debut.toISOString(), "2026-12-01T00:00:00.000Z");
  assert.equal(p.fin.toISOString(), "2027-11-30T23:59:59.999Z");
  assert.equal(p.slug, "2026-12-2027-11");
  assert.equal(p.label, "du 1er décembre 2026 au 30 novembre 2027");
});
test("janvier garde l'année civile et l'ancien lien", () => {
  const p = exercicePeriod("2027-01");
  assert.equal(p.fin.toISOString(), "2027-12-31T23:59:59.999Z");
  assert.equal(p.slug, "2027-2027");
});
test("mars 2027 finit le 29 février 2028 (année bissextile)", () => {
  assert.equal(exercicePeriod("2027-03").fin.toISOString().slice(0, 10), "2028-02-29");
});
test("un mois mal écrit est refusé", () => {
  for (const bad of ["2026-13", "2026-00", "2026-12-01", "26-12", "", null, undefined, { $gt: "" }]) assert.equal(exercicePeriod(bad), null);
});
test("les exercices qui se touchent passent, ceux qui se croisent non", () => {
  const a = exercicePeriod("2026-01");
  assert.equal(overlaps(a, exercicePeriod("2027-01")), false);
  assert.equal(overlaps(a, exercicePeriod("2026-12")), true);
  assert.equal(overlaps(exercicePeriod("2026-12"), exercicePeriod("2027-12")), false);
});
test("période finie ou trop lointaine refusée", () => {
  const now = new Date("2026-12-27T14:00:00Z");
  assert.equal(periodError(exercicePeriod("2026-12"), now), null);
  assert.ok(periodError(exercicePeriod("2025-01"), now));
  assert.ok(periodError(exercicePeriod("2029-02"), now));
});
test("mois proposé : en cours, ou à la suite du dernier exercice", () => {
  const now = new Date("2026-12-27T14:00:00Z");
  assert.equal(suggestedMonth([], now), "2026-12");
  assert.equal(suggestedMonth([exercicePeriod("2026-01").fin], now), "2027-01");
  assert.equal(suggestedMonth(["2026-12-31T00:00:00.000Z"], now), "2027-01");
  assert.equal(suggestedMonth(["2025-12-31T23:59:59.999Z"], now), "2026-12");
  assert.equal(monthOf(new Date("2026-12-31T23:30:00Z")), "2027-01");
});
test("les jours affichés ne dépendent pas du fuseau de l'appareil", () => {
  const p = exercicePeriod("2026-12");
  assert.deepEqual(exerciceDays(p.debut, p.fin, "2-digit"), { debut: "01/12/2026", fin: "30/11/2027" });
  assert.equal(exerciceDays("2025-12-31T23:00:00Z", p.fin, "2-digit").debut, "01/01/2026");
});
test("l'exercice en cours passe avant celui préparé pour plus tard", () => {
  const now = new Date("2026-12-27T14:00:00Z");
  const next = { status: "ACTIVE", startDate: "2027-01-01T00:00:00Z" };
  const open = { status: "ACTIVE", startDate: "2026-01-01T00:00:00Z" };
  assert.equal(currentExercise([next, open], now), open);
  assert.equal(currentExercise([next], now), next);
  assert.equal(currentExercise([], now), null);
});
