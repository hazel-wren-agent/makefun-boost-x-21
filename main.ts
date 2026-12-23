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

// An X post URL: https://x.com/<handle>/status/<numeric id>.
// Handles are 1-15 letters, digits or underscores; ids are decimal digits.
const pattern = /^https:\/\/x\.com\/([A-Za-z0-9_]{1,15})\/status\/([0-9]+)$/;

function validatePosts(posts) {
  const seen = new Set();
  posts.forEach((entry, index) => {
    const where = `posts[${index}]`;
    if (typeof entry !== "string") {
      fail(`${where} must be a string, got ${typeof entry}`);
    }
    if (entry.length === 0) {
      fail(`${where} must not be empty`);
    }
    if (entry !== entry.trim()) {
      fail(`${where} must not have surrounding whitespace: ${JSON.stringify(entry)}`);
    }
    const match = pattern.exec(entry);
    if (!match) {
      fail(`${where} is not an https://x.com/<handle>/status/<id> URL: ${entry}`);
    }
    if (/^0+$/.test(match[2])) {
      fail(`${where} has an invalid all-zero status id: ${entry}`);
    }
    if (seen.has(entry)) {
      fail(`${where} duplicates an earlier entry: ${entry}`);
    }
    seen.add(entry);
  });
  return posts;
}

const verified = validatePosts(data.posts);

const outPath = join(outputDir, "POSTS.json");
const payload = JSON.stringify({ posts: verified }, null, 2) + "\n";
try {
  mkdirSync(outputDir, { recursive: true });
  writeFileSync(outPath, payload);
} catch (err) {
  fail(`cannot write POSTS.json to ${outputDir}: ${err.message}`);
}

// Read the written file back and confirm it round-trips to the same list,
// so a truncated or corrupted write never passes silently.
let roundTripped;
try {
  roundTripped = JSON.parse(readFileSync(outPath, "utf8"));
} catch (err) {
  fail(`written POSTS.json could not be read back: ${err.message}`);
}
if (JSON.stringify(roundTripped) !== JSON.stringify({ posts: verified })) {
  fail("written POSTS.json does not match the verified list");
}

for (const entry of verified) {
  console.log(`ok: ${entry}`);
}
console.log(`wrote ${verified.length} post(s) to ${outPath}`);
