/**
 * SQLite-backed Scripture resolver.
 *
 * This is the authority the citation verifier checks against. It is a Node-only
 * adapter — import it from `@biblefish/bible/sqlite`, never from the package
 * root, so that browser and React Native bundles never pull in `node:sqlite`.
 *
 * Build the database with `npm run ingest`.
 */

import { DatabaseSync } from "node:sqlite";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { bookByOsis, type Book } from "./canon";
import { formatRef, type PassageRef } from "./reference";

const HERE = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_DB_PATH: string = join(HERE, "..", "data", "bible.sqlite");

/**
 * Three outcomes, not two. The distinction between a verse this translation
 * omits and a verse that does not exist is the difference between teaching a
 * reader something interesting and falsely accusing the model of inventing
 * Scripture. See ADR-014.
 */
export type ResolvedPassage =
  | { readonly status: "found"; readonly text: string }
  | { readonly status: "omitted"; readonly note: string }
  | { readonly status: "not-found" };

export interface VerseRow {
  readonly id: number;
  readonly osis: string;
  readonly book: string;
  readonly chapter: number;
  readonly verse: number;
  readonly text: string;
}

export interface CrossReference {
  readonly ref: PassageRef;
  readonly text: string;
  readonly votes: number;
}

/**
 * The 16 verses carried in the KJV versification but absent from the critical
 * text BSB follows. Stored with empty text rather than dropped.
 */
const OMITTED_NOTE =
  "This verse number is part of the traditional (KJV) versification but is not in the " +
  "earliest manuscripts, so the Berean Standard Bible leaves it empty. It is not a " +
  "missing or invented reference.";

/**
 * Shapes returned by the queries below. `node:sqlite` types rows as
 * Record<string, SQLOutputValue>, so these casts go through `unknown`; the
 * SELECT column lists are the real contract.
 */
interface VerseQueryRow {
  id: number;
  osis: string;
  name: string;
  chapter: number;
  verse: number;
  text: string;
  omitted: number;
}

export class SqliteBible {
  readonly #db: DatabaseSync;

  constructor(path: string = DEFAULT_DB_PATH) {
    if (!existsSync(path)) {
      throw new Error(
        `No Bible database at ${path}.
Run \`npm run ingest\` to build it (about 5 seconds).`,
      );
    }
    this.#db = new DatabaseSync(path, { readOnly: true });
  }

  close(): void {
    this.#db.close();
  }

  /** Provenance of the loaded database — translation, licences, build time. */
  meta(): Record<string, string> {
    const rows = this.#db.prepare("SELECT key, value FROM meta").all() as {
      key: string;
      value: string;
    }[];
    return Object.fromEntries(rows.map((r) => [r.key, r.value]));
  }

  /** Every verse in a passage, in canonical order. Omitted verses are included. */
  verses(ref: PassageRef): VerseRow[] {
    const book = bookByOsis(ref.osis);
    if (!book) return [];

    const span = this.#span(book, ref);
    if (!span) return [];

    const rows = this.#db
      .prepare(
        `SELECT v.id, b.osis, b.name, v.chapter, v.verse, v.text, v.omitted
           FROM verses v JOIN books b ON b.id = v.book_id
          WHERE v.id BETWEEN ? AND ?
          ORDER BY v.id`,
      )
      .all(span[0], span[1]) as unknown as VerseQueryRow[];

    return rows.map((r) => ({
      id: r.id,
      osis: r.osis,
      book: r.name,
      chapter: r.chapter,
      verse: r.verse,
      text: r.text,
    }));
  }

  /**
   * The authoritative text of a passage. This is what the verifier compares
   * model output against, so it must never return anything but stored text.
   */
  getPassageSync(ref: PassageRef): ResolvedPassage {
    const book = bookByOsis(ref.osis);
    if (!book) return { status: "not-found" };

    const span = this.#span(book, ref);
    if (!span) return { status: "not-found" };

    const rows = this.#db
      .prepare(
        `SELECT text, omitted FROM verses WHERE id BETWEEN ? AND ? ORDER BY id`,
      )
      .all(span[0], span[1]) as { text: string; omitted: number }[];

    if (rows.length === 0) return { status: "not-found" };

    // A single verse this translation omits, or a range consisting only of them.
    if (rows.every((r) => r.omitted === 1)) {
      return { status: "omitted", note: `${formatRef(ref)} — ${OMITTED_NOTE}` };
    }

    const text = rows
      .filter((r) => r.omitted === 0)
      .map((r) => r.text)
      .join(" ")
      .trim();

    return text ? { status: "found", text } : { status: "not-found" };
  }

  /** Async form, so this satisfies the core `TextResolver` interface. */
  async getPassage(ref: PassageRef): Promise<ResolvedPassage> {
    return this.getPassageSync(ref);
  }

  /** Full-text search over the translation. Omitted verses are not indexed. */
  search(query: string, limit = 10): VerseRow[] {
    // Quote each term so user punctuation cannot become FTS5 syntax.
    const sanitized = query
      .split(/\s+/)
      .map((t) => t.replace(/[^\p{L}\p{N}]/gu, ""))
      .filter(Boolean)
      .map((t) => `"${t}"`)
      .join(" OR ");
    if (!sanitized) return [];

    const rows = this.#db
      .prepare(
        `SELECT v.id, b.osis, b.name, v.chapter, v.verse, v.text
           FROM verses_fts f
           JOIN verses v ON v.id = f.rowid
           JOIN books  b ON b.id = v.book_id
          WHERE verses_fts MATCH ?
          ORDER BY bm25(verses_fts)
          LIMIT ?`,
      )
      .all(sanitized, limit) as unknown as VerseQueryRow[];

    return rows.map((r) => ({
      id: r.id,
      osis: r.osis,
      book: r.name,
      chapter: r.chapter,
      verse: r.verse,
      text: r.text,
    }));
  }

  /**
   * Scripture the tradition connects to this passage, most-attested first.
   * Retrieval from curated data rather than model recall — the distinction that
   * keeps "what else does the Bible say about this?" trustworthy.
   */
  crossRefs(ref: PassageRef, limit = 10): CrossReference[] {
    const book = bookByOsis(ref.osis);
    if (!book) return [];
    const span = this.#span(book, ref);
    if (!span) return [];

    const rows = this.#db
      .prepare(
        `SELECT x.to_start, x.to_end, x.votes,
                b.osis, b.name, v.chapter, v.verse, v.text
           FROM cross_refs x
           JOIN verses v ON v.id = x.to_start
           JOIN books  b ON b.id = v.book_id
          WHERE x.from_id BETWEEN ? AND ?
          ORDER BY x.votes DESC
          LIMIT ?`,
      )
      .all(span[0], span[1], limit) as unknown as (VerseQueryRow & {
      to_start: number;
      to_end: number;
      votes: number;
    })[];

    return rows.map((r) => {
      const end = this.#byId(r.to_end);
      const target: PassageRef = {
        osis: r.osis,
        book: r.name,
        startChapter: r.chapter,
        startVerse: r.verse,
        endChapter: end?.chapter ?? r.chapter,
        endVerse: end?.verse ?? r.verse,
      };
      const resolved = this.getPassageSync(target);
      return {
        ref: target,
        text: resolved.status === "found" ? resolved.text : "",
        votes: r.votes,
      };
    });
  }

  // ------------------------------------------------------------ internals

  #byId(id: number): { chapter: number; verse: number } | undefined {
    return this.#db.prepare("SELECT chapter, verse FROM verses WHERE id = ?").get(id) as
      | { chapter: number; verse: number }
      | undefined;
  }

  #verseId(bookId: number, chapter: number, verse: number): number | undefined {
    const row = this.#db
      .prepare("SELECT id FROM verses WHERE book_id = ? AND chapter = ? AND verse = ?")
      .get(bookId, chapter, verse) as { id: number } | undefined;
    return row?.id;
  }

  #chapterBounds(bookId: number, chapter: number): [number, number] | undefined {
    const row = this.#db
      .prepare("SELECT MIN(id) AS lo, MAX(id) AS hi FROM verses WHERE book_id = ? AND chapter = ?")
      .get(bookId, chapter) as { lo: number | null; hi: number | null } | undefined;
    if (!row || row.lo === null || row.hi === null) return undefined;
    return [row.lo, row.hi];
  }

  /** Translate a PassageRef into a [startId, endId] ordinal span. */
  #span(book: Book, ref: PassageRef): [number, number] | undefined {
    const startBounds = this.#chapterBounds(book.id, ref.startChapter);
    const endBounds = this.#chapterBounds(book.id, ref.endChapter);
    if (!startBounds || !endBounds) return undefined;

    const startId =
      ref.startVerse === undefined
        ? startBounds[0]
        : this.#verseId(book.id, ref.startChapter, ref.startVerse);
    if (startId === undefined) return undefined;

    let endId: number | undefined;
    if (ref.endVerse === undefined) {
      endId = endBounds[1];
    } else {
      endId = this.#verseId(book.id, ref.endChapter, ref.endVerse);
      // A range whose final verse does not exist (e.g. Psalm 23:1-99) is clamped
      // to the end of the chapter rather than rejected. The start is real, so
      // this is an over-reach by the writer, not a fabricated reference.
      endId ??= endBounds[1];
    }

    if (endId < startId) return undefined;
    return [startId, endId];
  }
}
