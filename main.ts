// main.ts — validate POSTS.json and emit a verified copy.
//
// Reads POSTS.json from MAKEFUN_BOT_DIR (default "."),
// checks every entry, then writes a formatted copy into
// MAKEFUN_OUTPUT_DIR (default "out"). Exits 1 on any problem.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const botDir: string = process.env.MAKEFUN_BOT_DIR ?? ".";
const outputDir: string = process.env.MAKEFUN_OUTPUT_DIR ?? "out";

function fail(message: string): never {
  console.error(`error: ${message}`);
  process.exit(1);
}

function main(): void {
  const inputPath = join(botDir, "POSTS.json");
  let raw: string;
  try {
    raw = readFileSync(inputPath, "utf8");
  } catch {
    fail(`cannot read ${inputPath}`);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    fail("POSTS.json is not valid JSON");
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    fail("POSTS.json must contain a JSON object");
  }

  const posts = (parsed as { posts?: unknown }).posts;
  if (!Array.isArray(posts)) {
    fail("posts must be an array");
  }
  if (posts.length < 1 || posts.length > 4) {
    fail(`posts must contain between 1 and 4 entries (got ${posts.length})`);
  }

  // A handle is 1-15 word characters; a status id is digits only.
  // Query strings, fragments and trailing paths are not accepted.
  const pattern =
    /^https:\/\/(?:x\.com|twitter\.com)\/[A-Za-z0-9_]{1,15}\/status\/\d+$/;
  const seen = new Set<string>();
  for (let i = 0; i < posts.length; i++) {
    const entry: unknown = posts[i];
    if (typeof entry !== "string") {
      fail(`posts[${i}] must be a string`);
    }
    if (entry.length === 0) {
      fail(`posts[${i}] must not be empty`);
    }
    if (!pattern.test(entry)) {
      fail(`posts[${i}] is not a valid status URL: ${entry}`);
    }
    if (seen.has(entry)) {
      fail(`duplicate post URL at posts[${i}]: ${entry}`);
    }
    seen.add(entry);
  }

  const verified: { posts: string[] } = { posts: [...posts] as string[] };
  const text = JSON.stringify(verified, null, 2) + "\n";
  const outputPath = join(outputDir, "POSTS.json");

  try {
    mkdirSync(outputDir, { recursive: true });
    writeFileSync(outputPath, text, "utf8");
  } catch {
    fail(`cannot write ${outputPath}`);
  }

  // Read the copy back and compare it both byte-for-byte and as data,
  // so a truncated or altered write is caught before reporting success.
  let reread: string;
  try {
    reread = readFileSync(outputPath, "utf8");
  } catch {
    fail(`cannot read back ${outputPath}`);
  }
  if (reread !== text) {
    fail("written file does not match the verified content");
  }
  let roundTripped: unknown;
  try {
    roundTripped = JSON.parse(reread);
  } catch {
    fail("written file is not valid JSON");
  }
  const roundPosts = (roundTripped as { posts?: unknown }).posts;
  if (
    !Array.isArray(roundPosts) ||
    roundPosts.length !== verified.posts.length ||
    roundPosts.some((value, index) => value !== verified.posts[index])
  ) {
    fail("written file contents differ from the verified posts");
  }

  console.log(
    `verified ${verified.posts.length} post(s); wrote ${outputPath}`,
  );
  for (const post of verified.posts) {
    console.log(` - ${post}`);
  }
}

main();
