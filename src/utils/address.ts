/**
 * Zero-dependency address validation & formatting helpers shared by frontend and backend.
 */
export const MOZAMBIQUE_PROVINCES = [
  'Maputo Cidade',
  'Matola / Maputo Província',
  'Gaza',
  'Inhambane',
  'Sofala (Beira)',
  'Manica',
  'Tete',
  'Zambézia',
  'Nampula',
  'Cabo Delgado',
  'Niassa',
  'Outro / Exterior',
] as const;

export function isValidAddressText(raw: string): boolean {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (cleaned.length < 5 || cleaned.length > 200) return false;
  const letters = cleaned.match(/[a-zA-ZÀ-ÿ]/g) ?? [];
  if (letters.length < 4) return false;
  const compact = cleaned.replace(/\s+/g, '');
  if (/^(.)\1{3,}$/i.test(compact)) return false;
  return true;
}

export function formatStructuredAddress(neighborhood: string, province: string): string {
  const n = neighborhood.trim().replace(/\s+/g, ' ');
  const p = province.trim();
  return p ? `${n}, ${p}` : n;
}
