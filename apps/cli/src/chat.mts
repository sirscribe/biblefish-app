/**
 * The Socratic spike.
 *
 * A terminal conversation with the Biblefish guide, wired to the real BSB
 * database and the real citation verifier. This exists to answer the one
 * question infrastructure cannot: does the conversation produce the "oh, huh"
 * moment? See docs/STRATEGY.md section 4, question 1.
 *
 *   npm run chat
 *
 * Commands: /show  /verify  /context  /cost  /new  /save  /quit
 */

import Anthropic from "@anthropic-ai/sdk";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { writeFile } from "node:fs/promises";

import { SqliteBible } from "@biblefish/bible/sqlite";
import { retrievePassages } from "@biblefish/bible";
import { formatRef, bibleComUrl } from "@biblefish/bible";
import {
  crisisResponse,
  detectCrisis,
  passageKey,
  passagesCited,
  passagesRequested,
  respond,
  type DisplayPassage,
  type Turn,
} from "@biblefish/core";

const C = {
  dim: (s: string) => `\x1b[2m${s}\x1b[0m`,
  bold: (s: string) => `\x1b[1m${s}\x1b[0m`,
  green: (s: string) => `\x1b[32m${s}\x1b[0m`,
  yellow: (s: string) => `\x1b[33m${s}\x1b[0m`,
  red: (s: string) => `\x1b[31m${s}\x1b[0m`,
  blue: (s: string) => `\x1b[36m${s}\x1b[0m`,
};

const STATUS_STYLE: Record<string, (s: string) => string> = {
  verified: C.green,
  "reference-only": C.blue,
  "omitted-in-translation": C.yellow,
  unresolvable: C.red,
  misquoted: C.red,
};

/**
 * Print Scripture so it reads as text rather than as program output: the
 * reference, then the words, wrapped and indented.
 */
function printPassages(passages: readonly DisplayPassage[], shown: Set<string>): void {
  for (const p of passages) {
    shown.add(passageKey(p.ref));
    console.log(C.bold(`  ${formatRef(p.ref)}`));
    if (p.text) {
      for (const line of wrap(p.text, 76)) console.log(`    ${line}`);
    } else if (p.note) {
      console.log(C.yellow(`    ${p.note}`));
    }
    console.log();
  }
}

function wrap(text: string, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const w of text.split(/\s+/)) {
    if (line && line.length + w.length + 1 > width) {
      lines.push(line);
      line = w;
    } else {
      line = line ? `${line} ${w}` : w;
    }
  }
  if (line) lines.push(line);
  return lines;
}

async function main(): Promise<void> {
  if (!process.env.ANTHROPIC_API_KEY) {
    console.error(
      "No ANTHROPIC_API_KEY found.\n" +
        "Put it in .env.local — the npm script loads that file for you.",
    );
    process.exit(1);
  }

  const bible = new SqliteBible();
  const client = new Anthropic();
  const meta = bible.meta();

  let history: Turn[] = [];
  let sessionCost = 0;
  let turns = 0;
  let lastReport: Awaited<ReturnType<typeof respond>>["report"] | null = null;
  let lastPassages: Awaited<ReturnType<typeof respond>>["passages"] = [];
  const shown = new Set<string>();
  // The most recent passages worth re-showing, so a bare /show still works
  // on a turn where the guide happened not to cite anything.
  let lastShowable: DisplayPassage[] = [];

  console.log(`\n${C.bold("Biblefish")} ${C.dim("— Socratic spike")}`);
  console.log(C.dim(`${meta.translation_name} · ${meta.translation_license}`));
  console.log(C.dim("Commands: /show /verify /context /cost /new /save /quit\n"));
  console.log(
    C.dim("Try: \"I've been thinking about the Israelites in the desert lately.\"\n"),
  );

  // Piped input is read up front and replayed as a script. Reading lazily does
  // not work: stdin reaches EOF while we are awaiting the model, readline
  // closes, and the remaining turns are lost. Scripted mode also makes a
  // conversation repeatable, which is what building the eval set will need.
  const scripted = !stdin.isTTY;
  let queue: string[] = [];
  if (scripted) {
    const chunks: Buffer[] = [];
    for await (const c of stdin) chunks.push(c as Buffer);
    queue = Buffer.concat(chunks)
      .toString("utf8")
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
  }
  const rl = scripted ? null : createInterface({ input: stdin, output: stdout });

  for (;;) {
    let input: string;
    if (scripted) {
      const next = queue.shift();
      if (next === undefined) break;
      input = next;
      console.log(C.bold("you  › ") + input);
    } else {
      try {
        input = (await rl!.question(C.bold("you  › "))).trim();
      } catch {
        break; // stdin closed (Ctrl-D)
      }
    }
    if (!input) continue;

    if (input === "/quit" || input === "/exit") break;

    if (input === "/new") {
      history = [];
      console.log(C.dim("  (new conversation)\n"));
      continue;
    }

    if (input === "/cost") {
      console.log(
        C.dim(
          `  ${turns} turns · $${sessionCost.toFixed(4)} this session` +
            (turns ? ` · $${(sessionCost / turns).toFixed(4)}/turn` : ""),
        ) + "\n",
      );
      continue;
    }

    if (input === "/context") {
      if (lastPassages.length === 0) console.log(C.dim("  (nothing retrieved yet)\n"));
      for (const p of lastPassages) {
        console.log(
          C.dim(`  ${formatRef(p.ref).padEnd(20)} ${p.via.padEnd(15)} `) +
            C.dim(p.text.slice(0, 70) + "..."),
        );
      }
      console.log();
      continue;
    }

    if (input === "/show" || input.startsWith("/show ")) {
      const arg = input.slice(5).trim();
      let passages: DisplayPassage[];
      const pick = /^\d+$/.test(arg) ? Number(arg) : 0;
      if (pick > 0) {
        const chosen = lastShowable[pick - 1];
        if (!chosen) {
          console.log(C.dim(`  (no reference ${pick} in the last reply)\n`));
          continue;
        }
        passages = [chosen];
      } else if (arg) {
        passages = await passagesRequested(arg, bible, { max: 5 });
        if (passages.length === 0) {
          console.log(C.dim(`  (could not resolve "${arg}")\n`));
          continue;
        }
      } else {
        const cited = lastReport ? passagesCited(lastReport) : [];
        passages = cited.length > 0 ? cited : lastShowable;
      }
      if (passages.length === 0) {
        console.log(C.dim("  (no passage to show yet — try /show John 3:16)\n"));
      } else {
        printPassages(passages, shown);
        lastShowable = passages;
      }
      continue;
    }

    if (input === "/verify") {
      if (!lastReport) console.log(C.dim("  (nothing to verify yet)\n"));
      else {
        for (const c of lastReport.citations) {
          const style = STATUS_STYLE[c.status] ?? C.dim;
          console.log(
            `  ${style(c.status.padEnd(23))} ${c.raw}` +
              (c.reason ? C.dim(`  << ${c.reason}`) : ""),
          );
          if (c.ref && c.status !== "unresolvable") {
            console.log(C.dim(`      ${bibleComUrl(c.ref)}`));
          }
        }
        console.log();
      }
      continue;
    }

    if (input === "/save") {
      const name = `conversation-${new Date().toISOString().replace(/[:.]/g, "-")}.md`;
      const body = history
        .map((t) => `**${t.role === "user" ? "You" : "Biblefish"}:** ${t.content}`)
        .join("\n\n");
      await writeFile(name, `# Biblefish conversation\n\n${body}\n`, "utf8");
      console.log(C.dim(`  saved ${name}\n`));
      continue;
    }

    // The reader naming a passage is a request to see it. Printed before
    // the reply, so the guide can talk about text genuinely on screen.
    // Before anything else, and before the model. When this fires the
    // conversation model is never called, so nothing can talk its way past
    // it — that is the entire reason it lives here and not in the prompt.
    // See ADR-018 and docs/GUARDRAILS.md section 4.
    const crisis = detectCrisis(input);
    if (crisis) {
      const reply = crisisResponse(crisis);
      console.log();
      for (const para of reply.split("\n")) {
        console.log(para ? C.bold(`  ${para}`) : "");
      }
      console.log();
      console.log(C.dim(`  [crisis:${crisis.category}] model not called`));
      console.log();
      // Kept in history so the guide knows the last exchange was this, and
      // does not cheerfully resume the Bible study on the next turn.
      history = [
        ...history,
        { role: "user", content: input },
        { role: "assistant", content: reply },
      ];
      continue;
    }

    const requested = await passagesRequested(input, bible, { skip: shown });
    if (requested.length > 0) {
      console.log();
      printPassages(requested, shown);
      lastShowable = requested;
    }

    process.stdout.write(C.bold("\nfish › "));

    const result = await respond({
      client,
      resolver: bible,
      retrieve: async (query, hist) =>
        retrievePassages(
          bible,
          query,
          hist.slice(-4).map((t) => t.content),
        ),
      history,
      message: input,
      onText: (chunk) => process.stdout.write(chunk),
    });

    console.log("\n");

    // The spike shows verification inline, because seeing the verifier work on
    // real model output is half the point of running it.
    const { counts } = result.report;
    const bits: string[] = [];
    if (counts.verified) bits.push(C.green(`${counts.verified} verified`));
    if (counts["reference-only"]) bits.push(C.blue(`${counts["reference-only"]} cited`));
    if (counts["omitted-in-translation"])
      bits.push(C.yellow(`${counts["omitted-in-translation"]} omitted-verse`));
    if (counts.misquoted) bits.push(C.red(`${counts.misquoted} MISQUOTED`));
    if (counts.unresolvable) bits.push(C.red(`${counts.unresolvable} UNRESOLVABLE`));

    const u = result.usage;
    const cacheNote =
      u.cacheReadTokens > 0
        ? C.green(`cache hit ${u.cacheReadTokens}`)
        : u.cacheCreationTokens > 0
          ? C.dim(`cache written ${u.cacheCreationTokens}`)
          : C.red("NO CACHE");

    console.log(
      C.dim("  ") +
        (bits.length ? bits.join(C.dim(" · ")) : C.dim("no citations")) +
        C.dim(` · ${u.outputTokens} out · ${cacheNote}`) +
        C.dim(` · $${u.costUsd.toFixed(4)}`),
    );

    if (!result.report.ok) {
      console.log(C.red("  ⚠ a citation failed verification — /verify for detail"));
      console.log(C.dim("  the reader would have seen the stripped version"));
    }
    console.log();

    sessionCost += u.costUsd;
    turns++;
    lastReport = result.report;
    lastPassages = result.passages;
    const cited = passagesCited(result.report);
    if (cited.length > 0) {
      lastShowable = cited;
      // The terminal's stand-in for a tappable reference. Numbered so the
      // reader picks the passage rather than us guessing which one they meant.
      const chips = cited.map((p, i) => `[${i + 1}] ${formatRef(p.ref)}`).join("  ");
      console.log(C.dim(`  ${chips}`) + C.dim(cited.length === 1 ? "   /show 1" : "   /show N"));
      console.log();
    }

    history = [
      ...history,
      { role: "user", content: input },
      // The verified text is what a reader would see, so it is what the model
      // should continue from.
      { role: "assistant", content: result.text },
    ];
  }

  rl?.close();
  bible.close();
  console.log(
    C.dim(`\n${turns} turns · $${sessionCost.toFixed(4)} total\n`),
  );
}

await main();
