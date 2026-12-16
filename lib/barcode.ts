/** Accept only a single complete class roll, with optional AIM identifier and Code 39 delimiters. */
export function cleanBarcodeDisplay(raw: string): string {
  const value = String(raw || "").trim().toUpperCase().replace(/^\][A-Z][0-9]/, "").trim().replace(/^\*+|\*+$/g, "").trim();
  return /^A24AID\d{1,5}$/.test(value) ? value : "";
}
export function barcodeCandidates(raw: string): string[] {
  const value = cleanBarcodeDisplay(raw);
  return value ? [value] : [];
}
