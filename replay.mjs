// Rebuild from a fixed list of public notes. No model, user profile or Hub needed.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

const root = fileURLToPath(new URL('.', import.meta.url));
const release = join(root, 'pack');
const inputs = [
  ['missing endings', '01-endings', 'same 768 numbers'],
  ['oversize input', '02-oversize', 'HTTP 400'],
  ['ranking ties', '03-ranking', '0.426104'],
  ['paragraph pooling', '04-passages', '12/12 unique correct'],
  ['narrow margin', '05-margin', '0.006640'],
];
const bytes = (p) => readFileSync(p);
const json = (p) => JSON.parse(readFileSync(p, 'utf8'));
const sha = (data) => createHash('sha256').update(data).digest('hex');
const bin = (name) =>
  join(
    root,
    'node_modules',
    '@knolo',
    name,
    'bin',
    name === 'cli' ? 'knolo.mjs' : 'knolo-' + name + '.mjs',
  );
const dir = mkdtempSync(join(tmpdir(), 'knolo-endings-'));
const output = join(dir, 'output');
const config = join(output, 'knolo-mcp-shared.json');
const image = join(output, 'files.v5');
const env = {
  HOME: dir,
  USERPROFILE: dir,
  GROK_HOME: dir,
  TMP: dir,
  TEMP: dir,
  PATH: process.env.PATH,
  ...(process.env.SystemRoot && { SystemRoot: process.env.SystemRoot }),
};

function run(tool, ...args) {
  return execFileSync(process.execPath, [bin(tool), ...args], {
    env,
    cwd: dir,
    timeout: 30000,
    windowsHide: true,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function build() {
  const notes = join(dir, 'notes');
  mkdirSync(notes);
  for (const [, stem] of inputs) {
    const text = readFileSync(
      join(root, 'notes', stem + '.md'),
      'utf8',
    ).replaceAll('\r\n', '\n');
    writeFileSync(join(notes, stem + '.md'), text);
  }
  const spec = {
    output,
    grokHome: dir,
    agentId: 'demo',
    agents: ['demo'],
    scopes: {
      files: { roots: [notes] },
      skills: { roots: [] },
      memory: { roots: [] },
      transcripts: { roots: [] },
    },
  };
  writeFileSync(join(dir, 'box.json'), JSON.stringify(spec));
  const status = JSON.parse(run('box', 'build', '--config', 'box.json'));
  assert.deepEqual(
    status.map((s) => s.id),
    ['files'],
  );
  assert.equal(status[0].pinMatches, true);
  const { sha256, stateRoot } = json(config).mounts[0];
  assert.equal(sha(bytes(image)), sha256);
  assert.equal(stateRoot, status[0].stateRoot);
  return { sha256, stateRoot };
}

async function search() {
  const client = new Client({ name: 'ending-check', version: '1.0.0' });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [bin('mcp'), '--config', config],
    env,
    cwd: dir,
  });
  const ids = [];
  try {
    await client.connect(transport);
    for (const [query, stem, detail] of [
      ...inputs,
      ['zxqvjunipernebulassert'],
    ]) {
      const response = await client.callTool({
        name: 'knolo_search',
        arguments: { query, imageIds: ['files'] },
      });
      assert.notEqual(response.isError, true);
      const { hits, receipts } = response.structuredContent;
      assert.equal(hits.length, stem ? 1 : 0, query);
      assert.equal(receipts.length, 1);
      if (stem) {
        assert.equal(hits[0].imageId, 'files');
        assert.ok(
          hits[0].excerpt.startsWith('source: notes/' + stem + '.md\n'),
          query,
        );
        assert.ok(hits[0].excerpt.includes(detail), detail);
        assert.match(receipts[0].receiptId, /^qr_[0-9a-f]+$/);
        ids.push([query, receipts[0].receiptId]);
      }
      console.log(query + ' -> ' + (stem || 'no results'));
    }
  } finally {
    await client.close();
  }
  return ids;
}

function verify(file, pack, pin, expectedQuery) {
  const bundle = json(file);
  assert.deepEqual(bundle.redacted, { caller: true });
  assert.equal(bundle.receipt.query, expectedQuery);
  assert.equal(bundle.receipt.hitCount, 1);
  assert.ok(!Object.hasOwn(bundle.receipt, 'caller'));
  const checked = JSON.parse(
    run('cli', 'receipt', 'verify', file, '--pack', pack),
  );
  assert.equal(checked.ok, true);
  assert.equal(checked.decision, 'allow');
  assert.equal(checked.redactedCaller, true);
  assert.equal(checked.integrity, 'record-and-replay');
  assert.equal(checked.byteSha256, pin.sha256);
  assert.equal(checked.stateRoot, pin.stateRoot);
  assert.equal(checked.receiptId, bundle.receipt.receiptId);
  const cited = JSON.parse(run('cli', 'receipt', 'cite', file, '--pack', pack));
  assert.equal(cited.version, 'knolo-verified-answer-v1');
  assert.equal(cited.pack.byteSha256, pin.sha256);
  assert.equal(cited.pack.stateRoot, pin.stateRoot);
  return { checked, cited };
}

const args = process.argv.slice(2);
const record = args.length === 1 && args[0] === '--record';
try {
  if (args.length && !record)
    throw new Error('Usage: node replay.mjs [--record]');
  const pin = build();
  console.log(pin);
  if (!record) {
    assert.deepEqual(pin, json(join(release, 'pin.json')));
    const shipped = join(release, 'files.v5');
    assert.ok(bytes(shipped).equals(bytes(image)), 'pack bytes differ');
    assert.deepEqual(
      json(join(release, 'policy.json')),
      json(join(output, 'policy.json')),
    );
    const { checked, cited } = verify(
      join(release, 'ranking.json'),
      shipped,
      pin,
      'ranking ties',
    );
    assert.deepEqual(checked, json(join(release, 'verify.json')));
    assert.deepEqual(cited, json(join(release, 'cite.json')));
    console.log('Shipped bundle verified and citation reproduced.');
  }
  const ids = await search();
  let sample;
  for (const [query, id] of ids) {
    const file = join(dir, id + '.json');
    const exported = JSON.parse(
      run(
        'cli',
        'receipt',
        'export',
        id,
        '--config',
        config,
        '--out',
        file,
        '--redact',
      ),
    );
    assert.equal(exported.redactedCaller, true);
    const { checked, cited } = verify(file, image, pin, query);
    if (query === 'ranking ties') sample = { file, checked, cited };
    console.log('Verified and cited ' + query + ' (' + checked.integrity + ')');
  }
  if (record) {
    // mkdir fails if pack/ already exists. Never replace a published receipt.
    mkdirSync(release);
    const save = (stem, value) =>
      writeFileSync(
        join(release, stem + '.json'),
        JSON.stringify(value, null, 2) + '\n',
      );
    copyFileSync(image, join(release, 'files.v5'));
    copyFileSync(sample.file, join(release, 'ranking.json'));
    copyFileSync(join(output, 'policy.json'), join(release, 'policy.json'));
    save('pin', pin);
    save('verify', sample.checked);
    save('cite', sample.cited);
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
