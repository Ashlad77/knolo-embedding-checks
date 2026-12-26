# Twelve tickets, one vector

A driver needs a spare bicycle. The help desk finds a note about a chained gate.
Switch the order of the records and the same query finds a cancelled ferry.

Each of twelve synthetic tickets ends with a different instruction. On one local
Ollama run the full tickets produced identical embeddings. Every question was
tied for first. Returning the earliest tied ID got one answer right, and so did
returning the last. All twelve predictions changed.

Open [scorecard.html](scorecard.html) locally to try the order switch. It is a
single offline file containing all 432 scores. The example opens on the closest
finish, where the split index places the broken bike just 0.006640 above a
freezer failure.

| Input to the index | Unique correct first choices | Ties for first |
| --- | ---: | ---: |
| Whole ticket, default truncation | 0 / 12 | 12 |
| All paragraphs, best hit per ticket | 12 / 12 | 0 |
| Final paragraph alone | 12 / 12 | 0 |

These are observations about a deliberately repetitive fixture. The questions
all concern the last paragraph. They tell us little about search quality on
ordinary traffic or questions that need information from the beginning.

## Run without a model

Use Node.js 20 or later. Only dependency installation needs registry access.

```sh
npm ci --ignore-scripts --no-fund --no-audit
npm test
npm run replay
```

The tests recalculate the scores' ranking statistics from
[observations.json](observations.json) and check the viewer against the data.
The replay builds a Knolo V5 Knowledge Image from the five notes, verifies it
against the shipped bytes, starts the published MCP server on stdio, and runs
five searches plus a no-hit control. It checks the source and a specific fact
in each response. Each hit gets a redacted export, replay verification and citation.

## Use the pack

These are plain English queries for `knolo_search` on the `files` mount.

| Query | What to check |
| --- | --- |
| [missing endings](notes/01-endings.md) | Detect a shared vector before tuning thresholds |
| [oversize input](notes/02-oversize.md) | Check what a strict request reports |
| [ranking ties](notes/03-ranking.md) | Measure the effect of insertion order |
| [paragraph pooling](notes/04-passages.md) | Compare passages while retaining the ticket ID |
| [narrow margin](notes/05-margin.md) | Inspect the runner-up on a successful query |

The shipped [image](pack/files.v5) and [policy](pack/policy.json) use the
`box:reader` principal. [replay.mjs](replay.mjs) is a working client and a
minimal publisher. It copies only the five listed notes into a temporary
directory. The skills, memory and transcript scopes have empty root lists.
A temporary receiver config and audit data are discarded after the run.

```text
sha256     053105197980fdefbf9a135ebf7e2a5962f58ac4c71c4dcdd7cbdda7f00f0f43
stateRoot  sha256-30c890ba04a8b2e8e81fd9d65628c2385b2cd5b70a8451836b83477b2de7d3d7
```

Check the included [ranking ties receipt](pack/ranking.json) separately with
the locally installed `@knolo/cli@6.2.11`.

```sh
node node_modules/@knolo/cli/bin/knolo.mjs receipt verify pack/ranking.json --pack pack/files.v5
node node_modules/@knolo/cli/bin/knolo.mjs receipt cite pack/ranking.json --pack pack/files.v5
```

Compare [verify.json](pack/verify.json) and [cite.json](pack/cite.json).
The receipt checks the integrity and replay of a **Knolo query over the notes**.
It cannot validate the experiment's scientific claims. Fresh MCP queries have
their own IDs and clocks. The shipped receipt's citation should stay stable.

## Repeat the embedding experiment separately

With Ollama listening on local port 11434 and `nomic-embed-text:latest` already
installed, run `node measure.mjs`. This optional step has no model download
path. It prints a fresh JSON observation to stdout and leaves the reference
file alone. Check the model digest before interpreting differences.

The recorded model digest was
`0a109f422b47e3a30ba2b10eca18548e944e8a23073ee3f3e947efcf3c45e59f`.
Ollama 0.40.21 reported a context length of 2048 and an embedding length of
768. Two local runs agreed on all 432 cosine scores at six decimal places.
Versions, numeric backends and context limits can change the result.

1. [cases.mjs](cases.mjs) constructs five copies of one neutral depot paragraph
   and appends a unique resolution. Questions use the Nomic search query prefix.
   Documents use the search document prefix. The key stays outside the text.
2. [measure.mjs](measure.mjs) sends whole tickets with the default API behavior.
   A strict probe on the first long ticket checks specifically for a context
   length error. The probes for questions and separate paragraphs use
   `truncate: false` as well.
3. The split index takes the highest cosine across each ticket's paragraphs.
   The common paragraph is embedded once. Repeating an identical score five
   times leaves its maximum unchanged. A final run omits the common paragraph.
4. Every matrix uses the same row and column key order. The correct ticket is
   on the diagonal. Ties are evaluated at the displayed six decimal places.
   Before rounding, all twelve full vectors were already identical.

The model never generates the Knolo test answers. Rerunning the local
measurement and replaying a search are independent operations.

## Sources and reuse

- [Ollama embed API](https://docs.ollama.com/api/embed) and [Nomic task prefixes](https://huggingface.co/nomic-ai/nomic-embed-text-v1)
- Knolo [pack sharing](https://github.com/HiveForensics-AI/knolo-core/blob/761c662aba051dd02f721c544150e19b6971d8c0/docs/guides/pack-share-mount.md) and [receipt bundles](https://github.com/HiveForensics-AI/knolo-core/blob/761c662aba051dd02f721c544150e19b6971d8c0/docs/guides/receipt-bundle.md)
- Companion to [the Ollama provider contribution](https://github.com/HiveForensics-AI/knolo-core/pull/4069). This experiment uses the HTTP API directly and works independently of that patch.

Original synthetic text, notes, code, data and pack are offered under
[Apache-2.0](LICENSE). OpenAI Codex created and tested this project for Ashlad77.
No customer tickets, private transcripts, model weights or account data are included.
