// node scripts/generate-revision-study.mjs ../temporal-correctness
// Source rankings: kenchengkc/temporal-correctness@b3cdbee8681a0f90445f79bd8ea4b973d40c8028
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";

if (!process.argv[2]) throw new Error("Pass the path to the Revision Index checkout");
const root = join(process.argv[2], "examples/sklearn_history");
const report = JSON.parse(gunzipSync(readFileSync(join(root, "report.json.gz"))));
const trace = readFileSync(join(root, "delayed.jsonl"), "utf8").trim().split("\n").map(line => JSON.parse(line));
const byId = new Map(trace.map(row => [row.id, row.hits]));
assert.equal(byId.size, trace.length);
assert.equal(report.k, 5);
const key = hit => hit.id + "@" + report.versions[hit.revision];
const rows = report.queries.filter(row => row.snapshot === "1.7.2").map(row => {
  const published = row.as_of.map(key);
  const returned = byId.get(row.id).map(key);
  assert.equal(new Set(published).size, 5);
  assert.equal(new Set(returned).size, 5);
  assert.deepEqual(returned, row.observed.map(key));
  const searchable = row.searchable.map(key);
  assert.deepEqual(returned, searchable);
  assert.deepEqual(row.as_of.filter(hit => !returned.includes(key(hit))).map(key),
    row.as_of.filter(hit => hit.outcome === "pending").map(key));
  return { id: row.id.split("@")[0], text: row.text, published, searchable, returned };
});
assert.equal(new Set(rows.map(q => q.id)).size, 30);
const misses = rows.map(q => q.published.filter(hit => !q.returned.includes(hit)).length);
const missingHits = misses.reduce((total, count) => total + count, 0);
assert.equal(missingHits, 35);
assert.equal(misses.filter(count => count > 0).length, 19);
// The gallery follows the first question in the study, where one pending
// embedding moves the other four results up by one rank.
const [example] = rows;
assert.equal(example.id, "rolling-validation");
assert.equal(example.published[0], "sklearn.model_selection.TimeSeriesSplit@1.7.2");
assert.deepEqual(example.published.slice(1), example.returned.slice(0, 4));
const preview = {
  questions: rows.length,
  publishedHits: rows.length * report.k - missingHits,
  published: example.published,
  returned: example.returned,
};
// The experiment regression test checks these rows against exact rational calculations.
const panel = readFileSync(join(root, "TRANSFER.md"), "utf8").split("\n");
const start = panel.indexOf("| Repairs | Uniform | Recurring | Question out | Module out | Hindsight |");
assert.ok(start >= 0, "missing aggregate trial table");
const trials = panel.slice(start + 2, start + 6).map(line => {
  const [budget, uniform, recurring, question, module] = line.split("|").slice(1, -1).map(Number);
  assert.ok([uniform, recurring, question, module].every(n => n >= 0 && n <= 900));
  return { budget, uniform, recurring, question, module };
});
assert.deepEqual(trials.map(t => t.budget), [0, 5, 10, 15]);
for (const [name, data] of Object.entries({ queries: rows, preview, trials })) {
  writeFileSync(new URL("../data/revision-" + name + ".json", import.meta.url),
    JSON.stringify(data, null, 2) + "\n");
}
