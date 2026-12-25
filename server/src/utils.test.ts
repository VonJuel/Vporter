import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePriority, parseStatus, positiveInt, requiredText, safeExternalUrl } from './utils.js';
import { HttpError } from './types.js';

test('validates priority and status', () => {
  assert.equal(parsePriority('critical'), 'critical');
  assert.equal(parseStatus('in_progress'), 'in_progress');
  assert.throws(() => parsePriority('urgent'), HttpError);
  assert.throws(() => parseStatus('deleted'), HttpError);
});

test('validates and trims required text', () => {
  assert.equal(requiredText('  Ошибка сети  ', 'Заголовок', 4, 20), 'Ошибка сети');
  assert.throws(() => requiredText('ab', 'Заголовок', 4, 20), HttpError);
});

test('clamps pagination limits and checks external URLs', () => {
  assert.equal(positiveInt('500', 12, 100), 100);
  assert.equal(positiveInt('-2', 12, 100), 12);
  assert.equal(safeExternalUrl('https://github.com/VonJuel/Vporter'), 'https://github.com/VonJuel/Vporter');
  assert.throws(() => safeExternalUrl('javascript:alert(1)'), HttpError);
});
