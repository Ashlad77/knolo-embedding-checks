// Synthetic labels and questions. The answer key stays out of the embedded text.
export const tasks = [
  [
    'gate',
    'The front gate is chained. Call the building manager for a one-time access code.',
    'Who can let the driver through the locked entrance?',
  ],
  [
    'ice',
    'The freezer failed during transit. Discard the thawed cartons and dispatch replacements in dry ice.',
    'What should happen to the defrosted goods?',
  ],
  [
    'locker',
    'The parcel locker keypad is broken. Collect the box at the staffed counter with the pickup slip.',
    'Where can I collect a package if the locker will not open?',
  ],
  [
    'bell',
    'There is a sleeping infant upstairs. Use the side door and do not ring the bell.',
    'What avoids waking the baby at drop-off?',
  ],
  [
    'return',
    'An unwanted jacket came back with its tags attached. Email a prepaid return label and offer another size.',
    'How does a customer exchange a coat that did not fit?',
  ],
  [
    'vat',
    'The tax number is missing from the invoice. Accounting will issue a corrected PDF to the billing contact.',
    'Which team can amend a receipt to include the VAT ID?',
  ],
  [
    'bike',
    'The bike chain broke near the depot. Move the remaining deliveries to the spare cargo bicycle.',
    'How can the courier finish the route after a mechanical failure?',
  ],
  [
    'access',
    'The recipient uses a wheelchair. Arrange a step-free handover at the street-level ramp.',
    'Where is the accessible meeting point for someone unable to climb stairs?',
  ],
  [
    'date',
    'The recipient is on holiday. Postpone delivery until Monday afternoon and remove the weekend slot.',
    'When should we reschedule the visit for the traveller?',
  ],
  [
    'glass',
    'The mirror shattered in its crate. Photograph the damage and send the pictures to the claims desk.',
    'What evidence is needed for a broken mirror?',
  ],
  [
    'duplicate',
    'Two shipping labels share the same tracking number. Void both and print distinct barcodes.',
    'How should staff correct repeated tracking identifiers?',
  ],
  [
    'ferry',
    'High winds cancelled the island crossing. Hold all seaside consignments until the next ferry runs.',
    'What happens when the boat cannot sail due to weather?',
  ],
];

export const passage =
  'Routine depot log. The shift team counted the sealed cartons again and updated the dispatch sheet before closing the warehouse. ';
export const block = passage.repeat(32).trim();
export const history = Array(5).fill(block).join('\n\n');
export const whole = tasks.map(([, note]) => history + '\n\n' + note);
export const keys = tasks.map(([id]) => id);

function dot(x, y) {
  if (!x.length || x.length !== y.length) throw new Error('shape mismatch');
  return x.reduce((n, v, i) => n + v * y[i], 0);
}

export function cosine(x, y) {
  const s = dot(x, y) / Math.sqrt(dot(x, x) * dot(y, y));
  if (!Number.isFinite(s)) throw new Error('invalid cosine');
  return s;
}

// An index keeps all the passages for a given case. Give it the score of
// its best passage, then publish six-decimal scores to make ties auditable.
export function scores(queries, documents) {
  return queries.map((q) =>
    documents.map((chunks) =>
      Number(Math.max(...chunks.map((v) => cosine(q, v))).toFixed(6)),
    ),
  );
}

export function grade(matrix) {
  const n = matrix.length;
  if (n < 2) throw new Error('need at least two examples');
  const details = matrix.map((row, i) => {
    if (row.length !== n || !row.every(Number.isFinite))
      throw new Error('bad score matrix');
    const best = Math.max(...row);
    const leaders = row.flatMap((s, j) => (s === best ? [j] : []));
    return {
      first: leaders[0] === i,
      last: leaders.at(-1) === i,
      tie: leaders.length > 1,
    };
  });
  return {
    uniqueCorrect: details.filter((x) => x.first && !x.tie).length,
    ties: details.filter((x) => x.tie).length,
    firstWins: details.filter((x) => x.first).length,
    lastWins: details.filter((x) => x.last).length,
    correctnessFlips: details.filter((x) => x.first !== x.last).length,
    total: n,
  };
}
