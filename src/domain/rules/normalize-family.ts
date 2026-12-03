const DROP_SUFFIX = /\s+(ransom(wares?)?|decryptor|decrypter|cryptor)\s*$/i;
const NOISE = /\b(ransomware|ransom|new|v\d+(\.\d+)*)\b/gi;

export function slugify(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function canonicalFamily(raw: string): string {
  const cleaned = raw.replace(DROP_SUFFIX, '').replace(/\s+/g, ' ').trim();
  return cleaned.length > 0 ? cleaned : raw.trim();
}

export function familyKey(raw: string): string {
  return slugify(canonicalFamily(raw).replace(NOISE, ' '));
}
