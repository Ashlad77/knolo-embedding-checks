import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { keys, tasks, whole, block, scores, cosine, grade } from './cases.mjs';

const report = JSON.parse(
  readFileSync(new URL('observations.json', import.meta.url), 'utf8'),
);
const { runs } = report;

test('each ticket changes only after the common history', () => {
  assert.deepEqual(keys, report.keys);
  assert.equal(new Set(keys).size, 12);
  for (const [i, text] of whole.entries()) {
    const paragraphs = text.split('\n\n');
    assert.equal(paragraphs.pop(), tasks[i][1]);
    assert.deepEqual(paragraphs, Array(5).fill(block));
  }
});

test('score a document by its closest passage even if every similarity is negative', () => {
  const q = [[1, 0]];
  const docs = [
    [
      [-3, 4],
      [-1, 0],
    ],
    [
      [1, 0],
      [0, 1],
    ],
  ];
  assert.deepEqual(scores(q, docs), [[-0.6, 1]]);
  assert.throws(() => cosine([1], [1, 0]), /shape/);
  assert.throws(() => cosine([0], [1]), /cosine/);
  assert.throws(() => grade([[1, 0], [1]]), /matrix/);
});

test('a correct answer in a tied group is ambiguous', () => {
  assert.deepEqual(
    grade([
      [1, 1, 0],
      [0, 1, 0],
      [1, 1, 0],
    ]),
    {
      uniqueCorrect: 1,
      ties: 2,
      firstWins: 2,
      lastWins: 1,
      correctnessFlips: 1,
      total: 3,
    },
  );
});

test('regrade all stored similarity rows without running an embedding model', () => {
  for (const { matrix, grade: expected } of Object.values(runs)) {
    assert.equal(matrix.length, keys.length);
    assert.ok(matrix.flat().every((n) => Math.abs(n) <= 1));
    assert.deepEqual(grade(matrix), expected);
  }
  assert.equal(report.strictSingleRecord.http, 400);
  assert.equal(report.strictSingleRecord.contextError, true);
  assert.equal(report.uniqueWholeVectors, 1);
  assert.equal(report.uniqueResolutionVectors, 12);
  assert.deepEqual(runs.whole.grade, {
    uniqueCorrect: 0,
    ties: 12,
    firstWins: 1,
    lastWins: 1,
    correctnessFlips: 2,
    total: 12,
  });
  assert.ok(runs.whole.matrix.every((row) => new Set(row).size === 1));
  assert.ok(
    runs.whole.matrix[keys.indexOf('bell')].every((n) => n === 0.426104),
  );
  assert.equal(runs.separate.grade.uniqueCorrect, 12);
  assert.equal(runs.resolutionOnly.grade.uniqueCorrect, 12);
});

test('adding the common passage never lowers any score and raises at least one', () => {
  const before = runs.resolutionOnly.matrix.flat(),
    after = runs.separate.matrix.flat();
  assert.ok(before.every((v, i) => after[i] >= v));
  assert.ok(before.some((v, i) => after[i] > v));
});

test('recover both the lowest margin and the runner-up from the matrix', () => {
  const leads = runs.separate.matrix.map((row, i) => {
    const [first, next] = [...row].sort((a, b) => b - a);
    return {
      query: keys[i],
      runnerUp: keys[row.indexOf(next)],
      lead: (first - next).toFixed(6),
    };
  });
  assert.deepEqual(leads.sort((a, b) => a.lead - b.lead)[0], {
    query: 'bike',
    runnerUp: 'ice',
    lead: '0.006640',
  });
});

test('the portable viewer embeds the same tickets and all three score matrices', () => {
  const html = readFileSync(new URL('scorecard.html', import.meta.url), 'utf8');
  const [, data] = html.match(
    /<script id="data" type="application\/json">([\s\S]+?)<\/script>/,
  );
  assert.deepEqual(JSON.parse(data), { tasks, runs });
});
