import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('keeps the AI title, sidebar and controller on the same release', () => {
  const page = readFileSync('ai.html', 'utf8');
  const app = readFileSync('assets/js/xsus-ai/app.js', 'utf8');
  const version = app.match(/XSUS_APP_VERSION = "([0-9.]+)"/)[1];
  const label = 'XSUS AI V' + version.split('.').slice(0, 2).join('.');
  expect(page).toContain('<title>' + label + ' | THE X IDENTITY</title>');
  expect(page.split('xsus-sidebar-footer').at(-1).split('</aside>')[0]).toContain(label);
  expect(page).toContain('assets/js/xsus-ai/app.js?v=' + version);
  expect(page).not.toContain('XSUS AI V3');
});
