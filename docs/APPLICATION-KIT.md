# Circle Developer Grants: application kit (Antex)

Drafts for PRD items R22 (video), R23 (transcript) and R24 (screenshots). Record the video **after** the product is final, and replace every `TODO` with real values. Never report numbers that are not visible on chain or in the repo.

## Status checklist (P0 before submitting)

| Item | Status |
| --- | --- |
| R1 Fund from any chain (App Kit, CCTP v2) | Done on testnet: Sepolia → Arc, approve/burn/mint (see EVIDENCE.md) |
| R6 Separate dealer on mainnet | Done 2026-12-09: dealer 0x7aC0…B44A, owner removed from the allowlist (see EVIDENCE.md) |
| R7 Owner behind a multisig | Done. Owner is Safe 0x8E0C…eB16 (2 of 2), accept tx 0x8da98b50… (EVIDENCE.md) |
| R9 ≥10 mainnet trades, ≥3 wallets | 7 mainnet trades (1 physical delivery, 6 cash), 6 wallets, all project-controlled; real users still needed |
| R2 Circle Wallets (user-controlled, PIN) | Done on testnet: sign-up, deposit, withdraw (see EVIDENCE.md). Mainnet needs a LIVE Circle key |
| R10 Letters of interest | In progress: 0 signed; 5 contacts, 1 interested, 1 considering, 1 declined (docs/OUTREACH.md) |
| R13 Test count | Done: 245 passing (`forge test --summary`) |
| R14 Wording, R15 License, R16 Cleanup, R17 CI, R18 SECURITY.md | Done |
| R20 Rename to Antex | Done in code. TODO: rename the GitHub repo and Vercel project |
| R21 Regulatory position | Drafted in README. Law firm contacted; scope and fee requested (docs/OUTREACH.md) |
| R25 Deck | Done: docs/Antex-deck.pptx (10 slides; team: Lakshmi Kanth S, Khalid M, Samuel Dharshi, Narayanan; business model 0.10% fee per trade, planned) |
| R23 Transcript | Done: docs/TRANSCRIPT.md (file, function, line for each Circle product) |
| R24 Screenshots | Done: docs/screenshots/ (7 code, 2 diagrams, 3 live app pages) |
| R22, R26 Video, Drive folder | TODO: record the video; upload deck, transcript, screenshots and letters to one Drive folder |

## R22: video script (under 5:00)

| Time | Show | Say |
| --- | --- | --- |
| 0:00–0:30 | Landing page | "Small businesses that earn in dollars and pay in euros can't lock an exchange rate without a bank credit line. Antex is a deliverable EUR/USD forward on Arc, settled in USDC and EURC." |
| 0:30–1:15 | `contracts/Tenor.sol`: `depositMargin` (line 450), `open` (577), `mark` (643), `settle` (829) | "Both sides post **USDC** margin. A dealer signs a quote, the business opens it, the contract marks against Chainlink EUR/USD and enforces margin calls. At maturity, `settle` swaps **USDC** and **EURC** in one transaction: both legs or neither." |
| 1:15–2:00 | `src/lib/circle/fundMargin.ts`: `fundMarginFromChain` (line 122), then the panel in the app | "Margin can come from any chain. This uses **Circle App Kit** with **CCTP v2**: approve and burn on Base, Circle attests, USDC is minted on Arc in the user's own wallet." Run a live transfer. |
| 2:00–3:15 | App: Business dashboard → lock rate → deposit → mark → settle → withdraw | Live flow on mainnet. Open each tx on the Arc explorer. |
| 3:15–3:45 | `contracts/adapters/USYCYieldVault.sol`: `deposit` (line 67), `redeem` (82); `setYieldMode` in `Tenor.sol` (331) | "Idle margin can earn yield in **Circle USYC** through Circle's Teller. Live on testnet; mainnet needs Circle's allowlist, which we have requested." (Only say "requested" if it was.) |
| 3:45–4:15 | Proof page: Trust settings, totals, live activity; Refusal room | "Everything is checkable: rates and bounds, every event, and eight attacks the contract refuses. 245 Foundry tests, CI on every push. No third-party audit yet: that is milestone 1." |
| 4:15–4:50 | Roadmap slide | "Next: audit, USYC margin on mainnet, multiple dealers, and business pilots onboarded with **Circle Wallets** and **Gateway**." |

Name every Circle product aloud: USDC, EURC, CCTP v2 (via App Kit), USYC; planned: Wallets, Gateway, StableFX (only as "planned, access not confirmed").

## R23: transcript, Circle products in the code

| Circle product | Where | What it does |
| --- | --- | --- |
| USDC | `contracts/Tenor.sol`: `depositMargin`, `topUp`, `withdraw`, `fundLeg`, `settle` | Margin, variation margin, USD delivery leg, gas on Arc |
| EURC | `contracts/Tenor.sol`: `fundLeg`, `settle` | Euro delivery leg, swapped atomically with USDC |
| Circle Wallets (user-controlled) | `api/circle/*.ts` (`createDeviceTokenForEmailLogin`, `createUserPinWithWallets`, `createUserTransactionContractExecutionChallenge`); `src/lib/circle/userWallet.ts` (`signInWithEmail`, `sendCircleCall`) | Email sign-in, PIN-protected Arc wallet, every Antex action approved with the PIN |
| CCTP v2 via App Kit | `src/lib/circle/fundMargin.ts`: `fundMarginFromChain`, `resumeFunding`, `estimateFunding`; UI in `src/components/FundFromAnyChain.tsx` | Brings the user's USDC from another chain to Arc for margin |
| USYC | `contracts/adapters/USYCYieldVault.sol`: `deposit`, `redeem`; `Tenor.sol`: `setYieldMode` | Free margin earns yield through Circle's Teller (testnet) |
| Developer-controlled wallets, Smart Contract Platform | `scripts/self-deploy.ts`, `scripts/compass-deploy.ts` | Contract deployment from Arc Studio |

## R24: screenshots to take

1. `Tenor.sol` around `settle`, showing the USDC/EURC swap.
2. `fundMargin.ts` around `fundMarginFromChain`.
3. The Fund from any chain panel mid-transfer, with stage tracker and explorer links.
4. `USYCYieldVault.sol` `deposit` and `redeem`.
5. The Proof page: Trust settings and totals.
6. The architecture diagram from the README (rendered on GitHub).

## R25: deck outline

Problem · Solution · Live proof (explorer links) · Why Arc and Circle · Market (SMBs with EUR/USD exposure) · Business model (TODO: e.g. a spread or fee per trade) · Competitors and moat · Roadmap and milestones M1–M4 (see PRD §6) · Team · Ask (about $10–15k).

## R26: Drive folder

One folder, shared as "anyone with the link can view". Contents: transcript, screenshots, deck, letters of interest (only real ones), Circle correspondence. Test the link in a signed-out browser.
