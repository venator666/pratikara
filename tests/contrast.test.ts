import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { contrastRatio, readTokens } from '../src/domain/rules/contrast.ts';

const css = readFileSync('web/assets/css/tokens.css', 'utf8');
const light = readTokens(css, ':root');
const dark = readTokens(css, "html[data-theme='dark']");

const TEXT_PAIRS = [
  ['ink', 'paper'],
  ['ink', 'surface'],
  ['muted', 'paper'],
  ['muted', 'surface'],
  ['accent', 'paper'],
  ['accent', 'surface'],
];

const NON_TEXT_PAIRS = [
  ['ok', 'paper'],
  ['partial', 'paper'],
  ['none', 'paper'],
];

function check(pairs, tokens, theme, minimum, label) {
  const failures = [];
  for (const [fg, bg] of pairs) {
    const fgValue = tokens[fg];
    const bgValue = tokens[bg];
    if (!fgValue || !bgValue) {
      failures.push(`${theme}: token ${fg} atau ${bg} tidak ditemukan`);
      continue;
    }
    const ratio = contrastRatio(fgValue, bgValue);
    if (ratio < minimum) {
      failures.push(`${theme}: ${fg} (${fgValue}) di atas ${bg} (${bgValue}) = ${ratio.toFixed(2)}:1, minimum ${minimum}:1`);
    }
  }
  assert.equal(failures.length, 0, `${label}\n  ${failures.join('\n  ')}`);
}

test('kontras teks memenuhi WCAG AA 4.5:1 di tema terang', () => {
  check(TEXT_PAIRS, light, 'terang', 4.5, 'pasangan teks tema terang gagal');
});

test('kontras teks memenuhi WCAG AA 4.5:1 di tema gelap', () => {
  check(TEXT_PAIRS, dark, 'gelap', 4.5, 'pasangan teks tema gelap gagal');
});

test('kontras non-teks memenuhi 3:1 di kedua tema', () => {
  check(NON_TEXT_PAIRS, light, 'terang', 3, 'pasangan non-teks tema terang gagal');
  check(NON_TEXT_PAIRS, dark, 'gelap', 3, 'pasangan non-teks tema gelap gagal');
});

test('kedua tema mendeklarasikan token yang sama', () => {
  const lightKeys = Object.keys(light).sort();
  const darkKeys = Object.keys(dark).sort();
  assert.deepEqual(darkKeys, lightKeys, 'token tema gelap tidak sama dengan tema terang');
});
