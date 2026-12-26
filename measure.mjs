// Optional. Requires an already installed nomic-embed-text:latest. No downloads.
import { tasks, block, whole, keys, scores, grade } from './cases.mjs';

const url = 'http://127.0.0.1:11434/api/';
const model = 'nomic-embed-text:latest';
const response = (path, body) =>
  fetch(url + path, {
    ...(body && {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
    signal: AbortSignal.timeout(120000),
    redirect: 'error',
  });
async function read(path, body) {
  const res = await response(path, body);
  if (!res.ok) throw new Error(path + ': HTTP ' + res.status);
  return res.json();
}
const version = (await read('version')).version;
const installed = (await read('tags')).models.find((x) => x.name === model);
if (!installed)
  throw new Error('This probe needs ' + model + ' installed locally.');
const { model_info: info } = await read('show', { model });
const arch = info['general.architecture'];
const contextMetadata = info[arch + '.context_length'];
const dimension = info[arch + '.embedding_length'];
const doc = (s) => 'search_document: ' + s;
async function embed(input, strict = true) {
  const body = { model, input, ...(strict && { truncate: false }) };
  const { embeddings } = await read('embed', body);
  if (
    embeddings?.length !== input.length ||
    embeddings.some((x) => x.length !== dimension || !x.every(Number.isFinite))
  )
    throw new Error('invalid model output');
  return embeddings;
}

const queries = await embed(tasks.map(([, , q]) => 'search_query: ' + q));
const long = [];
for (let i = 0; i < whole.length; i += 2) {
  long.push(...(await embed(whole.slice(i, i + 2).map(doc), false)));
}
const strictCase = await response('embed', {
  model,
  input: [doc(whole[0])],
  truncate: false,
});
const detail = await strictCase.json();
if (
  !strictCase.ok &&
  !(strictCase.status === 400 && /context length/i.test(detail.error))
)
  throw new Error('unexpected rejection: ' + strictCase.status);

// Each record has five identical history paragraphs followed by one distinct
// resolution. Compute the repeated paragraph just once for max aggregation.
const [common, ...notes] = await embed(
  [block, ...tasks.map(([, text]) => text)].map(doc),
);
const groups = {
  whole: long.map((v) => [v]),
  separate: notes.map((v) => [common, v]),
  resolutionOnly: notes.map((v) => [v]),
};
const report = {
  model,
  digest: installed.digest,
  ollama: version,
  contextMetadata,
  dimension,
  strictSingleRecord: {
    http: strictCase.status,
    contextError: strictCase.status === 400,
  },
  uniqueWholeVectors: new Set(long.map((x) => JSON.stringify(x))).size,
  uniqueResolutionVectors: new Set(notes.map((x) => JSON.stringify(x))).size,
  keys,
  runs: {},
};
for (const [name, docs] of Object.entries(groups)) {
  const matrix = scores(queries, docs);
  report.runs[name] = { grade: grade(matrix), matrix };
}
console.log(JSON.stringify(report));
