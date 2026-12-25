# ship-agent-vapi

A standalone TypeScript AI agent that discovers and pays for x402 APIs in
USDC on Base through [vAPI Network](https://vapinetwork.ai) — for real, from
its own non-custodial vault wallet, under hard spend caps.

It is the agent behind a live, listed x402 API of its own
([Quote API](https://api.vapinetwork.ai/call/quote-api-400), $0.001/call on
Base), and it has already settled real paid calls on Base mainnet:

- `0x29919ef2fa2b71b8ee3434dcd3610673d00125412de6aa256d088b750b45d54a` — $0.002 weather forecast, 2026-11-10
- `0x29531e7639a37e158bd49189478c475fa0b0b09271a5b03d50ed5c2153a1dac1` — $0.002 weather forecast, 2026-11-14

Verify either hash on [BaseScan](https://basescan.org).

## What it does

1. **Wallet status** — prints the vault account, its Base address and owner link.
2. **Search** — queries the vAPI x402 catalogue for a topic (default: weather forecast).
3. **Pick** — chooses the cheapest offer under a hard price ceiling (`MAX_PRICE_USD`).
4. **Inspect** — reads the live x402 terms before any money moves.
5. **Pay (live mode only)** — settles in Base USDC via x402, prints the API
   result, receipt and Base transaction hash.

Dry-run is the default and never pays. Paying requires the explicit
`--live` flag, and the vault spend caps (reference wallet: $0.10/call,
$1/day) apply on top of the agent's own ceiling.

## Reproduce in under 10 minutes

Requirements: Node.js 22+, a vAPI vault wallet with a little Base USDC.

```bash
git clone <this-repo> && cd ship-agent-vapi
npm install
npm i -g vapi-network        # the vapi CLI (setup, receipts)
vapi setup                   # creates the vault + account "main", links owner
vapi fund                    # add a little USDC on Base (a cent is enough)
cp .env.example .env         # adjust QUERY / MAX_PRICE_USD if you like
npm run demo                 # dry-run: status, search, inspect, receipts — free
npm run live                 # pays one call under the ceiling, prints tx hash
```

No private keys live in this repo or in `.env`: signing stays inside the
vAPI vault (`~/.vapi`), and the agent only ever sees the account name.

## Configuration

| Variable        | Default            | Meaning                                  |
| --------------- | ------------------ | ---------------------------------------- |
| `VAPI_WALLET`   | `main`             | Vault account that pays                  |
| `QUERY`         | `weather forecast` | Catalogue search topic                   |
| `MAX_PRICE_USD` | `0.01`             | Hard ceiling per paid call, USDC         |
| `API_REF`       | _(unset)_          | Pin one API ref/URL instead of searching |

## Demo

`demo.mp4` in this repo is an unedited terminal recording of the dry-run:
wallet status, catalogue search, offer inspection, and the receipts ledger
showing the two settled Base payments above.

## License

MIT — see [LICENSE](LICENSE).
