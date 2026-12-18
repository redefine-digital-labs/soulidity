import { clean, decode } from "./scan.js";
import { readFileSync, writeFileSync } from "node:fs";
let history = [];
try {
  history = JSON.parse(readFileSync(".cache/history.json"));
} catch {}
for (const addr of [
  "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045",
  "0x000000000000000000000000000000000000dEaD",
]) {
  let page = {};
  for (let i = 0; i < 22; i++) {
    try {
      const url =
        "https://eth.blockscout.com/api/v2/addresses/" +
        addr +
        "/transactions?" +
        new URLSearchParams({ ...page, filter: "to" });
      const data = await (
        await fetch(url, { signal: AbortSignal.timeout(65000) })
      ).json();
      for (const t of data.items) {
        const text = clean(decode(t.raw_input));
        if (
          history.some((row) => row.hash === t.hash) ||
          !text ||
          t.status !== "ok"
        )
          continue;
        history.push({
          id: "Ethereum" + t.hash + ":0",
          hash: t.hash,
          chain: "Ethereum",
          from: t.from.hash,
          to: t.to.hash,
          time: Date.parse(t.timestamp),
          text,
        });
      }
      console.log(i, history.length);
      writeFileSync(".cache/history.json", JSON.stringify(history));
      page = data.next_page_params;
      if (!page) break;
    } catch (e) {
      console.log(e.message);
      break;
    }
  }
}
