# Antex

> Built with Arc Studio - money-powered apps in minutes

This is the **project memory** - what Arc Studio remembers about building this app. It helps future agents (or humans) understand and extend the project.

---

## What This App Does

Antex is a deliverable EUR/USD FX forward on Arc. A business (hedger) and an allowlisted dealer agree a rate for a future date from a signed EIP-712 quote, both post USDC margin, the contract marks against Chainlink EUR/USD and enforces margin calls, and at maturity USDC and EURC swap atomically (or the difference is cash-settled in USDC). Idle margin can optionally earn Circle USYC yield (testnet).

Current targets: **Tenor v2 on Arc Mainnet (chain 5042)** at `0x17e1835B6af8FaDB2D581a4b3CEE86c8796D4212` and Tenor v2 on Arc Testnet at `0xfa9d0a455959c5fa6e57b4e3fdee9b062bacc3ee`. The v1 notes below are kept as history.

## Tech Stack

- Frontend: React 18, Vite, TypeScript, Tailwind CSS
- Web3: wagmi v2, viem v2, ConnectKit
- Contracts: Solidity 0.8.28 + Foundry. Sources in `contracts/`, unit tests in `contracts/test/*.t.sol`. Build with `bun run contracts:build` (`forge build`), test with `bun run contracts:test` (`forge test`).
- Wallet: injected (MetaMask, etc.)
- Chains: Arc Mainnet (5042, default in production) and Arc Testnet (5042002), switchable in the header
- Tokens: USDC (6 decimals, `0x3600000000000000000000000000000000000000`), EURC, USYC (testnet yield)
- Toasts: Sonner

## Key Files

- `src/App.tsx` - Main application logic
- `src/components/` - UI components
- `src/config.ts` - wagmi config (chains, connectors, transports)

## Tenor v1 (history: deployed on Arc Testnet, chain 5042002, no longer the app target)

- Antex: `0x6b25c5ba4b1ae7d00bcb15a27d3019d2df1f12d6` (tx `0x85b06a7e65cd88a92e5f545c04f13d9db8c55292037b9b4d408cbb1355087114`)
- MockAggregator (EUR/USD, 8 dp, initial 1.1150): `0xe61921a28c3e96d4dca683f74c31045f9113d840` (tx `0x82557be2fad7782a524482aefc156f8c09058294b36647dac22495b3f7294db7`)
- Owner of both and first allowlisted dealer: `0x43DDBD19381C8Ea8C1e4670d18DdB97c43fbEFDC`
- EURC (testnet): `0x89B50855Aa3bE2F677cD6303Cec089B5F319D72a`; rUsd 4%, rEur 2% (owner-set, v1 trust assumption)
- MTM is `notional*(forwardNow - rate)/rate` (intentionally not the originally requested `1 - rate/forwardNow`).
- Tests: `forge test --match-path 'contracts/test/Tenor.*t.sol'` (132 tests).

## Tenor v2 (yield-bearing margin, Arc Testnet) - current testnet target

- Tenor v2: `0xfa9d0a455959c5fa6e57b4e3fdee9b062bacc3ee`, deploy block 69655019, tx `0xa5307afdf43ac3ab3e167292aba851170ae67829a08e038204ccfed776af78c7`. v1 above stays deployed and untouched; v1 metadata is saved as `contracts/contract-metadata/Tenor.v1.json`.
- MockYieldVault ("Mock USYC (testnet)", 4.5%/yr): `0xf724adeaa22f546b84e796c09734e36f13d9dd4b`, tx `0x3e3d715b218add114ef10b7c7bcebc66294d5d44f411c4003ee897687d078b4a`. Owner `0x43DD...EFDC`. It needs USDC funded to its reserve (fundYield) to pay accrued yield.
- Live yield vault of v2 is now the Circle USYC adapter `0x3b636e4ce4d4991115cba54f57ec451702371179` (source `contracts/adapters/USYCYieldVault.sol`, written outside Studio, Circle-allowlisted, 1 USDC/day Teller limit). The mock vault above is no longer used. The app detects the USYC adapter by `teller()` in `useYield`. Evidence: `docs/EVIDENCE.md`.
- Constructor gained a 7th arg `yieldVault_` (zero = off); defaults are now cureWindow 300, deliveryGrace 900. Existing tests pin 120/120 in `Tenor.Base.t.sol` so v1 behaviour tests are unchanged.
- Locked trade margin is always plain USDC; mark/closeOut/settle never touch the vault. `marginOf` is plain only; `freeMarginOf` = plain + vault value; `yieldEarned` = realised + unrealised.
- Tests: `forge test --match-path 'contracts/test/Tenor.*t.sol'` (245 tests, 113 new for yield).

## Web app

- `/proof` (Proof page, `src/components/Proof.tsx`, data in `src/hooks/proof.ts`) and My trades read Antex events from one shared scanner (`src/lib/logScanner.ts`, used through `useActivity`): getLogs windows of 9,900 blocks, newest first, streamed into the UI, paced at about 2 requests a second (the public Arc RPC returns 429 above that), cached in localStorage per network + contract so a repeat visit reads only new blocks, then polled for new blocks only. Zero totals are shown as Loading until the scan completes. `FundFromAnyChain` is links only.
- Wallet flow: `src/lib/steps.ts` plans steps (pure, tested by `bun run test`); `src/hooks/useTx.ts` runs them (simulate first, sequential on Arc (EIP-5792 batching is disabled on chains 5042002 and 5042 because smart-account batches revert there; it stays available on other chains), account guard, toast + query refresh). `WalletButton` picks wallets by EIP-6963. Approvals are reusable (5x per-trade cap or wallet balance).
- Dashboards: `/business` (also `/` for the Business role) and `/dealer-desk` render `RoleDashboard` (`src/components/Dashboard.tsx`); step status comes from the pure `computeRail` in `src/lib/roles.ts`. The role is remembered in localStorage (`tenor.role`). The old Hedge page is `/hedge`; signing quotes stays at `/dealer`.
- Pages (path routing, `src/App.tsx`): `/` Hedge, `/trades`, `/dealer`, `/quote?q=...` (signed dealer quote link), `/refusal` (linked from Proof). The testnet Admin page and mock-vault UI were removed on 2026-12-09: the mock feed owner key is not available and the live vault is the real USYC adapter. The app detects only the USYC adapter now.
- Network is switchable (testnet or mainnet) in the header; addresses come from `VITE_*` env vars (see README). Tenor v2 is live on Arc Mainnet at 0x17e1835B6af8FaDB2D581a4b3CEE86c8796D4212 (block 29052574, owner Safe 0x8E0C…eB16 (2 of 2) since 2026-12-09, dealer 0x7aC0…B44A since 2026-12-09, yield vault off); production builds read `.env.production` (default network mainnet).
- `src/lib/refusal.ts` runs the refusal scenarios as `eth_call` with state overrides. Storage slots are from `forge inspect Antex storageLayout`; regenerate them if the contract layout changes.
- The Arc RPC rejects `eth_getLogs` calls with a long topic0 list as "range too large". Filter by address only and decode client-side (`src/hooks/activity.ts`).
- End-to-end run: `bun run scripts/e2e.ts` (throwaway keys in `/tmp/e2e/keys.json`); last report in `docs/e2e-report.md`.

## To Run

```bash
bun install
bun run dev
```
