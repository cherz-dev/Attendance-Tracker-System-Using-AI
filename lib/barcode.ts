/** Extract one unambiguous class roll from decoder output; never guess missing digits. */
export function cleanBarcodeDisplay(raw: string): string {
  const value = String(raw || "").toUpperCase();
  const matches = [...new Set(value.match(/A24AID[0-9]{1,5}(?![0-9])/g) || [])];
  return matches.length === 1 ? matches[0] : "";
}
export function barcodeCandidates(raw: string): string[] {
  const value = cleanBarcodeDisplay(raw);
  return value ? [value] : [];
}
