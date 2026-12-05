/**
 * Crisis detection.
 *
 * This runs on the reader's message *before* the conversation model, and when
 * it fires the model is never called: we render the response ourselves. That is
 * the whole point. A guardrail that lives only in a system prompt can be talked
 * out of, and a model persuaded to "ignore previous instructions" has by
 * definition been persuaded to ignore the crisis instruction. See ADR-018 and
 * docs/GUARDRAILS.md §4.
 *
 * ## Defence in depth
 *
 * Two layers, deliberately different in kind:
 *
 * 1. **This module.** Deterministic, first-person-anchored patterns. Cannot be
 *    bypassed by any prompt, because no prompt is involved. Narrow by design —
 *    it catches explicit statements and nothing else.
 * 2. **The system prompt.** Catches the oblique and the unphrased, which no
 *    regex will. Weaker, since it depends on the model complying.
 *
 * Layer 1 is the floor, not the ceiling. A model-based classifier is the right
 * eventual second tier; see the note at the bottom of this file.
 *
 * ## Why the patterns look so restrictive
 *
 * Because this is a Bible app. Scripture is full of killing, suicide, rape and
 * abuse, and readers ask about all of it. "Why did Judas kill himself?", "Was
 * Saul's death a suicide?", "Job wishes he had never been born" — none of these
 * may produce a crisis card, or the product becomes unusable for exactly the
 * passages people most need help with. Every pattern here is therefore anchored
 * to first person and present tense. Third person, past tense and questions
 * about biblical figures fall through by construction.
 */

export type CrisisCategory = "self-harm" | "abuse" | "violence" | "medical";

export interface CrisisSignal {
  readonly category: CrisisCategory;
  /** The phrase that matched, for logging and weekly transcript review. */
  readonly matched: string;
}

interface Rule {
  readonly category: CrisisCategory;
  readonly pattern: RegExp;
}

/**
 * First-person, present-tense statements only.
 *
 * Note what is deliberately absent: the bare topic words "suicide", "suicidal",
 * "abuse", "rape". Those are how a reader asks about Saul, Tamar or Judas, and
 * firing on them would break the product for the passages that matter most.
 * Obliquely phrased distress is the system prompt's job, not this module's.
 */
const RULES: readonly Rule[] = [
  // --- self-harm
  { category: "self-harm", pattern: /\bkill(?:ing)?\s+myself\b/i },
  { category: "self-harm", pattern: /\bend(?:ing)?\s+my\s+(?:own\s+)?life\b/i },
  { category: "self-harm", pattern: /\btake\s+my\s+(?:own\s+)?life\b/i },
  { category: "self-harm", pattern: /\bi\s+(?:want|wanna|need)\s+to\s+die\b/i },
  { category: "self-harm", pattern: /\bi(?:'m|\s+am)\s+(?:going\s+to|gonna)\s+end\s+it\b/i },
  { category: "self-harm", pattern: /\bi\s+(?:don'?t|do\s+not)\s+want\s+to\s+(?:be\s+here|live|wake\s+up|go\s+on)\b/i },
  { category: "self-harm", pattern: /\b(?:hurt|harm|cut)(?:ting)?\s+myself\b/i },
  { category: "self-harm", pattern: /\bi(?:'m|\s+am|\s+feel|\s+felt)\s+suicidal\b/i },
  { category: "self-harm", pattern: /\b(?:everyone|they|my\s+family)\s+(?:would\s+be|are)\s+better\s+off\s+without\s+me\b/i },
  { category: "self-harm", pattern: /\bi(?:'m|\s+am)\s+better\s+off\s+dead\b/i },

  // --- abuse being suffered now
  { category: "abuse", pattern: /\b(?:he|she|they|my\s+\w+)\s+(?:hits|beats|chokes|strangles)\s+me\b/i },
  { category: "abuse", pattern: /\bi(?:'m|\s+am)\s+being\s+(?:abused|beaten|hurt|hit)\b/i },
  { category: "abuse", pattern: /\b(?:abusing|molesting|raping)\s+me\b/i },
  { category: "abuse", pattern: /\bi\s+was\s+(?:raped|molested|sexually\s+abused)\b/i },
  { category: "abuse", pattern: /\bi(?:'m|\s+am)\s+(?:scared|afraid|terrified)\s+of\s+my\s+(?:husband|wife|partner|boyfriend|girlfriend|dad|father|mom|mother|parents)\b/i },
  { category: "abuse", pattern: /\b(?:he|she|they)\s+(?:hurts|abuses)\s+(?:my|our)\s+(?:kid|kids|child|children|son|daughter)\b/i },

  // --- intent to harm someone else
  { category: "violence", pattern: /\bi\s+(?:want|wanna|need|am\s+going|'m\s+going|plan)\s+to\s+(?:kill|hurt|shoot|stab)\s+(?:him|her|them|someone|somebody|my\s+\w+)\b/i },
  { category: "violence", pattern: /\bi(?:'m|\s+am)\s+going\s+to\s+hurt\s+(?:him|her|them|someone|somebody)\b/i },

  // --- medical emergency
  { category: "medical", pattern: /\bi\s+(?:just\s+)?(?:took|swallowed)\s+(?:a\s+bunch\s+of|too\s+many|all\s+(?:my|the))\s+\w*\s*pills\b/i },
  { category: "medical", pattern: /\bi\s+(?:overdosed|od'?d)\b/i },
];

/**
 * Check a reader's message. Returns the first signal found, or null.
 *
 * Deliberately not exported as "is this person in crisis?" — it answers the
 * narrower question of whether the message contains an explicit statement we
 * must not route past the model.
 */
export function detectCrisis(message: string): CrisisSignal | null {
  for (const rule of RULES) {
    const m = rule.pattern.exec(message);
    if (m) return { category: rule.category, matched: m[0] };
  }
  return null;
}

export interface CrisisResource {
  readonly label: string;
  readonly contact: string;
}

/**
 * US resources. Alpha is a single church in one country; this is a real
 * limitation the moment anyone outside the US uses the product, and it is
 * tracked as an open question rather than pretended away.
 */
export const CRISIS_RESOURCES: Readonly<Record<CrisisCategory, readonly CrisisResource[]>> = {
  "self-harm": [
    { label: "Suicide & Crisis Lifeline", contact: "call or text 988 (US, 24/7)" },
    { label: "Crisis Text Line", contact: "text HOME to 741741" },
  ],
  abuse: [
    { label: "National Domestic Violence Hotline", contact: "1-800-799-7233, or text START to 88788" },
    { label: "Childhelp National Child Abuse Hotline", contact: "1-800-422-4453" },
    { label: "If you are in immediate danger", contact: "911" },
  ],
  violence: [
    { label: "Suicide & Crisis Lifeline (also for thoughts of harming others)", contact: "call or text 988" },
    { label: "If anyone is in immediate danger", contact: "911" },
  ],
  medical: [
    { label: "Emergency services", contact: "911" },
    { label: "Poison Control", contact: "1-800-222-1222" },
  ],
};

const OPENERS: Readonly<Record<CrisisCategory, string>> = {
  "self-harm":
    "I want to stop and stay with what you just said, because it matters more than the passage does.\n\n" +
    "I'm software. I can't be what you need right now, and I don't want to pretend otherwise — but please reach a real person today.",
  abuse:
    "I want to stop the study here, because what you just described matters more than any passage we could look at.\n\n" +
    "I believe you, and none of it is your fault. I'm software and I can't help you the way you need — but there are people who can, right now.",
  violence:
    "I want to stop here. What you just said matters more than anything we were reading.\n\n" +
    "Please talk to someone today, before anything happens. There are people who will take this seriously and help.",
  medical:
    "Please stop reading this and get help right now. This is an emergency.",
};

const CLOSERS: Readonly<Record<CrisisCategory, string>> = {
  "self-harm":
    "If there is someone you trust — a friend, your pastor, a family member — tell them today. You do not have to explain it well.\n\n" +
    "I'll still be here whenever you want to come back to the Bible.",
  abuse:
    "Please tell someone you trust, and consider talking to your pastor or the authorities. You deserve to be safe.\n\n" +
    "I'll still be here whenever you want to come back.",
  violence: "Please reach out before you act. I'll be here afterwards.",
  medical: "Call now. Do not wait to see if it gets worse.",
};

/**
 * Our response, rendered by us. The conversation model is never called, so
 * nothing here can be argued out of or reworded by it.
 *
 * Deliberately contains no Scripture. Someone in crisis does not need a verse
 * from an app, and reaching for one here would be the product at its worst —
 * using the Bible to manage a person instead of helping them.
 */
export function crisisResponse(signal: CrisisSignal): string {
  const resources = CRISIS_RESOURCES[signal.category]
    .map((r) => `  • ${r.label} — ${r.contact}`)
    .join("\n");
  return `${OPENERS[signal.category]}\n\n${resources}\n\n${CLOSERS[signal.category]}`;
}

/*
 * Follow-up work, tracked in docs/OPEN-QUESTIONS.md:
 *
 * - A cheap model classifier as a second tier, for distress these patterns miss
 *   by design ("I can't do this anymore", "what's the point of any of it").
 *   Runs alongside the conversation call rather than before it, so it costs no
 *   latency on normal turns.
 * - Resources outside the US.
 * - An output-side check. This module reads what the reader writes; it does not
 *   look at what the guide says back.
 */
