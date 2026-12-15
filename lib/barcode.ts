/** Pull clean roll candidates from noisy camera/decoder text. */
export function barcodeCandidates(raw: string): string[] {
  const upper = String(raw || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  if (!upper) return [];

  const out = new Set<string>();
  out.add(upper);

  // Typical college roll: A24AID14, A24CS012, etc.
  const patterned = upper.match(/[A-Z]\d{2}[A-Z]{2,5}\d{2,5}/g) || [];
  for (const m of patterned) out.add(m);

  // Sometimes junk is prefixed: J121A24AID14 → take trailing slices
  for (let len = 7; len <= 14 && len <= upper.length; len++) {
    out.add(upper.slice(-len));
  }

  // Strip leading junk letters before first digit block (e.g. J121A24AID14)
  const fromLetterDigit = upper.match(/[A-Z]\d{2}[A-Z0-9]{4,12}/);
  if (fromLetterDigit) out.add(fromLetterDigit[0]);

  return [...out];
}

export function cleanBarcodeDisplay(raw: string): string {
  const list = barcodeCandidates(raw);
  // Prefer a patterned roll if present
  const patterned = list.find((c) => /^[A-Z]\d{2}[A-Z]{2,5}\d{2,5}$/.test(c));
  return patterned || list[0] || String(raw).trim().toUpperCase();
}
