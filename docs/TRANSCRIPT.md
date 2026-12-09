# Antex: Circle products in the code (R23 transcript)

Antex is a deliverable EUR/USD forward on Arc. This lists every Circle product it uses and where each one appears in the code, with file, function and line, so a reviewer can check each claim. Line numbers are for commit `main` on 2026-12-09.

- Repository: https://github.com/Lakshmikanth-3/Antex
- Live app: https://antex-fx.vercel.app
- Mainnet contract (on-chain name `Tenor`): https://explorer.arc.io/address/0x17e1835B6af8FaDB2D581a4b3CEE86c8796D4212

## USDC (live on Arc Mainnet)

USDC is the margin both sides post, the USD leg of delivery, and the gas token on Arc.

| File | Function (line) | What it does |
| --- | --- | --- |
| `contracts/Tenor.sol` | `depositMargin` (450) | Pulls USDC margin into the contract |
| `contracts/Tenor.sol` | `withdraw` (468) | Returns free USDC margin to the owner of the account |
| `contracts/Tenor.sol` | `open` (577) | Locks 5% USDC initial margin from each side when a signed quote is taken |
| `contracts/Tenor.sol` | `topUp` (696) | Adds USDC margin to cure a margin call |
| `contracts/Tenor.sol` | `fundLeg` (803) | The USD-selling side funds its USDC delivery leg |
| `contracts/Tenor.sol` | `settle` (829) | Swaps the USDC and EURC legs, or pays the cash difference in USDC |

On chain: trade #2 settled 0.15 USDC for 0.138248 EURC on Arc Mainnet, [settle transaction](https://explorer.arc.io/tx/0x42177ef43d2df99917c77d0eeec972ba7a82c7abd192f88713c2058ca807924f).

## EURC (live on Arc Mainnet)

EURC is the euro leg of delivery.

| File | Function (line) | What it does |
| --- | --- | --- |
| `contracts/Tenor.sol` | `fundLeg` (803) | The EUR-selling side funds its EURC delivery leg |
| `contracts/Tenor.sol` | `settle` (829) | Credits EURC to the buyer and USDC to the seller in one transaction: both legs or neither |
| `contracts/Tenor.sol` | `withdrawEurc` (473) | Withdraws EURC received at settlement |

## CCTP v2 through Circle App Kit (tested on Arc Testnet)

It brings the user's own USDC from another chain to their wallet on Arc, to post as margin.

| File | Function (line) | What it does |
| --- | --- | --- |
| `src/lib/circle/fundMargin.ts` | `fundMarginFromChain` (201) | Runs `kit.bridge`: approve and burn on the source chain, Circle attestation, mint on Arc |
| `src/lib/circle/fundMargin.ts` | `estimateFunding` (187) | Estimates fees before the user signs |
| `src/lib/circle/fundMargin.ts` | `resumeFunding` (216) | Resumes a transfer that stopped part way |
| `src/lib/circle/fundMargin.ts` | `mintPendingOnArc` (150) | Finishes a burned transfer with Circle's attestation (`receiveMessage` on Arc) |
| `src/components/FundFromAnyChain.tsx` | `FundFromAnyChain` | The panel, with a stage tracker and explorer links |

On chain: two Ethereum Sepolia to Arc Testnet transfers, listed with every hash in `docs/EVIDENCE.md`.

## Circle Wallets, user-controlled (tested on Arc Testnet)

These are wallets for businesses without MetaMask. Each wallet is protected by the user's PIN in Circle's own window, and Antex never holds the keys.

| File | Function (line) | What it does |
| --- | --- | --- |
| `api/circle/session.ts` | `createUser` (14), `createUserToken` (22) | PIN sign-in for a device |
| `api/circle/wallet.ts` | `createUserPinWithWallets` (25), `createWallet` (24) | Creates the user's Arc wallet |
| `api/circle/execute.ts` | `createUserTransactionContractExecutionChallenge` (10) | Creates a contract-call challenge, allowed only for the Antex, USDC and EURC contracts |
| `api/circle/tx.ts` | `getTransaction` (13) | Reads the on-chain hash after the user approves |
| `src/lib/circle/userWallet.ts` | `signInWithPin` (98), `ensureWallet` (131), `sendCircleCall` (151) | The browser side of sign-in and transactions |

On chain: a Circle Wallet allowed USDC, deposited margin and withdrew it on Arc Testnet; the hashes are in `docs/EVIDENCE.md`. Mainnet needs a live Circle API key.

## USYC (live on Arc Testnet; mainnet needs Circle's allowlist)

Free (not locked) margin can earn yield in USYC through Circle's Teller.

| File | Function (line) | What it does |
| --- | --- | --- |
| `contracts/adapters/USYCYieldVault.sol` | `deposit` (67) | Subscribes USDC into USYC through the Teller |
| `contracts/adapters/USYCYieldVault.sol` | `redeem` (82) | Redeems USYC to USDC and forwards it |
| `contracts/Tenor.sol` | `setYieldMode` (331) | A user opts their free margin in or out of yield |

Margin locked in a trade always stays plain USDC: marking, close-out and settlement never touch the vault.

## Planned, not built

- **Circle Gateway:** a unified USDC balance across chains for business pilots (milestone M4).
- **StableFX:** dealers hedging through it, only if Circle confirms access.
