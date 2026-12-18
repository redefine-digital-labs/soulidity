import {
  wallets,
  signInSui,
  clearSui,
  connected,
  writeBookmark,
} from "/wallet.js";
import { chains as memoChains } from "./chains.js";
import { mix, diverse } from "./variety.js";
const chains = { ...memoChains, Tezos: [0, "", "tzkt.io/"] };
let kind = new URLSearchParams(location.search).get("kind") || "all";
if (!["all", "memo", "media"].includes(kind)) kind = "all";

const $ = (id) => document.getElementById(id),
  icon = (name) => '<i data-lucide="' + name + '"></i>',
  icons = () => lucide.createIcons();
const esc = (v) =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const short = (v) => (v ? v.slice(0, 6) + "…" + v.slice(-4) : "Anonymous");
const colors = [
  "#566ee7",
  "#194bff",
  "#edb600",
  "#8050d1",
  "#3288cd",
  "#fa252b",
  "#191621",
  "#ff9415",
  "#222",
  "#242934",
  "#454478",
  "#189de7",
  "#3267f1",
];
const marks = ["♦", "●", "◈", "∞", "A", "O", "≋", "₿", "S", "X", "⚛", "▽", "ꜩ"];
const coin = (c) => {
  if (c === "Sui")
    return '<span class="coin" style="background:#4897e4">S</span>';
  let i = Object.keys(chains).indexOf(c);
  return (
    '<span class="coin" style="background:' +
    colors[i] +
    '">' +
    marks[i] +
    "</span>"
  );
};
function draw() {
  const ctx = $("art").getContext("2d"),
    ink = "#362820",
    orange = "#ff6726",
    light = "#ffae61";
  function box(x, y, w, h, c = ink) {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  }
  function line(x, y, a, b, c = ink, s = 1) {
    let l = Math.max(Math.abs(a - x), Math.abs(b - y));
    for (let i = 0; i <= l; i++)
      box(
        Math.round(x + ((a - x) * i) / l),
        Math.round(y + ((b - y) * i) / l),
        s,
        s,
        c,
      );
  }
  for (let i = 0; i < 190; i += 4) {
    let y = Math.round(34 + 13 * Math.sin(i / 20));
    box(i + 17, y, 2, 1, "#dc925b");
  }
  function cube(x, y) {
    for (let i = -7; i <= 7; i++) {
      let d = Math.floor(Math.abs(i) / 2);
      box(x + i, y + d, 1, 17 - d * 2);
      box(x + i, y + 1 + d, 1, 7 - d * 2, "#fff4da");
      if (Math.abs(i) < 7 && i)
        box(x + i, y + 9 - d, 1, 7, i < 0 ? light : orange);
    }
  }
  cube(55, 12);
  cube(167, 40);
  for (const [x, y] of [
    [34, 42],
    [79, 8],
    [145, 15],
    [193, 26],
    [131, 53],
    [65, 52],
  ]) {
    box(x - 3, y, 7, 1);
    box(x, y - 3, 1, 7);
    box(x - 1, y - 1, 3, 3, orange);
  }
  for (let i = 0; i < 46; i++) {
    let y = 20 - Math.floor(i / 5);
    box(88 + i, y + 4, 1, 31, ink);
    box(85 + i, y, 1, 32);
    if (i > 0 && i < 45) box(85 + i, y + 2, 1, 28, orange);
    if (i > 1 && i < 44)
      box(85 + i, y + 2, 1, Math.floor(Math.min(i, 45 - i) * 0.78) + 1, light);
  }
  line(86, 49, 101, 32, ink, 2);
  line(129, 41, 115, 31, ink, 2);
  line(85, 21, 107, 35, ink, 2);
  line(107, 35, 129, 13, ink, 2);
  line(87, 21, 106, 33, "#ffda98");
  line(108, 33, 128, 13, "#ffda98");
  for (let i = 0; i < 3; i++) box(72 - i * 4, 29 + i * 5, 9 + i * 2, 1, ink);
}
draw();
function avatar(seed) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 12;
  const ctx = canvas.getContext("2d");
  let n = 1;
  for (const c of seed) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  let hue = n % 360;
  ctx.fillStyle = "hsl(" + hue + " 70% 91%)";
  ctx.fillRect(0, 0, 12, 12);
  for (let y = 2; y < 10; y++)
    for (let x = 2; x < 6; x++) {
      n = (1664525 * n + 1013904223) >>> 0;
      if (n % 7 < 3) continue;
      ctx.fillStyle = "hsl(" + hue + " 64% " + (n % 3 ? 46 : 30) + "%)";
      ctx.fillRect(x, y, 1, 1);
      ctx.fillRect(11 - x, y, 1, 1);
    }
  return canvas.toDataURL();
}
function landscape() {
  const ctx = $("sky").getContext("2d");
  const rect = (x, y, w, h, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  };
  const g = ctx.createLinearGradient(0, 0, 0, 90);
  ["#93ccf6", "#ffe1bb", "#ffae7d"].forEach((c, i) => g.addColorStop(i / 2, c));
  rect(0, 0, 540, 90, g);
  for (const [x, y, r] of [
    [295, 28, 12],
    [338, 16, 20],
    [442, 28, 15],
    [511, 8, 22],
    [274, 10, 6],
    [410, 7, 9],
    [471, 13, 7],
  ]) {
    for (let i = -r; i <= r; i++) {
      const h = Math.floor(
        Math.max(
          0,
          Math.sin(((i + r) / r) * 3.14) * r * 0.37 + Math.cos(i * 0.45) * 2,
        ),
      );
      rect(x + i, y - h, 1, h + 1, "#fff9e9");
    }
    rect(x - r - 7, y + 2, r + 6, 1, "#fff4db");
  }
  for (let i = -16; i <= 16; i++) {
    const w = Math.round(Math.sqrt(256 - i * i));
    rect(451 - w, 47 + i, w * 2, 1, "#fffbd3");
  }
  for (let x = 0; x < 540; x++) {
    for (let i = 0; i < 3; i++) {
      let y =
        55 +
        i * 12 +
        Math.sin(x * 0.029 + i * 2) * 9 +
        Math.sin(x * 0.12 + i) * 3 +
        Math.sin(x * 0.31) * 1.4 -
        Math.max(0, x - 480) * 0.39;
      rect(x, Math.round(y), 1, 90, ["#c59092", "#926f8c", "#4c506d"][i]);
    }
  }
  for (let x = 500; x < 540; x += 4) {
    const h = Math.floor(6 + (x - 500) * 0.44 + 7 * Math.sin(x));
    for (let i = 0; i < h; i++)
      rect(
        x - Math.floor(i / 5),
        80 - h + i - Math.round((x - 500) * 0.43),
        1 + 2 * Math.floor(i / 5),
        3,
        "#34374d",
      );
  }
}
landscape();
let feed = [],
  incoming = [],
  status = {},
  view = "all",
  onlyForeign = false,
  limit = 12;
const isSui = () => address.length === 66;
let deployment = null,
  selectedWallets = [],
  pendingSave = null,
  writeBusy = false;
const saved = new Map();
async function loadSaved() {
  const rev = ++revision;
  try {
    const data = await api("saved");
    if (rev !== revision) return;
    address = data.address;
    if (data.deployment) deployment = data.deployment;
    saved.clear();
    for (const row of data.rows) saved.set(row.id, row);
    problem = "";
  } catch {
    if (rev !== revision) return;
    problem = "Cannot load Sui bookmarks. Retry before making changes.";
  }
  busy = "";
  render();
}
async function suiConnect(wallet) {
  if (busy) return;
  selectedWallets = wallets();
  if (!wallet && selectedWallets.length !== 1) {
    problem = selectedWallets.length
      ? "Choose a Sui wallet."
      : "No Sui wallet detected. Open this page in a browser with a Sui Wallet Standard extension.";
    render();
    return;
  }
  const rev = ++revision;
  busy = "Sign the login message in your Sui wallet…";
  problem = "";
  render();
  try {
    await signInSui(wallet || selectedWallets[0], api, logout);
    if (rev !== revision) return;
    selectedWallets = [];
    if (view === "mine") await loadMail();
    else await loadSaved();
  } catch (e) {
    if (rev !== revision) return;
    busy = "";
    problem =
      "Sui sign-in was not completed. Try a standard Sui key account on mainnet.";
    render();
  }
}
function gate() {
  const isSaved = view === "saved";
  const title = isSaved ? "Saved" : "My messages";
  const description = isSaved
    ? "Connect your Sui wallet to see your public bookmarks across chains."
    : "Read public message events for your Sui address or connect an EVM account.";
  return (
    '<div class="gate"><span>' +
    icon(isSaved ? "bookmark" : "mail") +
    "</span><h2>" +
    title +
    "</h2><p>" +
    description +
    '</p><button id="suiConnect" ' +
    (busy ? "disabled" : "") +
    ">" +
    icon("wallet") +
    "Connect Sui wallet</button>" +
    (!isSaved
      ? '<button id="connect" ' +
        (busy ? "disabled" : "") +
        ">Use EVM wallet</button>"
      : "") +
    '<small>Sign in with a message. No gas or token approvals.</small><p role="status">' +
    esc(busy || problem) +
    "</p>" +
    (selectedWallets.length > 1
      ? selectedWallets
          .map(
            (w, i) =>
              '<button data-wallet="' + i + '">' + esc(w.name) + "</button>",
          )
          .join(" ")
      : "") +
    (problem && !selectedWallets.length
      ? '<button id="copySite">Copy page link</button>'
      : "") +
    (isSaved && !deployment
      ? '<small class="waiting">Sui mainnet · Contract not published yet. Saving is disabled.</small>'
      : "") +
    "</div>"
  );
}
function reviewBookmark(t) {
  if (writeBusy) return;
  if (!isSui() || !connected(address)) {
    pendingSave = t;
    reset("saved");
    if (address && !isSui()) address = "";
    problem = "";
    selectedWallets = [];
    busy = "";
    render();
    scrollTo(0, 0);
    return;
  }
  if (!deployment) {
    toast("Saving is disabled until mainnet publication.");
    return;
  }
  const item = saved.get(t.id);
  const modal = $("modal");
  modal.innerHTML =
    "<h2>" +
    (item ? "Remove bookmark?" : "Save on Sui?") +
    "</h2><p>" +
    esc(t.chain) +
    " · " +
    esc(t.text.slice(0, 130)) +
    "</p><p>" +
    esc(short(address)) +
    ' · Sui mainnet</p><p>This public transaction costs SUI. Removing a bookmark does not erase its history. Review gas in your wallet.</p><button id="submitSave">Review in wallet</button> <button id="cancelSave">Cancel</button>';
  $("cancelSave").onclick = () => modal.close();
  $("submitSave").onclick = async () => {
    if (writeBusy) return;
    writeBusy = true;
    modal.close();
    try {
      await writeBookmark(deployment, address, t, item?.objectId);
      pendingSave = null;
      await loadSaved();
      toast("Transaction confirmed on Sui.");
    } catch (e) {
      toast(
        e.message?.startsWith("Check transaction")
          ? e.message
          : "Transaction not confirmed. Check your wallet.",
      );
    } finally {
      writeBusy = false;
    }
  };
  modal.showModal();
}

const translations = new Map(),
  opened = new Set(),
  pending = new Set(),
  failed = new Set(),
  expanded = new Set();
const native = new Intl.DisplayNames(["en"], { type: "language" });
const isForeign = (t) => t.lang !== "en" && t.lang !== "und";
const link = (t) =>
  "https://" +
  (t.chain === "Sui" ? "suiscan.xyz/mainnet/tx/" : chains[t.chain][2]) +
  encodeURIComponent(t.hash);
const time = (t) => {
  const s = (Date.now() - t) / 1000;
  return s < 60
    ? "Now"
    : s < 3600
      ? Math.floor(s / 60) + "m"
      : s < 86400
        ? Math.floor(s / 3600) + "h"
        : new Date(t).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            ...(new Date(t).getFullYear() !== new Date().getFullYear() && {
              year: "numeric",
            }),
          });
};
function name(code) {
  try {
    return native.of(code) || "original";
  } catch {
    return "original";
  }
}
function translation(t) {
  if (!isForeign(t)) return "";
  const tr = translations.get(t.id);
  if (opened.has(t.id) && tr)
    return (
      '<section class="translated"><small>' +
      icon("languages") +
      " Translated from " +
      esc(name(tr.source)) +
      " by Google</small><p>" +
      esc(tr.text) +
      '</p><button data-act="translate">Hide translation</button></section>'
    );
  return (
    '<button class="translate" data-act="translate" title="Translate to English with Google" ' +
    (pending.has(t.id) ? "disabled" : "") +
    ">" +
    (pending.has(t.id)
      ? "Translating…"
      : failed.has(t.id)
        ? "Translation unavailable · Retry"
        : "Translate post") +
    "</button>"
  );
}
function artwork(t) {
  const url =
    "https://objkt.com/tokens/" +
    encodeURIComponent(t.contract) +
    "/" +
    encodeURIComponent(t.token);
  return (
    '<div class="artline">' +
    icon(t.kind === "published" ? "image" : "layers") +
    {
      published: "Published",
      minted: "Minted",
      issued: "Received a new issue",
    }[t.kind] +
    '</div><a class="artwork" href="' +
    url +
    '" target="_blank" rel="noreferrer"><img loading="lazy" decoding="async" src="/art/' +
    esc(t.cid) +
    '" alt="' +
    esc(t.text) +
    '"><div><strong>' +
    esc(t.text) +
    "</strong><small>" +
    (t.creator === t.contract ? "Collection " : "By ") +
    esc(t.creator === t.from && t.alias ? t.alias : short(t.creator)) +
    " · #" +
    esc(t.token) +
    "</small>" +
    icon("arrow-up-right") +
    "</div></a>"
  );
}
function card(t) {
  const more = t.text.length > 300 && !expanded.has(t.id);
  const save = saved.has(t.id);
  return (
    '<article id="post-' +
    esc(t.id) +
    '" data-id="' +
    esc(t.id) +
    '"><img alt="" src="' +
    avatar(t.from || t.hash) +
    '"><div class="content"><div class="meta"><button class="address" data-act="from" title="' +
    esc(t.from) +
    '">' +
    esc(t.alias || short(t.from)) +
    '</button><button class="badge" data-act="chain">' +
    coin(t.chain) +
    t.chain +
    '</button><time title="' +
    new Date(t.time).toUTCString() +
    '">' +
    time(t.time) +
    "</time></div>" +
    (t.kind
      ? artwork(t)
      : '<p dir="auto" lang="' +
        esc(t.lang) +
        '">' +
        esc(more ? t.text.slice(0, 280) + "…" : t.text) +
        "</p>") +
    (more ? '<button class="more" data-act="more">Show more</button>' : "") +
    translation(t) +
    '<div class="actions"><a href="' +
    link(t) +
    '" target="_blank" rel="noreferrer">' +
    icon("arrow-up-right") +
    ' Transaction</a><button data-act="save" title="' +
    (save ? "Remove from saved" : "Save post") +
    '" class="' +
    (save ? "active" : "") +
    '">' +
    icon("bookmark") +
    '</button><button data-act="share" title="Copy link to post">' +
    icon("share") +
    "</button></div></div></article>"
  );
}
let layout =
  new URLSearchParams(location.search).get("layout") === "b" ? "b" : "a";
let popular = false,
  lang = "",
  counts = {};
const isA = () => layout === "a";
function setLayout(next) {
  layout = next;
  document.body.dataset.layout = layout;
  const url = new URL(location.href);
  url.searchParams.set("layout", layout);
  history.replaceState(null, "", url);
  document.querySelectorAll(".compare button").forEach((b) => {
    b.setAttribute("aria-pressed", b.dataset.layout === layout);
  });
}
setLayout(layout);
let address = "",
  messages = [],
  folder = "all",
  busy = "",
  problem = "",
  revision = 0;
const hexMessage = (text) =>
  "0x" +
  Array.from(new TextEncoder().encode(text), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
async function api(path, data) {
  const r = await fetch(
    "/api/" + path,
    data
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      : {},
  );
  if (r.status === 401 && ["mine", "saved"].includes(path))
    return { address: "", rows: [] };
  if (!r.ok) throw Error("Request failed");
  return r.json();
}
async function loadMail() {
  const rev = ++revision;
  try {
    const result = await api("mine");
    if (rev !== revision) return;
    address = result.address;
    messages = result.rows;
    if (!address) folder = "all";
    problem = result.unavailable
      ? "Sui event service is temporarily unavailable."
      : "";
  } catch {
    if (rev !== revision) return;
    address = "";
    messages = [];
    problem = "Could not load messages. Click My messages to retry.";
  }
  busy = "";
  render();
}
async function logout() {
  clearSui();
  selectedWallets = [];
  pendingSave = null;
  saved.clear();
  ++revision;
  address = "";
  messages = [];
  folder = "all";
  busy = "";
  problem = "";
  render();
  try {
    await api("logout", {});
  } catch {
    toast("Could not end the server session. Please retry.");
  }
}
async function connect() {
  if (busy || view !== "mine") return;
  const wallet = window.ethereum;
  if (!wallet?.request) {
    problem =
      "No wallet detected. Open this page in a browser with MetaMask or Rabby.";
    render();
    return;
  }
  const rev = ++revision;
  const request = (method, params = []) => wallet.request({ method, params });
  try {
    problem = "";
    busy = "Choose an account in your wallet…";
    render();
    const [account] = await request("eth_requestAccounts");
    if (rev !== revision || view !== "mine") return;
    const chain = await request("eth_chainId");
    const { nonce, message } = await api("login", { address: account, chain });
    if (rev !== revision || view !== "mine") return;
    busy = "Confirm the sign-in message…";
    render();
    const signature = await request("personal_sign", [
      hexMessage(message),
      account,
    ]);
    if (rev !== revision || view !== "mine") return;
    if (
      (await request("eth_accounts"))[0]?.toLowerCase() !==
      account.toLowerCase()
    )
      throw Error();
    await api("verify", { nonce, signature });
    await loadMail();
  } catch (e) {
    if (rev !== revision) return;
    busy = "";
    problem =
      e.code === 4001
        ? "Sign-in cancelled."
        : "Sign-in failed. Please try again.";
    render();
  }
}
window.ethereum?.on?.("accountsChanged", (accounts) => {
  if (
    !isSui() &&
    address &&
    accounts[0]?.toLowerCase() !== address.toLowerCase()
  )
    logout();
});
function renderMail() {
  const mine = view === "mine",
    bookmarks = view === "saved",
    privateView = mine || bookmarks;
  const locked = privateView && (!address || (bookmarks && !isSui()));
  document.body.classList.toggle("mine", privateView);
  document.body.classList.toggle("locked", locked);
  $("mail").innerHTML = "";
  if (!privateView) return;
  if (locked) {
    $("mail").innerHTML = gate();
    return;
  }
  if (bookmarks) {
    $("mail").innerHTML =
      '<div class="identity"><h2>Saved</h2><span>' +
      esc(short(address)) +
      '</span><button id="logout">Sign out</button></div><small>Sui mainnet · ' +
      (deployment
        ? "Public onchain bookmarks"
        : "Contract not published yet. Saving is disabled.") +
      '</small><p class="saveStatus">' +
      esc(busy || problem) +
      "</p>" +
      (!connected(address)
        ? '<button id="suiConnect">Reconnect Sui wallet</button>'
        : pendingSave && deployment
          ? '<button id="savePending">Review bookmark</button>'
          : "");
    return;
  }
  $("mail").innerHTML =
    '<div class="identity"><h2>My messages</h2><span title="' +
    esc(address) +
    '">' +
    short(address) +
    '</span><button id="logout">Sign out</button></div><small>' +
    (isSui()
      ? esc(
          problem ||
            "Sui · Public message fields from the last 25 affected transactions. Only the first eight events per transaction are sampled.",
        )
      : "Only messages captured by MEMO are shown. This history may be incomplete.") +
    '</small><div class="folders">' +
    ["all", "received", "sent"]
      .map(
        (f) =>
          '<button data-folder="' +
          f +
          '" aria-pressed="' +
          (f === folder) +
          '">' +
          f[0].toUpperCase() +
          f.slice(1) +
          " · " +
          messages.filter((t) => f === "all" || t[f]).length +
          "</button>",
      )
      .join("") +
    "</div>";
}

function render() {
  renderMail();
  $("kinds").hidden = view !== "all";
  document.querySelector('[data-sort="popular"]').hidden = kind === "media";
  document
    .querySelectorAll("[data-kind]")
    .forEach((b) => b.setAttribute("aria-pressed", b.dataset.kind === kind));

  const q = $("query").value.trim().toLowerCase(),
    chain = $("network").value;
  $("title").textContent =
    view === "saved" ? "Saved" : kind === "media" ? "Media" : "Latest";
  document
    .querySelectorAll("nav button")
    .forEach((b) => b.classList.toggle("active", b.dataset.view === view));
  document
    .querySelectorAll("[data-sort]")
    .forEach((b) =>
      b.setAttribute(
        "aria-pressed",
        (b.dataset.sort === "popular") === popular,
      ),
    );
  $("languages").classList.toggle("active", onlyForeign);
  $("languages").setAttribute("aria-pressed", onlyForeign);
  const source =
    view === "mine"
      ? messages.filter((t) => folder === "all" || t[folder])
      : view === "all"
        ? feed.filter(
            (t) =>
              kind === "all" || (kind === "memo" ? !t.kind : Boolean(t.cid)),
          )
        : [...saved.values()];
  const codes = [...new Set([...source.map((t) => t.lang), lang])]
    .filter(Boolean)
    .sort();
  $("lang").innerHTML =
    '<option value="">All languages</option>' +
    codes
      .map(
        (c) =>
          '<option value="' +
          esc(c) +
          '">' +
          esc(name(c) === c ? "Other (" + c + ")" : name(c)) +
          "</option>",
      )
      .join("");
  $("lang").value = lang;
  const matched = source.filter(
    (t) =>
      (isA() ? !lang || t.lang === lang : !onlyForeign || isForeign(t)) &&
      [t.text, t.alias, t.creator, t.contract, t.from, t.to, t.hash]
        .join(" ")
        .toLowerCase()
        .includes(q),
  );
  counts = { "": matched.length };
  for (const t of matched) counts[t.chain] = (counts[t.chain] || 0) + 1;
  let rows = matched.filter((t) => !chain || t.chain === chain);
  if (isA() && popular && kind !== "media") {
    const activity = new Map();
    for (const t of rows)
      if (t.to) activity.set(t.to, 1 + (activity.get(t.to) || 0));
    rows.sort(
      (a, b) =>
        (activity.get(b.to) || 0) - (activity.get(a.to) || 0) ||
        b.time - a.time,
    );
  }
  if (view === "all" && kind === "all" && !q && !chain) rows = mix(rows);
  if (view === "all" && !q && (kind === "media" || chain === "Tezos"))
    rows = diverse(rows);
  $("summary").textContent =
    isA() && popular && kind !== "media"
      ? "Ranked by messages to the same address in this sample."
      : "";
  $("list").innerHTML =
    rows.slice(0, limit).map(card).join("") ||
    '<div class="empty">' +
      (q || chain || (isA() ? lang : onlyForeign)
        ? 'No matches. <button data-view="' + view + '">Clear filters</button>'
        : view === "saved"
          ? deployment
            ? "No onchain bookmarks yet."
            : "Awaiting mainnet publication."
          : view === "mine"
            ? "No matching messages in the current sample."
            : "Waiting for messages…") +
      "</div>";
  $("end").innerHTML =
    rows.length > limit
      ? '<button id="more">Load more</button>'
      : rows.length
        ? "You’re caught up."
        : "";
  updateStatus();
  icons();
}
function updateStatus() {
  const n = Object.values(status).filter((s) => s.ok).length;
  $("live").textContent = n ? "Live · " + n + " chains" : "Connecting";
  $("count").textContent = n + " / " + Object.keys(chains).length + " online";
  $("side").textContent = isA() ? "Chains" : "Network status";
  if (isA()) {
    const area = $("networks"),
      offset = area.scrollLeft;
    area.innerHTML = ["", ...Object.keys(chains)]
      .map(
        (c) =>
          '<button data-network="' +
          c +
          '" aria-pressed="' +
          (c === $("network").value) +
          '">' +
          (c ? coin(c) + c : '<span class="stack">◈</span> All chains') +
          "<small>" +
          (counts[c] || 0) +
          "</small></button>",
      )
      .join("");
    area.scrollLeft = offset;
    return;
  }
  $("networks").innerHTML = Object.keys(chains)
    .map(
      (c) =>
        '<button data-network="' +
        c +
        '" title="' +
        (status[c]?.ok ? "Online" : "Unavailable") +
        '">' +
        coin(c) +
        c +
        '<i class="' +
        (status[c]?.ok ? "on" : "") +
        '"></i></button>',
    )
    .join("");
}
$("network").innerHTML =
  '<option value="">All chains</option>' +
  Object.keys(chains)
    .map((c) => "<option>" + c + "</option>")
    .join("");
function reset(v = "all") {
  view = v;
  kind = "all";
  const url = new URL(location.href);
  url.searchParams.delete("kind");
  if (v === "mine" || v === "saved") url.searchParams.set("view", v);
  else url.searchParams.delete("view");
  url.hash = "";
  history.replaceState(null, "", url);
  popular = false;
  lang = "";
  onlyForeign = false;
  limit = 12;
  $("query").value = "";
  $("network").value = "";
}
function jump(id) {
  reset();
  if (feed.find((t) => t.id === id)?.kind)
    $("query").value = feed.find((t) => t.id === id).hash;
  const index = feed.findIndex((t) => t.id === id);
  if (index < 0) return toast("This post is no longer in the local feed.");
  limit = Math.max(12, index + 1);
  expanded.add(id);
  render();
  const el = $("post-" + id);
  el.scrollIntoView({ block: "center" });
  el.classList.add("highlight");
}
let timer;
function toast(msg) {
  $("toast").textContent = msg;
  clearTimeout(timer);
  timer = setTimeout(() => ($("toast").textContent = ""), 3000);
}
document.onclick = async (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  if (d.kind) {
    kind = d.kind;
    const url = new URL(location.href);
    url.searchParams.set("kind", kind);
    history.replaceState(null, "", url);
    $("network").value = "";
    lang = "";
    onlyForeign = false;
    limit = 12;
    popular = false;
    render();
    return;
  }
  if (b.id === "suiConnect") return suiConnect();
  if ("wallet" in d) return suiConnect(selectedWallets[Number(d.wallet)]);
  if (b.id === "savePending" && pendingSave) return reviewBookmark(pendingSave);
  if (b.id === "connect") return connect();
  if (b.id === "logout") return logout();
  if (b.id === "copySite") {
    try {
      await navigator.clipboard.writeText(location.href);
      toast("Link copied");
    } catch {
      toast("Copy the URL from your address bar.");
    }
    return;
  }
  if (d.folder) {
    folder = d.folder;
    limit = 12;
    render();
    return;
  }
  if (d.view) {
    ++revision;
    busy = "";
    problem = "";
    selectedWallets = [];
    pendingSave = null;
    if (d.view === "saved") {
      busy = "Checking your session…";
      loadSaved();
    }
    if (d.view === "mine") {
      address = "";
      messages = [];
      folder = "all";
      busy = "Checking your session…";
      loadMail();
    }
    reset(d.view);
    render();
    scrollTo(0, 0);
  }
  if (d.layout) {
    const anchor = [...document.querySelectorAll("article")].find(
      (a) => a.getBoundingClientRect().bottom > 110,
    );
    const top = anchor?.getBoundingClientRect().top;
    setLayout(d.layout);
    render();
    if (scrollY > 180 && anchor && $(anchor.id))
      scrollBy(0, $(anchor.id).getBoundingClientRect().top - top);
    return;
  }
  if (d.sort) {
    popular = d.sort === "popular";
    limit = 12;
    render();
  }

  if ("network" in d) {
    limit = 12;
    $("network").value = d.network;
    render();
    scrollTo(0, 0);
  }
  if (b.id === "more") {
    limit += 12;
    render();
  }
  if (!d.act) return;
  const id = b.closest("article").dataset.id,
    t =
      feed.find((t) => t.id === id) ||
      messages.find((t) => t.id === id) ||
      saved.get(id);
  if (d.act === "from" && t.from) {
    reset();
    $("query").value = t.from;
  }
  if (d.act === "chain" && t.chain !== "Sui") {
    $("network").value = t.chain;
    scrollTo(0, 0);
  }
  if (d.act === "more") expanded.add(id);
  if (d.act === "save") return reviewBookmark(t);
  if (d.act === "share") {
    const url = ["localhost", "127.0.0.1"].includes(location.hostname)
      ? link(t)
      : location.origin + "/#" + encodeURIComponent(id);
    try {
      await navigator.clipboard.writeText(url);
      toast("Link copied");
    } catch {
      toast("Could not copy link");
    }
    return;
  }
  if (d.act === "translate") {
    if (opened.has(id)) opened.delete(id);
    else {
      expanded.add(id);
      if (!translations.has(id)) {
        pending.add(id);
        failed.delete(id);
        render();
        try {
          const r = await fetch("/api/translate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id }),
          });
          if (!r.ok) throw Error();
          translations.set(id, await r.json());
        } catch {
          failed.add(id);
        } finally {
          pending.delete(id);
        }
      }
      if (translations.has(id)) opened.add(id);
    }
  }
  render();
};
$("query").oninput = $("network").onchange = () => {
  limit = 12;
  render();
};
$("lang").onchange = () => {
  lang = $("lang").value;
  limit = 12;
  render();
};
$("languages").onclick = () => {
  onlyForeign = !onlyForeign;
  limit = 12;
  render();
  toast(onlyForeign ? "Non-English posts only" : "All languages");
};
document.onkeydown = (e) => {
  if (e.key === "/" && document.activeElement !== $("query")) {
    e.preventDefault();
    $("query").focus();
  }
};
$("about").onclick = () => {
  $("modal").innerHTML =
    "<h2>How MEMO works</h2><p>We sample recent public transactions and filter out likely automated messages. NFT previews use Tezos issuance events, public metadata and Objkt or IPFS thumbnails. Published matches the initiating wallet to the listed creator. Minted means a wallet initiated its own mint or claim. Other issues do not imply buyer interest. Similar images are filtered. The archive also includes selected historical Ethereum transactions. Some posts may be missed or misclassified.</p><p>Bookmarks are public Sui mainnet references. Sign-in is free. Writing or removing a bookmark requires gas.</p><p>Translate post sends only that public message to Google for English translation. The original stays visible.</p><button>Close</button>";
  $("modal").querySelector("button").onclick = () => $("modal").close();
  $("modal").showModal();
};
function theme(dark) {
  document.body.classList.toggle("dark", dark);
  $("theme").innerHTML = icon(dark ? "sun" : "moon");
  icons();
}
theme(localStorage.theme === "dark");
$("theme").onclick = () => {
  theme(!document.body.classList.contains("dark"));
  localStorage.theme = document.body.classList.contains("dark")
    ? "dark"
    : "light";
};
function apply() {
  feed = incoming;
  $("new").hidden = true;
  render();
}
$("new").onclick = () => {
  apply();
  scrollTo(0, 0);
};
let initial = true;
async function refresh() {
  try {
    const r = await fetch("/api/feed");
    const data = await r.json();
    status = data.status;
    deployment = data.deployment;
    if (address && data.address !== address && !busy) {
      saved.clear();
      clearSui();
      address = "";
      messages = [];
      render();
    }
    if (view === "saved" && !busy && address) loadSaved();
    if (view === "mine" && !busy) loadMail();
    incoming = data.feed.filter(
      (t) =>
        !/^(?:delegated with |cc shipment:)|\b(?:slots win|luckyhash)\b/i.test(
          t.text,
        ),
    );
    incoming.push(...(data.art || []));
    const ids = new Set(feed.map((t) => t.id)),
      n = incoming.filter((t) => !ids.has(t.id)).length;
    if (
      initial ||
      (!scrollY &&
        view === "all" &&
        !$("query").value &&
        !$("network").value &&
        !(isA() ? lang : onlyForeign) &&
        !opened.size)
    ) {
      apply();
      if (initial && location.hash)
        jump(decodeURIComponent(location.hash.slice(1)));
      initial = false;
    } else {
      updateStatus();
      $("new").hidden = !n;
      $("new").textContent = n + " new " + (n === 1 ? "post" : "posts") + " ↑";
    }
  } catch {
    $("live").textContent = "Reconnecting…";
  }
}
new IntersectionObserver(
  (entries) => {
    if (entries[0].isIntersecting && $("more")) $("more").click();
  },
  { rootMargin: "400px" },
).observe($("end"));
if (new URLSearchParams(location.search).get("view") === "saved") {
  reset("saved");
  busy = "Checking your session…";
  render();
  loadSaved();
}
if (new URLSearchParams(location.search).get("view") === "mine") {
  reset("mine");
  busy = "Checking your session…";
  render();
  loadMail();
}
refresh();
setInterval(refresh, 30000);
