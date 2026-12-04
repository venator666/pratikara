const node = document.getElementById('i18n');
export const strings = node ? JSON.parse(node.textContent) : {};

export function t(path, vars) {
  const value = path.split('.').reduce((acc, key) => (acc == null ? undefined : acc[key]), strings);
  const template = typeof value === 'string' ? value : path;
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, key) => (key in vars ? String(vars[key]) : match));
}

export const LANG = document.documentElement.lang;
