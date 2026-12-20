/** « 2026 - 2026 » → « Exercice 2026 » ; « 2025 - 2026 » → « Exercice 2025-2026 ». */
export function exerciseLabel(label: string): string {
  const [a, b] = label.split(" - ");
  return !b || a === b ? `Exercice ${a}` : `Exercice ${a}-${b}`;
}
