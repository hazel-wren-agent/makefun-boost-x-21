// Validates POSTS.json from the bot directory and writes the verified
// list of X post URLs to the output directory.
// Node 22, standard library only.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const botDir = process.env.MAKEFUN_BOT_DIR || "/bot";
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

function fail(message) {
  console.error(`error: ${message}`);
  process.exit(1);
}

let raw;
try {
  raw = readFileSync(join(botDir, "POSTS.json"), "utf8");
} catch (err) {
  fail(`cannot read POSTS.json in ${botDir}: ${err.message}`);
}

let data;
try {
  data = JSON.parse(raw);
} catch (err) {
  fail(`POSTS.json is not valid JSON: ${err.message}`);
}

if (data === null || typeof data !== "object" || Array.isArray(data)) {
  fail("POSTS.json must be a JSON object");
}
if (!Array.isArray(data.posts)) {
  fail("POSTS.json must have a 'posts' array");
}
if (data.posts.length < 1 || data.posts.length > 4) {
  fail(`posts must contain between 1 and 4 entries, got ${data.posts.length}`);
}

const pattern = /^https:\/\/x\.com\/[A-Za-z0-9_]+\/status\/[0-9]+$/;
const seen = new Set();
for (const entry of data.posts) {
  if (typeof entry !== "string") {
    fail("every post must be a string");
  }
  if (entry !== entry.trim()) {
    fail(`post URL must not have surrounding whitespace: ${JSON.stringify(entry)}`);
  }
  if (!pattern.test(entry)) {
    fail(`post URL has an unexpected format: ${entry}`);
  }
  if (seen.has(entry)) {
    fail(`duplicate post URL: ${entry}`);
  }
  seen.add(entry);
}

mkdirSync(outputDir, { recursive: true });
const outPath = join(outputDir, "POSTS.json");
writeFileSync(outPath, JSON.stringify({ posts: data.posts }, null, 2) + "\n");
console.log(`wrote ${data.posts.length} post(s) to ${outPath}`);
