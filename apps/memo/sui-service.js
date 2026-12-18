import { SuiGrpcClient } from "@mysten/sui/grpc";
import { bcs } from "@mysten/sui/bcs";
import { normalizeSuiAddress } from "@mysten/sui/utils";
import { mailbox } from "./mailbox.js";
import { clean } from "./scan.js";
import { chains } from "./chains.js";

const client = new SuiGrpcClient({
  network: "mainnet",
  baseUrl: "https://fullnode.mainnet.sui.io:443",
});
const packageId = process.env.MEMO_SUI_PACKAGE,
  registry = process.env.MEMO_SUI_REGISTRY;
const valid = (id) => /^0x[0-9a-f]{64}$/.test(id) && BigInt(id) > 0n;
export const deployment =
  valid(packageId) && valid(registry) ? { packageId, registry } : null;
const bytes = bcs.byteVector();
export const Bookmark = bcs.struct("Bookmark", {
  id: bcs.Address,
  source: bcs.struct("Reference", {
    owner: bcs.Address,
    chain: bytes,
    tx_hash: bytes,
    post_id: bytes,
  }),
  saved_ms: bcs.u64(),
});
const decode = (b) => new TextDecoder("utf8", { fatal: true }).decode(b);
export function parseBookmark(content, owner) {
  const obj = Bookmark.parse(content),
    r = obj.source;
  const chain = decode(r.chain),
    hash = decode(r.tx_hash),
    id = decode(r.post_id);
  if (
    r.owner !== owner ||
    !Object.hasOwn({ ...chains, Tezos: 1, Sui: 1 }, chain) ||
    !/^[a-zA-Z0-9_-]+$/.test(hash) ||
    !/^[a-zA-Z0-9 _:-]+$/.test(id)
  )
    throw Error("Invalid source");
  return { objectId: obj.id, chain, hash, id, savedAt: Number(obj.saved_ms) };
}
export async function listSaved(owner) {
  if (!deployment) return [];
  let cursor = null;
  const refs = [];
  do {
    const page = await client.listOwnedObjects({
      owner,
      type: packageId + "::bookmarks::Bookmark",
      include: { content: true },
      cursor,
      limit: 50,
      signal: AbortSignal.timeout(12000),
    });
    for (const item of page.objects) {
      try {
        refs.push(parseBookmark(item.content, owner));
      } catch {
        /* Ignore unsupported references. */
      }
    }
    cursor = page.nextCursor ?? page.cursor;
  } while (cursor);
  return refs.sort((a, b) => b.savedAt - a.savedAt);
}
export function extractMessages(nodes, owner) {
  const rows = [];
  for (const tx of nodes) {
    for (const e of tx.effects?.events?.nodes || []) {
      const m = e.contents?.json;
      const raw = m?.memo ?? m?.message ?? m?.note;
      if (typeof raw !== "string" || !clean(raw) || !tx.sender?.address)
        continue;
      const recipient = m.recipient ?? m.receiver ?? m.to;
      const to =
        typeof recipient === "string" && /^0x[0-9a-f]{1,64}$/i.test(recipient)
          ? normalizeSuiAddress(recipient)
          : null;
      rows.push({
        id: "Sui" + tx.digest + ":" + e.sequenceNumber,
        hash: tx.digest,
        chain: "Sui",
        time: Date.parse(e.timestamp),
        text: raw,
        from: tx.sender.address,
        to,
      });
    }
  }
  return mailbox(rows, owner);
}
const recent = new Map();
export async function suiMessages(owner) {
  const cached = recent.get(owner);
  if (cached?.expires > Date.now()) return cached.rows;
  const query =
    "query Inbox($owner:SuiAddress!){transactions(last:25,filter:{affectedAddress:$owner}){nodes{digest sender{address} effects{events(first:8){nodes{sequenceNumber timestamp contents{json}}}}}}}";
  const response = await fetch("https://graphql.mainnet.sui.io/graphql", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables: { owner } }),
    signal: AbortSignal.timeout(12000),
  });
  const result = await response.json();
  if (!response.ok || result.errors)
    throw Error(result.errors?.[0]?.message || "Sui query failed");
  const rows = extractMessages(result.data.transactions.nodes, owner).sort(
    (a, b) => b.time - a.time,
  );
  if (recent.size >= 100) recent.delete(recent.keys().next().value);
  recent.set(owner, { rows, expires: Date.now() + 30000 });
  return rows;
}
