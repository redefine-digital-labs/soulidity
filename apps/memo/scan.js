import { readable } from "./readable.js";
import { chains } from "./chains.js";
import { mkdirSync, readFileSync, writeFileSync, renameSync } from "node:fs";
const decoder = new TextDecoder("utf8", { fatal: true });
export function decode(hex) {
  try {
    return decoder.decode(Buffer.from(hex.replace(/^0x/, ""), "hex"));
  } catch {
    return "";
  }
}
export function clean(raw) {
  const t = raw?.trim();
  if (
    !t ||
    !readable(t) ||
    t.length > 1200 ||
    /[\p{Cc}\p{Cf}]/u.test(t.replace(/[\n\r\t\u200d]/g, "")) ||
    !/[\p{L}\p{Extended_Pictographic}]/u.test(t)
  )
    return "";
  if (
    /^(?:[\[{<]|0x|[\w+/=-]{20,}$|[\d.-]+$|(?:swap|deposit|withdraw|send|out|refund|trade|add|bond|leave|limit|=)[:/]|data:)|https?:|www\.|t\.me\/|airdrop|claim now|免费领取/i.test(
      t,
    )
  )
    return "";
  if (
    /(?:[a-f0-9]{24}|[a-f0-9]{8}-[a-f0-9]{4}|offer by|prune|\bamm\b|^[\w-]+:\d+|\b(?:swap|bot|order|staking|relayer)\b|^\S{4,}\.\S+$)/i.test(
      t,
    )
  )
    return "";
  if (/^[a-z]{4,16}$/i.test(t) && !/^(?:auto|test)$/i.test(t)) return t;
  if (/[A-Za-z0-9+/]{32,}/.test(t)) return "";
  if (
    /^[a-z0-9_+\/:=-]+$|telegram stars|ref#|age #|service fee|выплата|private key|seed phrase|助记词|私钥|dividends|reward from|rent settings|free miner|successful recovery|auto-claim|arseholes|fuck|!! alert|\btest$/i.test(
      t,
    )
  )
    return "";
  return t;
}
async function get(url, body) {
  const r = await fetch(url, {
    signal: AbortSignal.timeout(12000),
    ...(body && {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  });
  if (!r.ok) throw Error(String(r.status));
  return r.json();
}
async function rpc(url, method, ...params) {
  const r = await get(url, { jsonrpc: "2.0", id: 1, method, params });
  if (!r.result || r.result.error)
    throw Error(r.error?.message || "RPC unavailable");
  return r.result;
}
const dir = ".cache";
mkdirSync(dir, { recursive: true });
export let feed = [];
try {
  feed = JSON.parse(readFileSync(dir + "/feed.json")).filter((t) =>
    clean(t.text),
  );
} catch {}
try {
  const history = JSON.parse(readFileSync(dir + "/history.json"));
  feed = [
    ...new Map(
      [...feed, ...history].filter((t) => clean(t.text)).map((t) => [t.id, t]),
    ).values(),
  ].sort((a, b) => b.time - a.time);
} catch {}
export const status = {};
const previous = {};
export async function scan(chain) {
  const [id, host] = chains[chain],
    rows = [];
  const add = (hash, from, to, time, text, index = 0) => {
    text = clean(text);
    if (text && hash && time)
      rows.push({
        id: chain + hash + ":" + index,
        chain,
        hash,
        from,
        to,
        time,
        text,
      });
  };
  try {
    if (id) {
      const url =
        process.env[host.toUpperCase().replaceAll("-", "_") + "_RPC"] ||
        "https://" + host + "-rpc.publicnode.com";
      let block = await rpc(url, "eth_getBlockByNumber", "latest", true);
      for (let j = 0; j < 3; j++) {
        if (+block.number <= previous[chain]) break;
        for (const tx of block.transactions)
          if (tx.to && tx.input.length > 2 && tx.input.length < 9604)
            add(
              tx.hash,
              tx.from,
              tx.to,
              +block.timestamp * 1000,
              decode(tx.input),
            );
        if (!j) status[chain] = { height: +block.number };
        if (j === 2 || +block.number - 1 <= previous[chain]) break;
        block = await rpc(
          url,
          "eth_getBlockByNumber",
          "0x" + (+block.number - 1).toString(16),
          true,
        );
      }
      previous[chain] = status[chain].height;
    } else if (chain === "Solana") {
      const url = process.env.SOLANA_RPC || "https://solana-rpc.publicnode.com";
      const sigs = await rpc(
        url,
        "getSignaturesForAddress",
        "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr",
        { limit: 150 },
      );
      for (const s of sigs)
        if (!s.err && s.memo)
          add(
            s.signature,
            null,
            null,
            s.blockTime * 1000,
            s.memo.replace(/^\[\d+\]\s*/, ""),
          );
    } else if (chain === "Stellar") {
      const data = await get(
        "https://horizon.stellar.org/transactions?order=desc&limit=100",
      );
      for (const t of data._embedded.records)
        if (t.successful && t.memo_type === "text")
          add(t.hash, t.source_account, null, Date.parse(t.created_at), t.memo);
    } else if (chain === "Bitcoin") {
      const base = "https://blockstream.info/api/";
      const [b] = await get(base + "blocks");
      if (previous[chain] !== b.id) {
        for (const t of await get(base + "block/" + b.id + "/txs"))
          t.vout.forEach((o, i) => {
            if (o.scriptpubkey_type === "op_return")
              add(
                t.txid,
                t.vin[0]?.prevout?.scriptpubkey_address,
                null,
                b.timestamp * 1000,
                decode(o.scriptpubkey_asm.split(" ").at(-1)),
                i,
              );
          });
        previous[chain] = b.id;
      }
    } else if (chain === "XRP") {
      const { ledger } = await rpc("https://s1.ripple.com:51234/", "ledger", {
        ledger_index: "validated",
        transactions: true,
        expand: true,
      });
      for (const t of ledger.transactions)
        t.Memos?.forEach(({ Memo }, i) =>
          add(
            t.hash,
            t.Account,
            t.Destination,
            (ledger.close_time + 946684800) * 1000,
            decode(Memo.MemoData),
            i,
          ),
        );
    } else if (chain === "TON") {
      const { transactions } = await get(
        "https://toncenter.com/api/v3/transactions?limit=100&sort=desc",
      );
      for (const t of transactions) {
        const m = t.in_msg;
        if (m?.message_content?.decoded?.type === "text_comment")
          add(
            Buffer.from(t.hash, "base64").toString("hex"),
            m.source,
            m.destination,
            t.now * 1000,
            m.message_content.decoded.comment,
          );
      }
    } else {
      const base = "https://cosmos-rest.publicnode.com/cosmos/";
      const { block } = await get(
        base + "base/tendermint/v1beta1/blocks/latest",
      );
      const { tx_responses } = await get(
        base + "tx/v1beta1/txs?query=tx.height%3D" + block.header.height,
      );
      for (const t of tx_responses)
        if (!t.code) {
          const m = t.tx.body.messages[0];
          add(
            t.txhash,
            m?.from_address || m?.delegator_address,
            m?.to_address,
            Date.parse(t.timestamp),
            t.tx.body.memo,
          );
        }
    }
    status[chain] = {
      ok: true,
      time: Date.now(),
      height: status[chain]?.height,
    };
    if (rows.length) {
      const seen = new Set();
      feed = [...rows, ...feed]
        .sort((a, b) => b.time - a.time)
        .filter((t) => {
          const key = t.id;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        })
        .slice(0, 2000);
      writeFileSync(dir + "/tmp", JSON.stringify(feed));
      renameSync(dir + "/tmp", dir + "/feed.json");
    }
  } catch (e) {
    status[chain] = { ok: false, time: Date.now() };
    console.warn(chain, e.message, e.cause?.code || "");
  }
}
export function start() {
  for (const c in chains) {
    const run = async () => {
      await scan(c);
      setTimeout(run, c === "Bitcoin" ? 120000 : 30000);
    };
    run();
  }
}
