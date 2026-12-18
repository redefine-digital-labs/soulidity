import {
  readFileSync,
  writeFileSync,
  existsSync,
  mkdirSync,
  renameSync,
} from "node:fs";
import sharp from "sharp";
import { similar } from "./variety.js";
import { language } from "./editor.js";
import { status } from "./scan.js";
const dir = ".cache/art/";
mkdirSync(dir, { recursive: true });
export let art = [];
try {
  art = JSON.parse(readFileSync(dir + "index.json"));
} catch {}
const address = /^tz[1-4][1-9A-HJ-NP-Za-km-z]{33}$/;
export function classify(t, tx) {
  const m = t.token?.metadata,
    user = t.to?.address;
  if (
    t.from ||
    !address.test(user) ||
    !m ||
    String(m.decimals) !== "0" ||
    tx?.status !== "applied"
  )
    return;
  const entry = tx.parameter?.entrypoint;
  if (!["mint", "create_token", "claim", "mint_existing"].includes(entry))
    return;
  if ((tx.initiator || tx.sender)?.address !== user) return "issued";
  if (Array.isArray(m.creators) && m.creators.includes(user))
    return ["mint", "create_token"].includes(entry) ? "published" : "minted";
  if (["claim", "mint", "mint_existing"].includes(entry)) return "minted";
}
export function candidate(t, tx) {
  const kind = classify(t, tx);
  if (!kind) return;
  const m = t.token.metadata,
    contract = t.token.contract.address,
    token = t.token.tokenId;
  const cid = m.thumbnailUri?.match?.(/^ipfs:\/\/([a-zA-Z0-9]{40,100})$/)?.[1];
  if (
    !cid ||
    !/^KT1\w{33}$/.test(contract) ||
    !/^\d{1,70}$/.test(token) ||
    typeof m.name !== "string" ||
    !m.name.trim() ||
    m.name.length > 140 ||
    /nsfw|explicit|nude|erotic|porn|adult|xxx|gore|https?:|airdrop|claim now|18\+/i.test(
      [m.name, m.tags, m.description].join(" "),
    ) ||
    m.isAdultContent ||
    m.isSensitive
  )
    return;
  return {
    id: "art-" + t.id,
    kind,
    chain: "Tezos",
    from: t.to.address,
    alias: t.to.alias?.slice(0, 35),
    creator:
      kind === "published"
        ? t.to.address
        : address.test(m.creators?.[0])
          ? m.creators[0]
          : contract,
    contract,
    token,
    cid,
    hash: tx.hash,
    time: Date.parse(t.timestamp),
    text: m.name,
    lang: language(m.name),
  };
}
async function get(path) {
  const r = await fetch("https://api.tzkt.io/v1/" + path, {
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw Error("TzKT " + r.status);
  return r.json();
}
async function preview(a) {
  const file = dir + a.cid;
  if (existsSync(file)) return true;
  for (const url of [
    "https://assets.objkt.media/file/assets-003/" +
      a.contract +
      "/" +
      a.token +
      "/thumb400",
    "https://gateway.pinata.cloud/ipfs/" + a.cid,
  ]) {
    try {
      const r = await fetch(url, {
        signal: AbortSignal.timeout(8000),
        redirect: "error",
      });
      if (
        !r.ok ||
        !/^image\/(webp|jpeg|png|gif)/.test(r.headers.get("content-type"))
      )
        continue;
      let size = 0;
      const parts = [];
      for await (const part of r.body) {
        size += part.length;
        if (size > 3000000) throw Error("Too large");
        parts.push(part);
      }
      const img = Buffer.concat(parts);
      if (
        !["RIFF", "GIF8"].includes(img.toString("ascii", 0, 4)) &&
        img.readUInt16BE(0) !== 0xffd8 &&
        img.toString("ascii", 1, 4) !== "PNG"
      )
        continue;
      writeFileSync(file, img);
      return true;
    } catch {}
  }
  return false;
}
export async function scanArt() {
  const rows = await get(
    "tokens/transfers?from.null=true&sort.desc=id&limit=100",
  );
  const ids = [
    ...new Set(
      rows
        .filter((t) => t.token.metadata && t.transactionId)
        .map((t) => t.transactionId),
    ),
  ];
  const txs = ids.length
    ? await get("operations/transactions?id.in=" + ids.join(",") + "&limit=100")
    : [];
  const byId = new Map(txs.map((tx) => [tx.id, tx]));
  const candidates = rows
    .map((t) => candidate(t, byId.get(t.transactionId)))
    .filter(Boolean);
  const seen = new Set(),
    queue = [];
  for (const a of candidates) {
    const group = a.kind + a.creator;
    if (seen.has(group)) continue;
    seen.add(group);
    if (!art.some((t) => t.id === a.id || t.cid === a.cid)) queue.push(a);
  }
  let ready = [];
  async function worker() {
    while (queue.length) {
      const row = queue.shift();
      if (await preview(row)) ready.push(row);
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker));
  const fingerprints = [];
  for (const item of [...art, ...ready]) {
    try {
      const raw = await sharp(dir + item.cid, { limitInputPixels: 16000000 })
        .flatten({ background: "white" })
        .toColourspace("srgb")
        .resize(12, 12, { fit: "fill" })
        .raw()
        .toBuffer();
      if (fingerprints.some((prev) => similar(prev, raw))) continue;
      fingerprints.push(raw);
      item.keep = true;
    } catch {}
  }
  const unique = new Set();
  art = [...ready, ...art]
    .sort((a, b) => b.time - a.time)
    .filter((a) => {
      if (!a.keep) return false;
      delete a.keep;
      const key = a.contract + "/" + a.token;
      if (unique.has(key) || unique.has(a.cid)) return false;
      unique.add(key);
      unique.add(a.cid);
      return true;
    })
    .slice(0, 90);
  writeFileSync(dir + "tmp", JSON.stringify(art));
  renameSync(dir + "tmp", dir + "index.json");
  status.Tezos = { ok: true, time: Date.now() };
  return {
    sample: rows.length,
    candidates: candidates.length,
    added: ready.length,
    total: art.length,
  };
}
export async function startArt() {
  try {
    await scanArt();
  } catch (e) {
    status.Tezos = { ok: false, time: Date.now() };
    console.warn("Tezos", e.message);
  }
  setTimeout(startArt, 180000);
}
