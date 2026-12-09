# Antex: on-chain evidence

Every row links to the Arc explorer. Testnet = Arc Testnet (5042002). Mainnet rows are added after the mainnet deploy.

## Contracts

| Contract | Network | Address | Built with |
| --- | --- | --- | --- |
| Tenor v1 | Testnet | [0x6b25c5ba4b1ae7d00bcb15a27d3019d2df1f12d6](https://explorer.testnet.arc.io/address/0x6b25c5ba4b1ae7d00bcb15a27d3019d2df1f12d6) | Arc Studio |
| MockAggregator (test EUR/USD feed) | Testnet | [0xe61921a28c3e96d4dca683f74c31045f9113d840](https://explorer.testnet.arc.io/address/0xe61921a28c3e96d4dca683f74c31045f9113d840) | Arc Studio |
| Tenor v2 (yield-bearing margin) | Testnet | [0xfa9d0a455959c5fa6e57b4e3fdee9b062bacc3ee](https://explorer.testnet.arc.io/address/0xfa9d0a455959c5fa6e57b4e3fdee9b062bacc3ee) | Arc Studio |
| MockYieldVault (v2's first vault) | Testnet | [0xf724adeaa22f546b84e796c09734e36f13d9dd4b](https://explorer.testnet.arc.io/address/0xf724adeaa22f546b84e796c09734e36f13d9dd4b) | Arc Studio |
| USYCYieldVault adapter (allowlisted by Circle) | Testnet | [0x3b636e4ce4d4991115cba54f57ec451702371179](https://explorer.testnet.arc.io/address/0x3b636e4ce4d4991115cba54f57ec451702371179) | Outside Studio (Claude), see note |
| Antex | **Mainnet** | _pending_ | Arc Studio bytecode |

External contracts used: USDC `0x3600…0000`, EURC testnet `0x89B5…D72a` / mainnet `0xbEf5…21c1`, USYC Teller testnet `0x9fdF…105A`, Chainlink EUR/USD mainnet `0xDd5B…DE0D`.

## Testnet: Tenor v1, full lifecycle in the live app (two MetaMask wallets)

| Step | Tx |
| --- | --- |
| Trade #1 open (cash-settled, 10 USDC at 1.11500) | 0xf7867753… (see explorer) |
| Mark after EUR/USD 1.115 → 1.09, margin call raised | 0xb004835f… |
| Top-up cures the call | 0xddcf4b96… |
| Cash settlement (hedger pays 0.224225 USDC) | 0x11b9b32e… |
| Trade #3 physical delivery: 2 USDC ↔ 1.834861 EURC in one tx | 0xc5f032d2… |
| Trade #2 delivery failed → funded leg refunded in full | settle of trade #2 |
| Risk params updated (deliveryGrace 15 min, cureWindow 5 min) | 0x9517c966… |

## Testnet: Tenor v2 + real Circle USYC

| Step | Tx |
| --- | --- |
| Wallet A subscribes 2 USDC → 1.751497 USYC (Hashnote portal) | [0x2ea24798…09efd6](https://explorer.testnet.arc.io/tx/0x2ea24798c8382b1cdfcfc25b23a7fcc179766081254f122b6e820e444509efd6) |
| Wallet A redeems 1 USYC → 1.14176 USDC | [0x153eba81…bad729](https://explorer.testnet.arc.io/tx/0x153eba8130d3f4296f5b5c3fdfa2c955b38ff20de01696ec7af5424e4dbad729) |
| Tenor v2 yield vault switched to the USYC adapter | setYieldVault (owner) |
| Hedger: yield mode ON | 0x1a2946b0…dcf8e8 |
| Hedger deposits 0.6 USDC → 0.525449 USYC via adapter | 0x532467a5…3355dc |
| Dealer deposits 0.3 USDC (plain) | 0xf516dbd0…5177dc |
| Open trade: 0.1 USDC locked margin redeemed from USYC, rest stays in USYC | 0xfa622155…bc7a66 |
| Cash settle at maturity | 0xb5f19341…5deccd |
| Dealer withdraws | 0x61d2d1fd…123aed |
| Hedger withdraws: remaining USYC redeemed to USDC | 0x21e76a21…008d81 |

End state: Antex holds 0 USDC and 0 vault shares; adapter holds 0 USYC.

## Tests

- Total today: **245 Foundry tests passing** across 17 suites (`forge test --summary`, run 2026-12-07). History: Studio wrote 132 tests for v1 (unit, fuzz, invariant), then the v2 yield suites (Yield, YieldFailure, YieldInvariant, YieldOwner, YieldTrade). Two automated review passes in Arc Studio and Slither, no High findings. No third-party audit.
- Adapter: 17/17 local end-to-end checks against the real Tenor v2 code and a Teller mock that enforces caller/receiver allowlisting ([test/e2e.mjs](../usyc-adapter/test/e2e.mjs)).
- Refusal room: 8 attacks rejected with named errors (StalePrice, OffMarketRate, NonceUsed, BadSignature, QuoteExpired, MarginLocked, AlreadySettled, NotMatured), plus one valid control.

## Findings worth knowing

- The USYC Teller limits the adapter to **1 USDC subscribe and 1 USDC redeem per day** on testnet. Over the limit, Antex's deposit simply stays plain USDC (fail-safe, tested).
- The Teller checks permission on both the holder and the redeem receiver, so the adapter redeems to itself and forwards plain USDC. Only the adapter needs allowlisting; Antex and its users do not.
- USYC price at test time: 1.141868 USDC; yield 3.778% gross / 3.4% net (Hashnote portal).

## Arc Mainnet: physical delivery end to end, 2026-12-09

Trade #2 on the live Antex contract (`0x17e1835B6af8FaDB2D581a4b3CEE86c8796D4212`): 0.15 USDC sold for 0.138248 EURC at 1.08500 (Chainlink EUR/USD), physically delivered in one `settle` transaction. Run with `bun run scripts/mainnet-proof.ts --send`; raw output in `docs/mainnet-proof.json`.

**Both sides are wallets controlled by the project** (dealer [`0x825E…de5B`](https://explorer.arc.io/address/0x825E71195C33d7979052639f53Ad5d3f8fDcde5B), hedger [`0x4B1b…7772`](https://explorer.arc.io/address/0x4B1ba4b37ce828cE81280B65A1228cFeE6907772)). This shows the contract works on mainnet with real USDC and EURC. It is not user adoption and does not count toward the "10 trades from 3 wallets" goal.

| Step | Tx |
| --- | --- |
| Hedger: allow USDC (margin + USD leg) | [0xa8aca2fd…](https://explorer.arc.io/tx/0xa8aca2fd5535989a52c56cd54e8889879326ca98ecd64c8237d02b3cc8a9d8fb) |
| Hedger: deposit margin 0.007500 USDC | [0xe014e1e4…](https://explorer.arc.io/tx/0xe014e1e4cab35eed67c7bd21fdfbfd7020b7601130bc5014cebd327c080f2da9) |
| Hedger: lock rate (open) | [0xfd09d658…](https://explorer.arc.io/tx/0xfd09d658afdb44f98fa0441a7aa5b37372010d2ef018f52352a4df80be683905) |
| Hedger: fund USDC leg | [0xdef028d1…](https://explorer.arc.io/tx/0xdef028d10db957c54c44b606e1f139d4f2d40185d30bf9610343039484fcc17b) |
| Dealer: allow EURC 0.138248 | [0x8dda656f…](https://explorer.arc.io/tx/0x8dda656fb1ea98c78d5236a9e52a915ee69e885d3d16d28373262fd21b8d9db5) |
| Dealer: fund EURC leg | [0x5f28a3e9…](https://explorer.arc.io/tx/0x5f28a3e9d4035393b0740a8f91d5d181502db5f8e6a94d7b78a2b09605532616) |
| Anyone: settle (atomic USDC/EURC swap) | [0x42177ef4…](https://explorer.arc.io/tx/0x42177ef43d2df99917c77d0eeec972ba7a82c7abd192f88713c2058ca807924f) |
| Hedger: withdraw USDC margin | [0x0935e153…](https://explorer.arc.io/tx/0x0935e1534a4e7c6114264c7e64e9a6b96c5471c8599be01df2bd2eee2e2be3d1) |
| Hedger: withdraw EURC | [0x3170c197…](https://explorer.arc.io/tx/0x3170c19712a841a1d67bad54890f0286a145d29a92f02122671f3654cba97271) |

## Arc Mainnet: 4 cash-settled trades with the separate dealer, 2026-12-09

Trades #3 to #6, each 0.2 USDC notional at about 1.08500, cash-settled at maturity (3:21 PM IST). The dealer `0x7aC0…B44A` signed the quotes in MetaMask on the Dealer page; three hedger wallets took them with `scripts/mainnet-batch.ts`. Raw output: `docs/mainnet-batch.json`.

**All four wallets are controlled by the project** (dealer `0x7aC0…B44A`; hedgers `0x4B1b…7772`, `0x7Afa…1B6c`, `0x08f5…62A5`). These are test trades that exercise the mainnet contract with real USDC. They are not users and are not reported as traction.

Trades: #3, #4, #5, #6.

| Step | Tx |
| --- | --- |
| Owner: send 0.02 USDC gas money to agent | [0x18f7953f…](https://explorer.arc.io/tx/0x18f7953f619414e6ec2eabf3fe291fc5a5e5215cebe9cb3e7d59f1d11f94b1d4) |
| hedger: allow 0.020000 USDC | [0xc3c5e41c…](https://explorer.arc.io/tx/0xc3c5e41cc4e8d22a05fab7664309e7676d23d40516614d44feb5095cebb987d1) |
| hedger: deposit margin 0.020000 USDC | [0x3914bf76…](https://explorer.arc.io/tx/0x3914bf76f30740009c8230e78e1c724ecd30506fbcf19de3dd038a25f9545c5f) |
| merchant: allow 0.010000 USDC | [0x79c1da09…](https://explorer.arc.io/tx/0x79c1da09518653e937038b2f18c6413334c0df2f94f72844da44fdeb93e31c65) |
| merchant: deposit margin 0.010000 USDC | [0x6fe0482a…](https://explorer.arc.io/tx/0x6fe0482a05e42c9a3100a599d4f2e9f49ce8498d223d9231bd72acfc5f4b76a6) |
| agent: allow 0.010000 USDC | [0xeb7e53a1…](https://explorer.arc.io/tx/0xeb7e53a1859f5d3004b5f073f1ece5e084a99f38c24a7b4247ca7a7391098a23) |
| agent: deposit margin 0.010000 USDC | [0x6288a3ed…](https://explorer.arc.io/tx/0x6288a3edd243b228eceb028009f4d685d41e4c993294e2e5dfabf9d1f8e6ee14) |
| hedger: lock rate, quote 1 | [0xbf1490f2…](https://explorer.arc.io/tx/0xbf1490f244deb328c84fd568fd74f0335acde04a3ad82a7ac527721b3f630fc7) |
| hedger: lock rate, quote 2 | [0x6d984e0a…](https://explorer.arc.io/tx/0x6d984e0ab4834cfe13577c223b509b3bd5db8ac8135361497e95e1e398e4579d) |
| merchant: lock rate, quote 3 | [0x800d5cd4…](https://explorer.arc.io/tx/0x800d5cd471301ad1d26734bbddd54af4e6974787b5bb7a81e44126482daf5f25) |
| agent: lock rate, quote 4 | [0xd3d8894c…](https://explorer.arc.io/tx/0xd3d8894c45660fa2bd78ebff22ad135d2130c6f0f881f52c0bc96b375f617569) |
| hedger: settle trade #3 (cash) | [0x204fd021…](https://explorer.arc.io/tx/0x204fd02113a8a6e72c15148db628e14b2eb39630aa8afd25e5d2e2d703fa8e9f) |
| hedger: settle trade #4 (cash) | [0x331c2732…](https://explorer.arc.io/tx/0x331c27320e9c8027798ee5d87873d609db0adbdfbab6d99d4b1e2a765a297966) |
| hedger: settle trade #5 (cash) | [0x6bda4c40…](https://explorer.arc.io/tx/0x6bda4c40469954220c4ee6ac12c9f42b2d57c05dfe2bea042aa0a918eaac0f53) |
| hedger: settle trade #6 (cash) | [0x5e618388…](https://explorer.arc.io/tx/0x5e6183882a7062fd1a7a4041b94b55a1d1deb65f86360fba868f7e385fcb9ab9) |
| hedger: withdraw 0.020000 USDC | [0x3930b389…](https://explorer.arc.io/tx/0x3930b38923b3dbb0e75599035e6fd9c37ebde0c9cb4459fc8a54a232ff21ad15) |
| merchant: withdraw 0.010000 USDC | [0x94c4d19c…](https://explorer.arc.io/tx/0x94c4d19c562363951d099ff913658bc3122b4f96439f4d29790217e5862967f1) |
| agent: withdraw 0.010000 USDC | [0xac9ef204…](https://explorer.arc.io/tx/0xac9ef2042d3981a69227ad9c3c9e6a2ed6c0dd38df8fc4638cab053a0f286dbb) |

## Arc Mainnet: trade #7, recorded live in the app with MetaMask, 2026-12-09

Recorded for the demo video. Dealer: MetaMask Account 1 `0x7aC0…B44A` signed the quote on the Dealer desk. Business side: MetaMask account `0xaF85…A356` (also a Safe signer, so a **project wallet**, not an outside user) opened the quote link and approved each step. Cash-settled, 0.2 USDC at 1.08880.

| Step | Tx |
| --- | --- |
| Deposit margin 0.01 USDC | [0xd23c8137…](https://explorer.arc.io/tx/0xd23c8137d3a57888d1781d1676d3a149ad336e0efecb061d2fb0b9adba922317) |
| Lock rate (open trade #7) | [0x4d2f2853…](https://explorer.arc.io/tx/0x4d2f285300abbf55eeec5679889ea716f95d5bbd92bb6d7d67aa48858c2dcb89) |
| Settle at maturity (cash) | [0x79b66db0…](https://explorer.arc.io/tx/0x79b66db0cf7ba9f1a642fa71b5c5f2fead9359e5ff5a6007c7190dab7dbc0ddf) |
| Withdraw margin | [0x014875e0…](https://explorer.arc.io/tx/0x014875e09512ab5262cec955784a2ca55b2225db324664ef1ce7a478674ccc91) |

## Arc Mainnet: trade #8, the demo video recording, 2026-12-09

Recorded full screen for the grant demo video (`Antex-demo-final.mp4`). Same wallets as trade #7 (dealer `0x7aC0…B44A`, business `0xaF85…A356`, both project wallets). Cash-settled, 0.2 USDC at 1.08880.

| Step | Tx |
| --- | --- |
| Deposit margin 0.01 USDC | [0x6fdc41b7…](https://explorer.arc.io/tx/0x6fdc41b7c16b8a028109a18ef2cbff2423c70a626f1800d375e7ba3d6f7aa563) |
| Lock rate (open trade #8) | [0x846e9b23…](https://explorer.arc.io/tx/0x846e9b23812acdae27b716d8ea7c05fc315dc9f271586280b292e35357a87881) |
| Settle at maturity (cash) | [0x6dff732c…](https://explorer.arc.io/tx/0x6dff732ccdb806b4ed7b5a219114083c297eb6c4b4a0ff3dda60ca33e28fadc5) |
| Withdraw margin | [0x47492225…](https://explorer.arc.io/tx/0x47492225cb1cf721d3d9bee4437ae4517e3a93fa3fa1bdc4db719ee24985bc49) |

## Arc Mainnet: owner and dealer separated (R6), 2026-12-09

The owner `0x825E…de5B` allowlisted a separate dealer, the project's MetaMask wallet `0x7aC046dE516A8EAAA359b87269E9528d60e0B44A`, then removed itself from the dealer allowlist. Afterwards `dealers(0x7aC0…)` is true and `dealers(owner)` is false. Script: `scripts/mainnet-dealer.ts`.

| Step | Tx |
| --- | --- |
| setDealer(0x7aC0…B44A, true) | [0xd0ced4c6…](https://explorer.arc.io/tx/0xd0ced4c6acbb84ca15d5d05dfbc1cb001af75f05e5efde52855c4a56ccd698b5) |
| setDealer(owner, false) | [0x6d1017fa…](https://explorer.arc.io/tx/0x6d1017faa563b8d7b9fe52fef7c9ad8176ff623b9e9f3e7e6236935145228028) |

## Owner multisig (R7): done, 2026-12-09

The Antex mainnet contract is now owned by a Safe multisig on Arc Mainnet, [`0x8E0C6d216e8e36200d4981ede144FDC061d6eB16`](https://explorer.arc.io/address/0x8E0C6d216e8e36200d4981ede144FDC061d6eB16) (Safe v1.5.0, **2 of 2** signers: `0x7aC046dE516A8EAAA359b87269E9528d60e0B44A` and `0xaF85AaF15871B8aC9271F664D335300d6857A356`). The old single key `0x825E…de5B` no longer has owner rights. The handover used Ownable2Step:

| Step | Tx |
| --- | --- |
| Old owner calls `transferOwnership(safe)` | [0x6ec05fe2…](https://explorer.arc.io/tx/0x6ec05fe2a203320626d129568ddf26766cba7dca9fd7b26c7d901fe4544f4297) |
| Safe executes `acceptOwnership()` (both signers signed) | [0x8da98b50…](https://explorer.arc.io/tx/0x8da98b50b942b12bd43cc07b7a75a8bb857919091733aca36b8129f8f1b88d62) (block 35463336) |

Check: `owner()` returns the Safe and `pendingOwner()` returns zero.

## Source verification, 2026-12-09

The mainnet contract's source is verified on the Arc explorer with an **exact match** (Tenor, solc v0.8.28+commit.7893614a, optimizer 200 runs, cancun, MIT): https://explorer.arc.io/address/0x17e1835B6af8FaDB2D581a4b3CEE86c8796D4212?tab=contract. Input files: `docs/verify/`.

## Fund from any chain (Circle App Kit, CCTP v2): Ethereum Sepolia → Arc Testnet, 2026-12-08

1 USDC bridged from Ethereum Sepolia to the same wallet on Arc Testnet (`0x7aC046dE516A8EAAA359b87269E9528d60e0B44A`) through the app's Fund from any chain panel with MetaMask. Circle's attestation completed (source domain 0 → destination domain 26). The SDK's own mint step failed because the wallet had not yet allowed this site on Arc Testnet; the app then finished the transfer itself with Circle's attestation (`receiveMessage` on Arc's MessageTransmitterV2), which is now built into the panel as **Finish transfer**.

| What happened | Tx |
| --- | --- |
| Approve USDC on Sepolia | [0x6fbc667e…8b36](https://sepolia.etherscan.io/tx/0x6fbc667e12c0a31df7d120f893d42d5d32065ca4b11c9eb8cdbca0de9aac8b36) |
| Burn 1 USDC on Sepolia (CCTP v2 depositForBurn) | [0x80a407ec…2264](https://sepolia.etherscan.io/tx/0x80a407ec4ae295e03f0a01c99928d3b04fb333d19db97616fba67562bee32264) |
| Mint 1 USDC on Arc Testnet (receiveMessage) | [0xe982833a…070f](https://explorer.testnet.arc.io/tx/0xe982833adc381c8e15a3ae4a110f8ea1b53b39fcd3c33856f02e85be671b070f) |

**Second run, same day:** another 1 USDC, after MetaMask had permission for Arc Testnet. The SDK completed approve, burn and mint itself, with no manual finish. The wallet's Arc balance rose from 20.995579 to 21.991160 USDC (gas on Arc is paid in USDC).

| What happened | Tx |
| --- | --- |
| Approve USDC on Sepolia | [0x2ccff0ea…fd65](https://sepolia.etherscan.io/tx/0x2ccff0ea876ab30e29b1795d0138f9155f1ba26526a63d2a4f0c49704f68fd65) |
| Burn 1 USDC on Sepolia | [0xb7f89159…8b1f](https://sepolia.etherscan.io/tx/0xb7f891598fdea98f34fc4828e47c01517de84308c38dbd33f37aba2d76898b1f) |
| Mint on Arc Testnet (receiveMessage) | [0x4056a798…879f](https://explorer.testnet.arc.io/tx/0x4056a79801c3264c08ba049ba5dab9ca54800a360f5576d4a9ab703ab7b1879f) |

## Circle Wallets (user-controlled), Arc Testnet: 2026-12-08

A business with no browser wallet signs in with a Circle user-controlled wallet (PIN set in Circle's window), funds it from the Circle faucet, and uses Antex. Each transaction below was approved with the user's PIN; the server only created the Circle challenge.

| What happened | Tx |
| --- | --- |
| Circle Wallet `0xe711c17be3221cf2176196c6ac812f7edb8c73cd` (EOA on ARC-TESTNET) funded with 20 USDC from faucet.circle.com | [address](https://explorer.testnet.arc.io/address/0xe711c17be3221cf2176196c6ac812f7edb8c73cd) |
| Allow USDC (approve Antex) | [0x0a89bed3…8e27fb](https://explorer.testnet.arc.io/tx/0x0a89bed361fb990a284ce6e2a23f060e83effd5e638c12199e78bb35518e27fb) |
| Deposit 1 USDC margin | [0x24ad0e04…6602ea](https://explorer.testnet.arc.io/tx/0x24ad0e04f32cf70e938ba810f5d9ce060baf23c066122103db5ea3444b6602ea) |
| Withdraw 1 USDC back to the Circle Wallet | [0xadb46128…ae3884](https://explorer.testnet.arc.io/tx/0xadb46128439ce3668672ba928f7719ba2f74abe385803e6312cf3fd91fae3884) |

## Note on what was built where

Tenor v1, Tenor v2, the mock vaults, the tests and the web app were built in Arc Studio (project `e5ec61eb-5f78-47d8-8423-d315eba31d29`). The 100-line USYC adapter and its local test harness were written outside Studio with Claude on 2026-10-29, while Studio's daily usage limit was reached.
