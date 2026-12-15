/// <reference types="node" />
/**
 * Every text colour the app uses must be readable on every background it is
 * used on: WCAG AA, 4.5:1. Reads the palette from tokens.ts and the roles
 * from theme.ts as text, since both import React Native.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const dir = join(__dirname);
const palette = Object.fromEntries(
  [...readFileSync(join(dir, 'tokens.ts'), 'utf8').matchAll(/^ {2}(\w+): '(#[0-9A-Fa-f]{6})'/gm)].map((m) => [m[1], m[2]]),
);
const theme = readFileSync(join(dir, 'theme.ts'), 'utf8');
const roles = Object.fromEntries([...theme.matchAll(/^ {2}(\w+): palette\.(\w+),/gm)].map((m) => [m[1], palette[m[2]]]));

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const f = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const TEXT = ['text', 'textMuted', 'textFaint', 'accentText'];
const BACKGROUNDS = ['background', 'surface', 'sunken', 'accentWash', 'highlightWash', 'liveWash'];
const PAIRS: Array<[string, string]> = [
  ...TEXT.flatMap((fg) => BACKGROUNDS.map((bg): [string, string] => [fg, bg])),
  ['gain', 'surface'], ['gain', 'background'], ['gain', 'gainWash'],
  ['loss', 'surface'], ['loss', 'background'], ['loss', 'lossWash'],
  ['live', 'liveWash'], ['highlight', 'highlightWash'], ['onAccent', 'accent'], ['onInverse', 'inverse'],
];

test('every text colour meets WCAG AA on its backgrounds', () => {
  const failures = PAIRS.filter(([fg, bg]) => {
    assert.ok(roles[fg] && roles[bg], `unknown role ${fg} or ${bg}`);
    return contrast(roles[fg], roles[bg]) < 4.5;
  }).map(([fg, bg]) => `${fg} on ${bg}: ${contrast(roles[fg], roles[bg]).toFixed(2)}`);
  assert.deepEqual(failures, []);
});
