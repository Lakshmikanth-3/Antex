# Antex — Project Report

2026-12-09 · Prepared for the Circle Developer Grants application, Cohort 2 (Fall 2026)

## 1. Summary

Antex is a deliverable EUR/USD FX forward on Arc. A business (the hedger) and an allowlisted dealer agree a rate for a future date from a signed EIP-712 quote. Both sides post USDC margin. The contract marks the trade against Chainlink EUR/USD and enforces margin calls. At maturity it swaps USDC and EURC atomically, or settles the difference in cash in USDC. Idle margin can earn Circle USYC yield (testnet).

**Status:** live on Arc Mainnet with real USDC and EURC. 7 mainnet trades so far, all between project-controlled wallets. The contract is now owned by a 2-of-2 Safe multisig. The remaining work is outside-world evidence: real users, letters of interest, a video and a legal review.

## 2. Links

| What | Where |
| --- | --- |
| Live app | https://antex-fx.vercel.app |
| Source code | https://github.com/Lakshmikanth-3/Antex |
| Mainnet contract (Arc, chain 5042) | https://explorer.arc.io/address/0x17e1835B6af8FaDB2D581a4b3CEE86c8796D4212 |
| Source verified on the explorer (exact match, 2026-12-09) | https://explorer.arc.io/address/0x17e1835B6af8FaDB2D581a4b3CEE86c8796D4212?tab=contract |
| Owner (Safe multisig, 2 of 2) | https://explorer.arc.io/address/0x8E0C6d216e8e36200d4981ede144FDC061d6eB16 |
| Testnet contract (Tenor v2) | https://explorer.testnet.arc.io/address/0xfa9d0a455959c5fa6e57b4e3fdee9b062bacc3ee |
| Evidence log (every tx) | [EVIDENCE.md](EVIDENCE.md) |
| Deck | [Antex-deck.pptx](Antex-deck.pptx) (10 slides) |
| Circle product transcript | [TRANSCRIPT.md](TRANSCRIPT.md) |
| Screenshots | [screenshots/](screenshots/) (12 images) |

## 3. What was built

- **Smart contract** (Solidity 0.8.28, Foundry): margin deposit and withdrawal, signed quotes, open, mark-to-market, margin calls with a cure window, close-out, physical delivery or cash settlement, and optional USYC yield on free margin. Ownable2Step, a dealer allowlist and risk caps (50 USDC per trade, 5% initial margin, 300 s minimum tenor).
- **Web app** (React, Vite, wagmi, viem): Business and Dealer dashboards, quote signing and sharing links, My trades, a Proof page that reads every on-chain event, and a Refusal room that replays 8 attacks the contract rejects.
- **Wallets:** MetaMask and other injected wallets (EIP-6963), plus Circle user-controlled wallets with email and PIN (testnet).
- **Fund from any chain:** Circle App Kit with CCTP v2 bridges USDC to Arc for margin.
- **Tests and CI:** 245 Foundry tests passing, unit tests for the step planner, lint and CI on every push.

## 4. Circle products used

| Product | Where it is used | Status |
| --- | --- | --- |
| USDC | Margin, USD delivery leg, gas on Arc | Live on mainnet |
| EURC | Euro delivery leg, atomic swap | Live on mainnet |
| CCTP v2 via App Kit | Fund from any chain panel | Proven on testnet (Sepolia → Arc) |
| Circle Wallets (user-controlled) | Email and PIN sign-in, each action approved with the PIN | Proven on testnet; mainnet needs a live Circle key |
| USYC | Yield on free margin through Circle's Teller | Proven on testnet (allowlisted adapter) |

## 5. On-chain proof

### Arc Mainnet

- **Trade #2, physical delivery:** USDC and EURC swapped in one transaction ([settle tx 0x42177ef4…](https://explorer.arc.io/tx/0x42177ef43d2df99917c77d0eeec972ba7a82c7abd192f88713c2058ca807924f)).
- **Trades #3–#6, cash settled:** hedger, merchant and agent wallets, with quotes signed by the separate dealer.
- **Dealer separation (R6):** dealer 0x7aC0…B44A allowlisted ([0xd0ced4c6…](https://explorer.arc.io/tx/0xd0ced4c6acbb84ca15d5d05dfbc1cb001af75f05e5efde52855c4a56ccd698b5)), and the owner removed from the allowlist ([0x6d1017fa…](https://explorer.arc.io/tx/0x6d1017faa563b8d7b9fe52fef7c9ad8176ff623b9e9f3e7e6236935145228028)).
- **Multisig owner (R7):** transferOwnership ([0x6ec05fe2…](https://explorer.arc.io/tx/0x6ec05fe2a203320626d129568ddf26766cba7dca9fd7b26c7d901fe4544f4297)), then the Safe executed acceptOwnership ([0x8da98b50…](https://explorer.arc.io/tx/0x8da98b50b942b12bd43cc07b7a75a8bb857919091733aca36b8129f8f1b88d62), block 35463336). `owner()` now returns the Safe.

All 7 mainnet trades are between wallets the project controls. They show that the contract works with real money. They are **not** user adoption.

### Arc Testnet

- Full v1 lifecycle in the live app: open, margin call, top-up, cash settle, physical delivery, failed delivery with a refund.
- v2 with real Circle USYC: subscribe, redeem, open with yield-bearing margin, settle, withdraw.
- CCTP v2: 1 USDC bridged from Ethereum Sepolia to Arc (approve, burn, attestation, mint).
- Circle Wallets: sign-up, deposit and withdraw with the PIN.

## 6. Grant requirements checklist

| Item | Status |
| --- | --- |
| R1 Fund from any chain | ✅ Done (testnet) |
| R2 Circle Wallets | ✅ Done (testnet). Mainnet needs a live key |
| R6 Separate dealer on mainnet | ✅ Done |
| R7 Owner behind a multisig | ✅ Done (2-of-2 Safe) |
| R9 ≥10 mainnet trades from ≥3 wallets | ⚠️ 7 trades, 6 wallets, all project-controlled. Real users needed |
| R10 Letters of interest | ⚠️ 0 signed. 5 contacts: 1 interested, 1 letter agreed, awaiting signature, 1 declined (see OUTREACH.md) |
| R13 Tests | ✅ 245 passing |
| R14–R18 Wording, license, cleanup, CI, SECURITY.md | ✅ Done |
| R20 Rename to Antex | ✅ Done (repo and Vercel) |
| R21 Regulatory position | ⚠️ Drafted. A law firm proposed a 7-area review; scope and fee requested |
| R22 Demo video | ❌ To record |
| R23 Transcript | ✅ Done |
| R24 Screenshots | ✅ Done |
| R25 Deck | ✅ Done (team and business model filled in) |
| R26 Drive folder | ❌ To create |

## 7. Remaining steps (all need you)

1. **Record the demo video** (under 5 minutes, your own voice) and upload it to YouTube as unlisted. The script is in [APPLICATION-KIT.md](APPLICATION-KIT.md).
2. **Create a Google Drive folder** with the deck, transcript, screenshots and letters, and set its sharing.
3. **Fill in the team slide** (slide 9) with names and roles.
4. **Bring in real users:** 2–3 outside people making small mainnet trades, to reach 10 trades from 3 or more independent wallets.
5. **Collect letters of interest** from businesses with EUR/USD exposure.
6. **Get a lawyer review** of the regulatory position.
7. Optional: a live Circle API key to turn on Circle Wallets on mainnet.

## 8. Known limits and risks

- No third-party audit yet. It is planned as milestone 1 of the grant.
- USYC yield runs only on testnet. Mainnet needs Circle's allowlist.
- One dealer today. A per-trade cap of 50 USDC limits the risk.
- The testnet price feed is a test feed that only its owner can refresh.
