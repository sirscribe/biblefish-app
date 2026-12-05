/**
 * Empty-state openings. A few are drawn at random each visit.
 *
 * Rewritten from questions people actually search — GotQuestions' most-visited
 * articles, Bible Gateway's common-questions guide, and published Google-volume
 * theology lists — into the half-formed voice the empty state already uses.
 *
 * The filter is the product: contested-doctrine verdicts stay out (GUARDRAILS
 * §3), and so does anything crisis-shaped or aimed at the reader's own life.
 * A chip should send someone into a text.
 */

/** How many chips the empty state shows at once. */
export const OPENER_COUNT = 4;

export const OPENERS: readonly string[] = [
  "Why does God keep showing up in wilderness places?",
  "Is Job basically saying bad things happen and it's nobody's fault?",
  "What's the strangest thing anyone does in the Bible?",
  "Does the Bible actually say money is evil?",

  "Who wrote the Bible, and did they know they were writing Scripture?",
  "Why are there four Gospels telling one story?",
  "What is the Old Testament doing that the New Testament isn't?",
  "Why do some Bibles have extra books?",
  "How do you read a library that mixes laws, poems, letters, and visions?",
  "What happened in the long gap between the Testaments?",
  "Why does Genesis open with two creation accounts?",
  "Are you supposed to read the Bible straight through?",
  "Why are there so many translations if it's the same book?",
  "What does \"inspired\" mean if it wasn't dictation?",
  "Why is so much of the Bible poetry instead of prose?",
  "How did some books make it into the Bible and others not?",

  "Why does God ask questions he already knows the answer to?",
  "What is God telling Moses when he says his name is \"I am\"?",
  "Why does God sometimes seem to change his mind?",
  "Why does the younger brother keep getting chosen?",
  "Why does God keep using people who are a mess?",
  "Why does the Bible say God is jealous?",
  "Where is God in Esther, a book that never says his name?",
  "Why does God go quiet for so long in some stories?",
  "How does one God show up as Father, Son, and Spirit?",
  "What is sin, once you set the rule-list aside?",

  "Why does Jesus tell stories instead of explaining?",
  "Why does Jesus get angry?",
  "What was Jesus writing in the dirt?",
  "Why don't they recognize Jesus on the road to Emmaus?",
  "Why does Jesus ask Peter three times if he loves him?",
  "What is happening when Jesus washes their feet?",
  "Why does Jesus weep if he's about to raise Lazarus?",
  "Why curse a fig tree when it isn't fig season?",
  "Who is Jesus quoting when he asks why God has forsaken him?",
  "Why does Jesus stay silent at his trial?",
  "What did people expect a messiah to do?",
  "Why does the Christmas story look nothing like Christmas?",
  "Why don't the resurrection accounts match line for line?",
  "Who does Jesus say he is?",

  "Where did Cain's wife come from?",
  "Why does Abraham bargain with God over Sodom?",
  "Why does God tell Abraham to offer Isaac?",
  "What happens in the night Jacob spends wrestling?",
  "Why does Joseph's story take up so much of Genesis?",
  "Why doesn't Moses get to enter the land?",
  "How does Rahab end up in Jesus's family line?",
  "What is Ruth doing in the middle of Israel's story?",
  "How does David stay \"a man after God's own heart\"?",
  "People use David and Goliath as a pep talk. Is that what the story is doing?",
  "Why does the wisest king in the Bible end so badly?",
  "Who is Melchizedek, and why does he appear from nowhere?",
  "Why is Jonah furious when Nineveh repents?",
  "What is Job's wife actually asking him to do?",
  "Why does Peter sink after he already stepped out of the boat?",
  "Why is Thomas remembered for doubting?",
  "Who was Paul before the road to Damascus?",
  "Why is there a whole New Testament letter about one man?",
  "Who are the women traveling with Jesus, and what are they doing?",
  "Why is Mary praised for sitting still while Martha works?",
  "Why do so many stories begin with a woman who cannot have a child?",

  "Why is there a talking donkey in Numbers?",
  "What goes wrong at the tower of Babel?",
  "Why does manna spoil if you try to save it?",
  "Why does Gideon keep asking for one more sign?",
  "What is Ezekiel seeing in the valley of dry bones?",
  "What are the genealogies for?",
  "What is Leviticus for, if we don't live that way now?",
  "What was the year of Jubilee supposed to undo?",
  "Why does the number forty keep showing up?",
  "Why does Song of Solomon read like a love poem?",

  "Why is so much of the Bible violent?",
  "Why does Exodus say God hardened Pharaoh's heart?",
  "Why does Joshua read like a war?",
  "Does the Bible ever contradict itself?",
  "Why does Ecclesiastes say everything is meaningless?",
  "Why are some psalms angry enough to ask for enemies to be crushed?",
  "What did people in the Old Testament think happened after death?",
  "What kind of answer does God actually give Job?",
  "Why is Habakkuk allowed to argue with God?",
  "Does \"an eye for an eye\" mean what we use it to mean?",
  "Does \"judge not\" mean you can never call something wrong?",
  "What is \"the truth will set you free\" freeing you from?",
  "Why do people treat \"I can do all things\" like a slogan?",
  "What are the \"plans to prosper you\" doing in a letter to exiles?",
  "Does \"where two or three are gathered\" mean God skips smaller groups?",
  "What fight is the love chapter walking into, the one everyone reads at weddings?",
  "What is Philippians doing when it says not to be anxious?",
  "Why do James and Paul sound like they disagree about faith?",
  "What is the Lord's Prayer asking for, line by line?",

  "Why does the Bible set lament right next to praise?",
  "What is the gospel, told as a story instead of a definition?",
  "Why does the book of Acts just stop?",
  "What is Revelation for, if it isn't a countdown?",
  "Why does Hebrews feel like a sermon nobody signed?",
  "What is \"church\" in the New Testament — a building, an event, or a people?",
  "What is Passover remembering, and why does Jesus pick that night?",
  "What are angels actually doing when they show up?",
  "Why does prayer in the Bible sound like arguing?",
  "Why does the Bible keep coming back to the stranger, the widow, and the poor?",
];

/**
 * Draw `count` openings without repetition.
 *
 * `avoid` is the set currently on screen, so "Different questions" doesn't
 * hand the same four back. If the pool can't fill a fresh set, it falls
 * through to the full list rather than showing fewer chips.
 */
export function sampleOpeners(
  pool: readonly string[] = OPENERS,
  count = OPENER_COUNT,
  random: () => number = Math.random,
  avoid: readonly string[] = [],
): string[] {
  const blocked = new Set(avoid);
  const fresh = pool.filter((question) => !blocked.has(question));
  const source = fresh.length >= count ? fresh : pool.slice();
  const n = Math.min(count, source.length);
  const copy = source.slice();
  for (let i = 0; i < n; i++) {
    const j = i + Math.floor(random() * (copy.length - i));
    const swap = copy[i];
    copy[i] = copy[j]!;
    copy[j] = swap!;
  }
  return copy.slice(0, n);
}
