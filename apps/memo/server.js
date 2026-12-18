import { isValidPersonalMessageSignature } from "@mysten/sui/verify";
import { deployment, listSaved, suiMessages } from "./sui-service.js";
import { art, startArt } from "./art.js";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { SiweMessage, generateNonce } from "siwe";
import { getAddress } from "ethers";
import { posts, translate, startEditor } from "./editor.js";
import { mailbox } from "./mailbox.js";
import { feed, status, start } from "./scan.js";

const port = Number(process.env.PORT || 5173);
const tickets = new Map(),
  sessions = new Map();
setInterval(() => {
  for (const map of [tickets, sessions])
    for (const [key, v] of map) if (v.expires < Date.now()) map.delete(key);
}, 60000).unref();
const files = {
  "/": "index.html",
  "/variety.js": "variety.js",
  "/wallet.js": ".cache/wallet.js",
  "/app.js": "app.js",
  "/readable.js": "readable.js",
  "/style.css": "style.css",
  "/chains.js": "chains.js",
  "/icons.js": "node_modules/lucide/dist/umd/lucide.min.js",
};
createServer(async (req, res) => {
  const host = req.headers.host;
  const json = (data, code = 200) => {
    res.writeHead(code, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(data));
  };
  try {
    if (!["localhost:" + port, "127.0.0.1:" + port].includes(host))
      return json({}, 403);
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; connect-src 'self' https://fullnode.mainnet.sui.io; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
    );
    const path = req.url.split("?")[0];
    if (/^\/art\/[a-zA-Z0-9]{40,100}$/.test(path)) {
      const img = await readFile(".cache" + path);
      const mime =
        img[0] === 255
          ? "jpeg"
          : img[0] === 137
            ? "png"
            : img[0] === 71
              ? "gif"
              : "webp";
      res.writeHead(200, {
        "Content-Type": "image/" + mime,
        "Cache-Control": "public,max-age=86400",
        "X-Content-Type-Options": "nosniff",
      });
      return res.end(img);
    }
    if (Object.hasOwn(files, path)) {
      const file = files[path];
      const data = await readFile(file);
      res.writeHead(200, {
        "Content-Type":
          (file.endsWith("js")
            ? "application/javascript"
            : file.endsWith("css")
              ? "text/css"
              : "text/html") + "; charset=utf-8",
      });
      return res.end(data);
    }
    const sid = req.headers.cookie?.match(/(?:^|; )memo=([a-f0-9]+)/)?.[1];
    const user = sessions.get(sid);
    if (path === "/api/saved") {
      if (!(user?.expires > Date.now()) || !user.sui)
        return json({ deployment }, 401);
      const refs = await listSaved(user.address);
      const source = new Map([...posts(), ...art].map((t) => [t.id, t]));
      const rows = refs.map((r) => {
        const post = source.get(r.id);
        return post?.chain === r.chain && post.hash === r.hash
          ? { ...post, ...r }
          : {
              ...r,
              time: r.savedAt,
              lang: "en",
              text: "Saved reference · Open the original transaction to view this post.",
            };
      });
      return json({ address: user.address, rows, deployment });
    }
    if (path === "/api/mine") {
      if (!(user?.expires > Date.now())) return json({}, 401);
      if (user.sui) {
        try {
          return json({
            address: user.address,
            rows: await suiMessages(user.address),
          });
        } catch {
          return json({ address: user.address, rows: [], unavailable: true });
        }
      }
      return json({ address: user.address, rows: mailbox(feed, user.address) });
    }
    if (path === "/api/feed")
      return json({
        deployment,
        feed: posts(),
        art,
        status,
        address: user?.expires > Date.now() ? user.address : null,
      });
    if (req.method !== "POST" || req.headers.origin !== "http://" + host)
      return json({}, 403);
    let raw = "";
    for await (const part of req) {
      raw += part;
      if (raw.length > 5000) return json({}, 413);
    }
    const body = JSON.parse(raw);
    if (path === "/api/translate") return json(await translate(body.id, art));
    if (path === "/api/logout") {
      sessions.delete(sid);
      res.setHeader(
        "Set-Cookie",
        "memo=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict",
      );
      return json({});
    }
    if (path === "/api/sui-login") {
      const address = body.address;
      if (!/^0x[0-9a-f]{64}$/.test(address)) return json({}, 400);
      const nonce = generateNonce(),
        expires = Date.now() + 300000;
      const message = [
        "Sign in to MEMO on http://" + host,
        "Sui mainnet account: " + address,
        "No transaction or transfer.",
        "Nonce: " + nonce,
        "Expires: " + new Date(expires).toISOString(),
      ].join("\n");
      tickets.set(nonce, { address, host, expires, message, sui: true });
      return json({ nonce, message });
    }
    if (path === "/api/login") {
      const address = getAddress(body.address);
      const nonce = generateNonce(),
        expires = Date.now() + 300000;
      const msg = new SiweMessage({
        domain: host,
        address,
        statement: "Sign in to MEMO. No transaction or token approval.",
        uri: "http://" + host,
        version: "1",
        chainId: Number(body.chain),
        nonce,
        expirationTime: new Date(expires).toISOString(),
      });
      tickets.set(nonce, { msg, expires });
      return json({ message: msg.prepareMessage(), nonce });
    }
    if (path === "/api/verify") {
      const t = tickets.get(body.nonce);
      tickets.delete(body.nonce);
      if (!t || t.expires < Date.now()) return json({}, 401);
      if (t.sui) {
        if (
          t.host !== host ||
          !(await isValidPersonalMessageSignature(t.message, body.signature, {
            address: t.address,
            offline: true,
          }))
        )
          return json({}, 401);
      } else
        await t.msg.verify({
          signature: body.signature,
          domain: host,
          nonce: body.nonce,
        });
      const token = randomBytes(32).toString("hex"),
        address = t.sui ? t.address : t.msg.address;
      sessions.delete(sid);
      sessions.set(token, {
        address,
        sui: !!t.sui,
        expires: Date.now() + 86400000,
      });
      res.setHeader(
        "Set-Cookie",
        "memo=" + token + "; Path=/; HttpOnly; SameSite=Strict; Max-Age=86400",
      );
      return json({ address });
    }
    json({}, 404);
  } catch {
    json({ error: "Invalid request or signature" }, 400);
  }
}).listen(port, "127.0.0.1", () => {
  console.log("http://127.0.0.1:" + port);
  if (!process.env.OFFLINE) {
    start();
    startEditor();
    startArt();
  }
});
