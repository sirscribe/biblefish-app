/**
 * Build the Bible database.
 *
 * Reads the Berean Standard Bible (public domain, CC0) and the Treasury of
 * Scripture Knowledge cross-reference set (CC BY, via OpenBible.info) and writes
 * a single SQLite file that the resolver reads.
 *
 * The two source files ARE committed (about 6 MB); the generated database is not.
 * Committing the sources means the corpus we depend on is archived with the code
 * and the build works offline, while keeping regenerated 17 MB binaries out of
 * git history — the schema will churn plenty in early development. The same
 * schema moves to Postgres in Phase 1 when we need multi-user state.
 *
 *   npm run ingest            # uses the checked-in source files
 *   npm run ingest -- --fetch # re-downloads them first
 *
 * See docs/BIBLE-TEXT.md for the licensing that makes this possible.
 */

import { DatabaseSync } from "node:sqlite";
import { createWriteStream } from "node:fs";
import { mkdir, readFile, rm, stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { createGunzip } from "node:zlib";

import { BOOKS, findBook } from "../src/canon";

const HERE = dirname(fileURLToPath(import.meta.url));
const DATA = join(HERE, "..", "data");

const BSB_URL = "https://bereanbible.com/bsb.txt";
const XREF_URL = "https://a.openbible.info/data/cross-references.zip";

const BSB_TXT = join(DATA, "bsb.txt");
const XREF_ZIP = join(DATA, "xrefs.zip");
const DB_PATH = join(DATA, "bible.sqlite");

// ---------------------------------------------------------------- helpers

function log(msg: string): void {
  process.stdout.write(`${msg}\n`);
}

async function exists(path: string): Promise<boolean> {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

async function download(url: string, dest: string): Promise<void> {
  log(`  fetching ${url}`);
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`${res.status} ${res.statusText} for ${url}`);
  await pipeline(Readable.fromWeb(res.body as never), createWriteStream(dest));
}

/**
 * Minimal reader for a single-member zip, so the ingest needs no zip dependency.
 * The OpenBible archive contains exactly one deflated text file.
 */
async function readSingleMemberZip(path: string): Promise<string> {
  const buf = await readFile(path);

  // Local file header: signature(4) version(2) flags(2) method(2) time(2) date(2)
  // crc(4) compressed(4) uncompressed(4) nameLen(2) extraLen(2)
  if (buf.readUInt32LE(0) !== 0x04034b50) throw new Error("not a zip file");
  const method = buf.readUInt16LE(8);
  const nameLen = buf.readUInt16LE(26);
  const extraLen = buf.readUInt16LE(28);
  const start = 30 + nameLen + extraLen;

  if (method === 0) return buf.subarray(start).toString("utf8");
  if (method !== 8) throw new Error(`unsupported zip compression method ${method}`);

  // Raw deflate. Read to the next signature rather than trusting the streamed
  // header sizes, which are zero when a data descriptor is used.
  const end = buf.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]), start);
  const body = buf.subarray(start, end === -1 ? undefined : end);

  const { createInflateRaw } = await import("node:zlib");
  const inflate = createInflateRaw();
  const chunks: Buffer[] = [];
  inflate.on("data", (c: Buffer) => chunks.push(c));
  await new Promise<void>((resolve, reject) => {
    inflate.on("end", resolve);
    inflate.on("error", reject);
    inflate.end(body);
  });
  return Buffer.concat(chunks).toString("utf8");
}

// ---------------------------------------------------------------- schema

const SCHEMA = `
PRAGMA journal_mode = DELETE;

CREATE TABLE books (
  id        INTEGER PRIMARY KEY,
  osis      TEXT NOT NULL UNIQUE,
  name      TEXT NOT NULL,
  testament TEXT NOT NULL,
  chapters  INTEGER NOT NULL
);

-- id is the verse's ordinal position in the canon, 1..31102. Using a canonical
-- ordinal rather than a surrogate key makes a passage range a simple integer
-- BETWEEN, which is what the resolver and the cross-reference joins need.
CREATE TABLE verses (
  id      INTEGER PRIMARY KEY,
  book_id INTEGER NOT NULL REFERENCES books(id),
  chapter INTEGER NOT NULL,
  verse   INTEGER NOT NULL,
  text    TEXT NOT NULL,
  -- 1 for the 16 verses present in the KJV versification but absent from the
  -- critical text BSB follows (Acts 8:37, Matthew 17:21, ...). They are stored
  -- with empty text so the verifier can tell "omitted here" apart from
  -- "invented", which are very different things to say to a reader.
  omitted INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX verses_ref ON verses(book_id, chapter, verse);

CREATE TABLE cross_refs (
  from_id  INTEGER NOT NULL REFERENCES verses(id),
  to_start INTEGER NOT NULL REFERENCES verses(id),
  to_end   INTEGER NOT NULL REFERENCES verses(id),
  votes    INTEGER NOT NULL
);
CREATE INDEX cross_refs_from ON cross_refs(from_id, votes DESC);

CREATE VIRTUAL TABLE verses_fts USING fts5(text, content='verses', content_rowid='id');

CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
`;

// ---------------------------------------------------------------- ingest

interface ParsedVerse {
  bookId: number;
  chapter: number;
  verse: number;
  text: string;
  omitted: boolean;
}

/** Parse "Genesis 1:1\tIn the beginning..." lines into canonical verse rows. */
function parseBsb(raw: string): ParsedVerse[] {
  const out: ParsedVerse[] = [];
  const unknown = new Set<string>();

  for (const line of raw.split(/\r?\n/)) {
    const tab = line.indexOf("\t");
    if (tab === -1) continue;

    const ref = line.slice(0, tab).trim();
    const text = line.slice(tab + 1).trim();

    const m = /^(.+?)\s+(\d{1,3}):(\d{1,3})$/.exec(ref);
    if (!m) continue; // header lines

    const book = findBook(m[1]!);
    if (!book) {
      unknown.add(m[1]!);
      continue;
    }
    out.push({
      bookId: book.id,
      chapter: Number(m[2]),
      verse: Number(m[3]),
      text: text.replace(/\s+/g, " "),
      omitted: text.length === 0,
    });
  }

  if (unknown.size) throw new Error(`Unmapped book names: ${[...unknown].join(", ")}`);
  return out;
}

/** "Gen.1.1" or "Rom.1.19-Rom.1.20" -> start and end verse keys. */
function parseXrefTarget(s: string): [string, string] | null {
  const [a, b] = s.split("-");
  if (!a) return null;
  return [a, b ?? a];
}

function osisKey(token: string): string | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const book = findBook(parts[0]!);
  if (!book) return null;
  return `${book.id}:${Number(parts[1])}:${Number(parts[2])}`;
}

async function main(): Promise<void> {
  const fetchFirst = process.argv.includes("--fetch");
  await mkdir(DATA, { recursive: true });

  log("Biblefish — building the Bible database\n");

  if (fetchFirst || !(await exists(BSB_TXT))) await download(BSB_URL, BSB_TXT);
  if (fetchFirst || !(await exists(XREF_ZIP))) await download(XREF_URL, XREF_ZIP);

  await rm(DB_PATH, { force: true });
  const db = new DatabaseSync(DB_PATH);
  db.exec(SCHEMA);

  // --- books
  const insBook = db.prepare(
    "INSERT INTO books (id, osis, name, testament, chapters) VALUES (?, ?, ?, ?, ?)",
  );
  db.exec("BEGIN");
  for (const b of BOOKS) insBook.run(b.id, b.osis, b.name, b.testament, b.chapters);
  db.exec("COMMIT");
  log(`  books        ${BOOKS.length}`);

  // --- verses
  const verses = parseBsb(await readFile(BSB_TXT, "utf8"));
  const insVerse = db.prepare(
    "INSERT INTO verses (id, book_id, chapter, verse, text, omitted) VALUES (?, ?, ?, ?, ?, ?)",
  );
  const idByKey = new Map<string, number>();

  db.exec("BEGIN");
  verses.forEach((v, i) => {
    const id = i + 1; // canonical ordinal
    insVerse.run(id, v.bookId, v.chapter, v.verse, v.text, v.omitted ? 1 : 0);
    idByKey.set(`${v.bookId}:${v.chapter}:${v.verse}`, id);
  });
  db.exec("COMMIT");
  const omitted = verses.filter((v) => v.omitted).length;
  log(`  verses       ${verses.length.toLocaleString()} (${omitted} omitted in this textual tradition)`);

  // --- cross references
  const xrefRaw = await readSingleMemberZip(XREF_ZIP);
  const insXref = db.prepare(
    "INSERT INTO cross_refs (from_id, to_start, to_end, votes) VALUES (?, ?, ?, ?)",
  );
  let kept = 0;
  let skipped = 0;

  db.exec("BEGIN");
  for (const line of xrefRaw.split(/\r?\n/)) {
    if (!line || line.startsWith("From Verse")) continue;
    const [from, to, votesRaw] = line.split("\t");
    if (!from || !to) continue;

    const fromId = idByKey.get(osisKey(from) ?? "");
    const target = parseXrefTarget(to);
    if (fromId === undefined || !target) {
      skipped++;
      continue;
    }
    const startId = idByKey.get(osisKey(target[0]) ?? "");
    const endId = idByKey.get(osisKey(target[1]) ?? "");
    if (startId === undefined || endId === undefined) {
      skipped++;
      continue;
    }
    insXref.run(fromId, startId, endId, Number(votesRaw ?? 0) || 0);
    kept++;
  }
  db.exec("COMMIT");
  log(`  cross-refs   ${kept.toLocaleString()} (${skipped.toLocaleString()} skipped)`);

  // --- search index
  db.exec("INSERT INTO verses_fts(rowid, text) SELECT id, text FROM verses WHERE omitted = 0");
  log(`  fts index    built`);

  // --- provenance, so the database can always account for itself
  const insMeta = db.prepare("INSERT INTO meta (key, value) VALUES (?, ?)");
  db.exec("BEGIN");
  insMeta.run("translation", "BSB");
  insMeta.run("translation_name", "Berean Standard Bible");
  insMeta.run("translation_license", "Public domain (CC0), dedicated 2023-04-30");
  insMeta.run("translation_source", BSB_URL);
  insMeta.run("xref_source", XREF_URL);
  insMeta.run("xref_license", "CC BY 4.0 — OpenBible.info, from the Treasury of Scripture Knowledge");
  insMeta.run("built_at", new Date().toISOString());
  db.exec("COMMIT");

  db.exec("VACUUM");
  db.close();

  const { size } = await stat(DB_PATH);
  log(`\n  wrote ${DB_PATH}`);
  log(`  ${(size / 1024 / 1024).toFixed(1)} MB\n`);
}

await main();
