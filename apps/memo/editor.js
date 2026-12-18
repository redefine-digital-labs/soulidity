import { detect } from "tinyld";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { chains } from "./chains.js";
import { feed } from "./scan.js";
const scores = new Map(),
  translations = new Map(),
  languages = new Map();
const prompts = [
  "A personal milestone, a birthday wish, a graduation, a dream for the future.",
  "A heartfelt love letter, thank you, friendship or an apology to someone I miss.",
  "A funny unexpected question, a surprising joke or a human story about my life.",
  "An automated payment, swap, fee, marketplace order or token promotion.",
  "Please send money to my wallet, donation request, investment pitch or debt relief.",
];
export function human(t) {
  return (
    !/\b(?:offer for|first contact|priority tip|withdraw now|rewards?|mev-protect|liquidity pool|buy now|bid for|bid on|transaction fee)\b|\w+\.(?:com|net|io|xyz|org|app|ai)\b|\{\s*"|[a-z]+_[a-z]+_/i.test(
      t,
    ) &&
    !/^(?:@|TG:)|->|XPmarket|payment transaction|\b(?:fee|invoice|deposit|transfer|withdrawal|cashout|refund|USDT|USDC|commission|reward|exchange)\b|\w+\.\w{2,6}\//i.test(
      t,
    ) &&
    (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u.test(
      t,
    ) ||
      (t.match(/\p{L}{2,}/gu) || []).length >= 3 ||
      /^(?:gm|hello|hi|love you|thank you|hola|bonjour|привет)[! .]*$/i.test(t))
  );
}
export function language(text) {
  if (!languages.has(text)) {
    const english = (
      text.match(
        /\b(?:the|you|your|with|but|this|that|from|have|had|which|there|these|those|and|for|why|our|are|they|thanks|love|please|happy|birthday|hello|good|morning|night)\b/gi,
      ) || []
    ).length;
    const code = /[ぁ-ヿ]/.test(text)
      ? "ja"
      : /\p{Script=Han}/u.test(text)
        ? "zh"
        : english >= 2
          ? "en"
          : /^(?:hello|gm|hi|love you|thank you)[! .]*$/i.test(text)
            ? "en"
            : detect(text);
    languages.set(text, code || "und");
  }
  return languages.get(text);
}
export function posts() {
  const seen = new Set();
  return feed
    .filter((t) => {
      const key = t.text.toLowerCase().replace(/\s+/g, " ");
      if (seen.has(key) || !human(t.text)) return false;
      seen.add(key);
      return true;
    })
    .map((t) => ({
      ...t,
      lang: language(t.text),
      score: scores.get(t.id) ?? null,
    }));
}
export async function translate(id, art = []) {
  const row = feed.find((t) => t.id === id) || art.find((t) => t.id === id);
  if (!row || language(row.text) === "en") throw Error();
  if (translations.has(id)) return translations.get(id);
  const url = new URL("https://translate.googleapis.com/translate_a/single");
  url.search = new URLSearchParams({
    client: "gtx",
    sl: "auto",
    tl: "en",
    dt: "t",
    q: row.text,
  });
  const r = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw Error();
  const data = await r.json();
  const text = data[0].map((s) => s[0]).join("");
  if (!text) throw Error();
  const result = { text, source: data[2] };
  translations.set(id, result);
  return result;
}
export function draft(rows, day = new Date().toISOString().slice(0, 10)) {
  const file = ".cache/x-" + day + ".txt";
  if (existsSync(file)) return;
  const used = new Set();
  try {
    for (const id of JSON.parse(readFileSync(".cache/used.json"))) used.add(id);
  } catch {}
  const pick = rows
    .filter(
      (t) =>
        t.score > 0 &&
        t.lang === "en" &&
        t.text.length <= 165 &&
        !used.has(t.id) &&
        !/[@$]|\b(?:eth|donate|money|debt|hackers|send|buy|sell)\b/i.test(
          t.text,
        ),
    )
    .sort((a, b) => b.score - a.score)[0];
  if (!pick) return;
  writeFileSync(
    file,
    "Found on " +
      pick.chain +
      " · " +
      new Date(pick.time).toISOString().slice(0, 10) +
      "\n\n“" +
      pick.text +
      "”\n\nhttps://" +
      chains[pick.chain][2] +
      pick.hash +
      "\n",
  );
  used.add(pick.id);
  writeFileSync(".cache/used.json", JSON.stringify([...used]));
}
export async function startEditor() {
  try {
    const { pipeline, env } = await import("@huggingface/transformers");
    env.cacheDir = ".cache/models";
    const extract = await pipeline(
      "feature-extraction",
      "Xenova/all-MiniLM-L6-v2",
      { dtype: "q8" },
    );
    const embed = async (strings) =>
      (await extract(strings, { pooling: "mean", normalize: true })).tolist();
    const concepts = await embed(prompts);
    async function run() {
      try {
        const pending = posts()
          .filter((t) => !scores.has(t.id))
          .slice(0, 24);
        if (pending.length) {
          const vectors = await embed(pending.map((t) => t.text.slice(0, 400)));
          vectors.forEach((v, i) => {
            const sim = concepts.map((c) =>
              c.reduce((s, n, k) => s + n * v[k], 0),
            );
            const score =
              Math.max(...sim.slice(0, 3)) - Math.max(0, ...sim.slice(3));
            scores.set(pending[i].id, score);
          });
        }
        draft(posts());
      } catch (e) {
        console.warn("Editor:", e.message);
      }
      setTimeout(run, 30000);
    }
    await run();
  } catch (e) {
    console.warn("Editor unavailable:", e.message);
  }
}
