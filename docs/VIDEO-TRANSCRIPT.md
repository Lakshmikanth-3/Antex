# Antex demo video: transcript

Narrated with a text-to-speech voice (Microsoft David). Length 4:43. Each section names the screen shown and the Circle products and code locations.

Circle products and where they are in the code: USDC (contracts/Tenor.sol: depositMargin line 450, open 577, mark 643, settle 829), EURC (Tenor.sol settle 829), CCTP v2 via App Kit (src/lib/circle/fundMargin.ts: fundMarginFromChain line 201), Circle Wallets user-controlled (api/circle/execute.ts, session.ts; src/lib/circle/userWallet.ts: signInWithEmail line 111, sendCircleCall 151), USYC (contracts/adapters/USYCYieldVault.sol: deposit line 67, redeem 82; Tenor.sol setYieldMode 331).

## 1. Deck: title

This is Antex, a euro dollar FX forward on Arc, built with Circle's USDC and EURC, by Lakshmi Kanth S and team. In the next few minutes: the problem, our solution, the architecture and code, the product working on Arc mainnet, and our plan.

## 2. Deck: problem

Imagine a small business that invoices a client in dollars, but pays its staff and suppliers in euros. Between the invoice and the payment, the exchange rate moves, and the business can lose its margin. Large companies fix this with an FX forward: they lock a rate today for a future date. But banks only offer forwards to clients with a credit line, large minimum sizes and opaque pricing. So most small businesses and freelancers simply stay exposed.

## 3. Deck: solution

Antex gives them the same tool on chain. A dealer signs a quote with a rate and a date. The business accepts it, and the rate is locked in a smart contract that no one can change. Instead of a credit line, both sides post a small margin, five percent, in USDC. The contract checks the price against Chainlink, makes margin calls if the market moves, and at the end date it swaps USDC for EURC at the locked rate. Both legs or neither, in one transaction.

## 4. Deck: built on Arc and Circle

This only works with Circle. A forward needs two real currencies on the same chain: USDC for dollars and EURC for euros, both fully reserved and regulated. And Arc is built for exactly this. Gas is paid in USDC, so a business never needs a volatile token. Fees are under one cent, and finality is fast. That makes fair, cheap settlement possible, even for small amounts.

## 5. Screenshot: 08-architecture

Here is the architecture. A React web app talks to one smart contract on Arc. Users connect with MetaMask, or with a Circle wallet. Margin can come from any chain through CCTP. Prices come from the Chainlink euro dollar feed.

## 6. Screenshot: 02-usdc-margin

In the contract, deposit margin pulls USDC from the user as collateral, and the user can withdraw any free margin, and any EURC received, at any time.

## 7. Screenshot: 01-usdc-eurc-settle

And settle, at maturity, swaps USDC and EURC atomically, or pays the difference in USDC. Either both legs move, or nothing moves.

## 8. Screenshot: 03-cctp-app-kit

Here we use Circle App Kit with CCTP version two. The user's USDC is burned on another chain, Circle attests the transfer, and it is minted on Arc, straight into the user's own wallet, ready to use as margin.

## 9. Screenshot: 04-cctp-finish-mint

If a transfer stops halfway, the app finishes it with Circle's attestation, by calling receive message on Arc. We tested this end to end, from Ethereum Sepolia to Arc testnet.

## 10. Screenshot: 05-circle-wallets-server

This is Circle Wallets, user controlled. On the server, Antex asks Circle for a contract execution challenge, and only allowlisted calls to the Antex contract are accepted. The user then approves each call with their PIN.

## 11. Screenshot: 06-circle-wallets-browser

In the browser, a business signs in with email and a PIN. No seed phrase. Every Antex action is approved with that PIN. This runs on testnet today.

## 12. Screenshot: 07-usyc-adapter

And idle margin can earn yield in USYC, through Circle's Teller. This adapter was allowlisted by Circle, and it is live on testnet.

## 13. Screenshot: 09-trade-flow

This is the full trade flow. Open verifies the dealer's signed quote and locks the rate and the margin. Mark compares the locked rate with the live price, and raises a margin call if one side is short. Then both sides fund their delivery legs, and settle completes the trade.

## 14. Screenshot: 10-app-business

Now the product. This is the live app on Arc mainnet. The business dashboard walks a user through each step: get USDC, deposit margin, lock a rate from a dealer quote, and settle.

## 15. Deck: live on Arc Mainnet

It is live on Arc mainnet with real USDC and EURC. Six trades so far, including one physical delivery where USDC and EURC were swapped in a single transaction. The contract source is verified on the Arc explorer, and the owner is a two of two Safe multisig. To be clear, these six trades are between our own test wallets. We have no outside users yet.

## 16. Screenshot: 11-app-proof

The Proof page reads every event straight from the chain: trades, margin and settlements, so anyone can check our numbers.

## 17. Screenshot: 12-app-refusal

And the Refusal room replays eight attacks against the live contract, such as a forged signature, a replayed quote, or settling twice, and shows the contract refusing each one. We also have 245 automated tests. There is no external audit yet.

## 18. Deck: milestones

Our plan. First, a third party audit, and version two with a small fee of zero point one percent per trade. Second, Circle Wallets on mainnet, so businesses onboard with just an email. Third, a pilot with real businesses, funding margin from any chain with CCTP. And fourth, USYC yield on mainnet, more dealers, and Circle Gateway and StableFX for liquidity.

## 19. Deck: the ask

We are asking for a grant of ten to fifteen thousand dollars, mostly for the security audit and the legal review, plus support from the Circle and Arc network: introductions to dealers, access to StableFX, and USYC on mainnet. Antex. Lock your exchange rate, with Circle money on Arc. Thank you.
