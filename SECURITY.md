# Security policy

## Status

Antex is **unaudited**. No third-party security firm has reviewed the contracts. They were checked by automated review passes in Arc Studio, Slither, and the Foundry test suite (unit, fuzz and invariant tests). Each trade is capped at **50 USDC**. Do not use it with funds you cannot afford to lose.

## Scope

| In scope | Address |
| --- | --- |
| Tenor v2, Arc Mainnet (chain 5042) | `0x17e1835B6af8FaDB2D581a4b3CEE86c8796D4212` |
| Tenor v2, Arc Testnet (chain 5042002) | `0xfa9d0a455959c5fa6e57b4e3fdee9b062bacc3ee` |
| USYC adapter, Arc Testnet | `0x3b636e4ce4d4991115cba54f57ec451702371179` |
| Source | `contracts/` and the web app in `src/` |

Out of scope: third-party contracts (USDC, EURC, USYC, Chainlink feeds), the Arc network and RPC, and wallet software.

## Reporting a vulnerability

Please report privately through GitHub: **Security → Report a vulnerability** on this repository ([private advisory form](https://github.com/Lakshmikanth-3/Tenor/security/advisories/new)). Do not open a public issue.

Include the affected contract or file, steps to reproduce, and the impact. You will get an acknowledgement within 72 hours. Please give us a reasonable time to fix the issue before disclosing it.

## Known trust assumptions

- The owner sets the reference interest rates (within bounds), the price feed, risk parameters and the dealer allowlist.
- The owner cannot move user funds; this is covered by tests.
- On mainnet one allowlisted dealer quotes all trades.
