// O'zbekiston raqamlari: +998 XX XXX XX XX (9 ta raqam operator kodidan boshlab)

export function onlyDigits(value: string): string {
  return value.replace(/\D/g, "");
}

/** Kiritilgan matndan 998 bilan boshlanadigan 12 xonali raqam qaytaradi yoki null. */
export function normalizeUzPhone(value: string): string | null {
  let d = onlyDigits(value);
  if (d.length === 9) d = "998" + d;
  if (d.length === 12 && d.startsWith("998")) return d;
  return null;
}

/** Foydalanuvchi yozayotganda "+998 90 123 45 67" ko'rinishiga keltiradi. */
export function formatUzPhoneInput(value: string): string {
  let d = onlyDigits(value);
  if (d.startsWith("998")) d = d.slice(3);
  d = d.slice(0, 9);
  const parts = [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean);
  return "+998" + (parts.length ? " " + parts.join(" ") : " ");
}

export function prettyUzPhone(normalized: string): string {
  const d = normalized.slice(3);
  return `+998 ${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5, 7)} ${d.slice(7, 9)}`;
}
