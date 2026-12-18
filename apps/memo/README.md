# MEMO · Soulidity

MEMO is the public reader for Soulidity’s onchain world. It brings together messages, artwork and mint activity from public chains. The app runs independently from the main Soulidity web client. From the repository root, start in `apps/memo`.

Run `npm ci` and `npm start` with Node.js 22+ and open http://127.0.0.1:5173. The reader is local and requires no sign-in. Saved and My messages use on-demand Sui Wallet Standard personal signatures. My messages retains optional SIWE for EVM users. Run `npm test` for filters and language checks, or `TEST_SERVER=1 npm test` against a running instance to include the signature and inbox authorization tests.

## Coverage

The scanner samples 12 public networks approximately every 30 seconds (Bitcoin every 120 seconds). It inspects up to three recent EVM blocks, the first page of Bitcoin block transactions, 150 Solana memo signatures, 100 Stellar and TON transactions each, the latest XRP ledger and Cosmos Hub block. Online means the last scan succeeded. Sampling, heuristic filtering, missing metadata and reorganizations can affect results. The rolling cache holds 2,000 records.

Run `node history.js` before restarting for additional Ethereum history from Blockscout. This sample is biased toward messages to vitalik.eth and 0x…dEaD. All data and models live under .cache, excluded from Git.

## Reading and curation

Posts remain in their original language. TinyLD and script checks estimate the language locally. Translate post sends only the selected public message to Google's translation endpoint and expands an English translation underneath. Google may throttle this unofficial endpoint. Translations are cached in memory. Bookmarks are public Sui references when deployed. Legacy browser records remain untouched and are not automatically migrated. Local share links point to transaction explorers.

The editor downloads a quantized MiniLM model on first start, then scores messages locally against positive and negative example topics. English works best. Picks are unverified. While running, the editor writes at most one eligible English draft per UTC day to .cache/x-YYYY-MM-DD.txt, with source URL and original date. It skips days without eligible content. No X account is connected and nothing is posted automatically.

## Media
All mixes up to one image per three messages. Memos is text-only. Media groups NFT images regardless of event type. The Tezos pilot samples up to 100 recent issuance records via TzKT every three minutes. It checks the initiating wallet against recipient and creator metadata. These are event labels, not proof of authorship, purchase or human activity. Cached Objkt or IPFS previews are filtered by token, content identifier and a 12×12 color comparison. The feed spaces out repeated creators, collections and wallets. Visual similarity is approximate. Mint coverage is separate from the 12-chain message sampler.

## Sui mainnet preparation

No package or registry is configured by default. `npm start` bundles the browser wallet module and serves the reader. Saved stays disabled until a deployment exists. Personal sign-in uses single-use, address- and host-bound messages, expires after 24 hours, and supports standard keys verified offline. zkLogin and aliases are not supported. The Sui inbox is a limited read-only sample of memo, message and note fields from the first eight events of 25 recent affected transactions. An event is not proof of anyone's identity. EVM sign-in remains available for the EVM inbox.

Run `sui move test -p memo_sui -e mainnet` for local Move tests. Run `npm run estimate` after the web build to simulate publishing with a random placeholder sender, no actual gas selection, signatures or broadcast. The estimate assumes the publisher retains UpgradeCap. It is not a spending limit. Recheck the compiled digest, actual sender, network, UpgradeCap recipient and gas budget before signing. This repository does not publish on startup.

After a separately authorized publication, set MEMO_SUI_PACKAGE and MEMO_SUI_REGISTRY to the full 0x-prefixed package ID and shared Registry object ID from the same deployment. Restart the app. Verify package and registry ownership/type against mainnet before enabling wallets. The signer owns each Bookmark object. Removing it deletes the object, but prior activity remains public. Bookmarks store the source chain, transaction hash, post identifier and timestamp only. The contract does not authenticate the referenced content. The reader resolves cached items and falls back to an explorer link when unavailable. Duplicate protection uses a shared registry, which may become a throughput bottleneck.
