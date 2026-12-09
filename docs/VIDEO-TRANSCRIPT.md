# Antex demo video: transcript

Video: `Antex-demo-live.mp4`, 4:40. Narrated with a text-to-speech voice (Microsoft David). The live section is a full-screen recording of trade #7 on Arc Mainnet made on 2026-12-09, sped up about 3x, with the MetaMask side panel cropped out (each step was approved in MetaMask).

Circle products and where they are in the code: USDC (contracts/Tenor.sol: depositMargin line 450, open 577, mark 643, settle 829), EURC (Tenor.sol settle 829), CCTP v2 via App Kit (src/lib/circle/fundMargin.ts: fundMarginFromChain line 201), Circle Wallets user-controlled (api/circle/execute.ts, session.ts; src/lib/circle/userWallet.ts: signInWithEmail line 111, sendCircleCall 151), USYC (contracts/adapters/USYCYieldVault.sol: deposit line 67, redeem 82; Tenor.sol setYieldMode 331).

## 1. slide1

This is Antex, a euro dollar FX forward on Arc, built with Circle's USDC and EURC, by Lakshmi Kanth S and team. In the next five minutes: the problem, our solution, the architecture and code, a live trade on Arc mainnet, and our plan.

## 2. slide2

A small business that invoices in dollars but pays its staff and suppliers in euros loses money when the exchange rate moves before the payment arrives. Large companies lock a rate with an FX forward. But banks only offer forwards to clients with a credit line, large minimums and opaque pricing, so most small businesses stay exposed.

## 3. slide3

Antex gives them the same tool on chain. A dealer signs a quote with a rate and a date, and the business locks it in a smart contract that no one can change. Instead of a credit line, both sides post five percent margin in USDC. The contract marks the trade against Chainlink, makes margin calls if the market moves, and at the end date swaps USDC for EURC at the locked rate, or settles the difference in USDC.

## 4. slide5

This needs Circle and Arc. A forward needs two real currencies on one chain: USDC for dollars and EURC for euros, both fully reserved. And on Arc, gas is paid in USDC, fees are under a cent, and finality is fast, so fair settlement works even for small amounts.

## 5. 08-architecture

The architecture: a React web app talks to one smart contract on Arc. Users connect with MetaMask or a Circle wallet. Margin can come from any chain through CCTP, and prices come from Chainlink.

## 6. 02-usdc-margin

In the contract, deposit margin pulls USDC from the user as collateral, and free margin can be withdrawn at any time.

## 7. 01-usdc-eurc-settle

Settle, at maturity, swaps USDC and EURC atomically, or pays the difference in USDC. Both legs move, or nothing moves.

## 8. 03-cctp-app-kit

Circle App Kit with CCTP version two brings the user's USDC from another chain: burned there, attested by Circle, and minted on Arc into the user's own wallet.

## 9. 05-circle-wallets-server

Circle Wallets, user controlled: the server asks Circle for a contract execution challenge, only allowlisted calls to Antex are accepted, and the user approves each one with a PIN. This runs on testnet today.

## 10. 07-usyc-adapter

And idle margin can earn yield in USYC through Circle's Teller, with an adapter Circle allowlisted on testnet.

## 11. Live trade on Arc Mainnet (screen recording)

Now a live trade on Arc mainnet, recorded on December ninth. On the dealer desk, our allowlisted dealer sets a notional of zero point two USDC, a maturity, a rate inside the allowed band, and cash settlement, then signs the quote in MetaMask. It is a typed signature, so it costs no gas. The signed quote becomes a link. A business opens it with its own wallet, and the page checks the signature, the dealer allowlist, the rate band and both margins. One click on Lock rate runs three steps: allow USDC, deposit margin, and open the trade, each approved in MetaMask for about one cent of gas, paid in USDC. Trade number seven is now open on chain, and My trades shows the live mark to market and margin health. At maturity, the business clicks Settle, and the contract cash settles in USDC. Then Withdraw everything returns the margin to the wallet. Quote, open, settle and withdraw, all on Arc mainnet with real USDC.

## 12. slide4

That makes seven mainnet trades, including one physical delivery where USDC and EURC swapped in a single transaction. The contract source is verified on the Arc explorer, and the owner is a two of two Safe multisig. To be clear, all seven trades are between our own test wallets. We have no outside users yet.

## 13. 12-app-refusal

The Refusal room replays eight attacks against the live contract, such as a forged signature or settling twice, and shows each one refused. We have 245 automated tests, and no external audit yet.

## 14. slide8

Our plan: first, a third party audit, and version two with a fee of zero point one percent per trade. Second, Circle Wallets on mainnet, so businesses onboard with just an email. Third, a pilot with real businesses, funding margin from any chain with CCTP. Fourth, USYC yield on mainnet, more dealers, and Circle Gateway and StableFX for liquidity.

## 15. slide10

We are asking for a grant to fund the security audit and the legal review, plus support from the Circle and Arc network: introductions to dealers, access to StableFX, and USYC on mainnet. Antex. Lock your exchange rate, with Circle money on Arc. Thank you.
