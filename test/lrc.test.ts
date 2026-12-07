import assert from 'node:assert/strict';
import { test } from 'node:test';

import { findLineIndex, parseLrc, plainToLines } from '../src/lyrics/lrc.ts';

test('parses basic LRC and skips metadata', () => {
  const lines = parseLrc(`[ar:Artist]
[ti:Title]
[00:01.00]first line
[00:05.50]second line
[01:02.345]third line`);
  assert.deepEqual(lines, [
    { timeMs: 1000, text: 'first line' },
    { timeMs: 5500, text: 'second line' },
    { timeMs: 62345, text: 'third line' },
  ]);
});

test('expands multiple timestamps on one line and sorts by time', () => {
  const lines = parseLrc(`[00:10.00][00:30.00]chorus
[00:20.00]verse`);
  assert.deepEqual(
    lines.map((l) => [l.timeMs, l.text]),
    [
      [10000, 'chorus'],
      [20000, 'verse'],
      [30000, 'chorus'],
    ],
  );
});

test('interprets 1–3 digit fractions of a second as milliseconds', () => {
  const lines = parseLrc(`[00:01.5]a
[00:01.05]b
[00:01.005]c
[00:02]d`);
  assert.deepEqual(
    lines.map((l) => l.timeMs),
    [1005, 1050, 1500, 2000],
  );
});

test('applies the offset tag (positive = earlier) and never goes below 0', () => {
  const lines = parseLrc(`[offset:+500]
[00:00.20]a
[00:02.00]b`);
  assert.deepEqual(
    lines.map((l) => l.timeMs),
    [0, 1500],
  );
});

test('keeps empty lines as instrumental gaps and removes word timings', () => {
  const lines = parseLrc(`[00:01.00]
[00:02.00]<00:02.00>hello <00:02.50>world`);
  assert.deepEqual(lines, [
    { timeMs: 1000, text: '' },
    { timeMs: 2000, text: 'hello world' },
  ]);
});

test('handles CRLF line endings', () => {
  assert.equal(parseLrc('[00:01.00]a\r\n[00:02.00]b\r\n').length, 2);
});

test('findLineIndex: before the first line is -1, otherwise the last line already started', () => {
  const lines = parseLrc(`[00:01.00]a
[00:05.00]b
[00:09.00]c`);
  assert.equal(findLineIndex(lines, 0), -1);
  assert.equal(findLineIndex(lines, 999), -1);
  assert.equal(findLineIndex(lines, 1000), 0);
  assert.equal(findLineIndex(lines, 4999), 0);
  assert.equal(findLineIndex(lines, 5000), 1);
  assert.equal(findLineIndex(lines, 100000), 2);
  assert.equal(findLineIndex([], 1000), -1);
});

test('plainToLines collapses consecutive blank lines into one', () => {
  assert.deepEqual(
    plainToLines('a\n\n\n\nb\n').map((l) => l.text),
    ['a', '', 'b', ''],
  );
});
