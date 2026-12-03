function srgb(channel) {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex) {
  const value = hex.replace('#', '');
  const r = Number.parseInt(value.slice(0, 2), 16);
  const g = Number.parseInt(value.slice(2, 4), 16);
  const b = Number.parseInt(value.slice(4, 6), 16);
  return 0.2126 * srgb(r) + 0.7152 * srgb(g) + 0.0722 * srgb(b);
}

export function contrastRatio(foreground, background) {
  const a = luminance(foreground);
  const b = luminance(background);
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  return (lighter + 0.05) / (darker + 0.05);
}

export function readTokens(cssText, selector) {
  const start = cssText.indexOf(selector);
  if (start === -1) throw new Error(`selector ${selector} tidak ditemukan`);
  const open = cssText.indexOf('{', start);
  const close = cssText.indexOf('}', open);
  const block = cssText.slice(open + 1, close);

  const tokens = {};
  for (const line of block.split(';')) {
    const match = line.match(/--([\w-]+)\s*:\s*(#[0-9a-fA-F]{3,8})/);
    if (match) tokens[match[1]] = match[2];
  }
  return tokens;
}
