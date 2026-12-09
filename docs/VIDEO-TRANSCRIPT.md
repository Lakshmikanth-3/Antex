# Antex demo video: transcript

Video: `Antex-demo-final.mp4`, 4:49. Narrated with a text-to-speech voice (Microsoft David). Sections 10 to 18 are a full-screen recording of trade #8 on Arc Mainnet (2026-12-09), with the MetaMask side panel visible; waiting time is cut and some steps play up to 3x faster.

Circle products and where they are in the code: USDC (contracts/Tenor.sol: depositMargin line 450, open 577, mark 643, settle 829), EURC (Tenor.sol settle 829), CCTP v2 via App Kit (src/lib/circle/fundMargin.ts: fundMarginFromChain line 201), Circle Wallets user-controlled (api/circle/execute.ts, session.ts; src/lib/circle/userWallet.ts: signInWithEmail line 111, sendCircleCall 151), USYC (contracts/adapters/USYCYieldVault.sol: deposit line 67, redeem 82; Tenor.sol setYieldMode 331).

## 1. slide1

This is Antex, a euro dollar FX forward on Arc, built with Circle's USDC and EURC, by Lakshmi Kanth S and team. We will cover the problem, our solution, the code, a live trade on Arc mainnet, and our plan.

## 2. slide2

A small business that invoices in dollars but pays costs in euros loses money when the exchange rate moves before payment. Banks offer FX forwards to lock a rate, but only with a credit line, large minimums and opaque pricing, so most small businesses stay exposed.

## 3. slide3

Antex puts the forward on chain. A dealer signs a quote, the business locks the rate in a smart contract, and both post five percent margin in USDC instead of a credit line. The contract marks against Chainlink, makes margin calls, and at maturity swaps USDC for EURC, or settles the difference in USDC.

## 4. slide5

This needs Circle and Arc: USDC and EURC are two fully reserved currencies on one chain, and Arc charges gas in USDC, under a cent, with fast finality.

## 5. 08-architecture

A React app talks to one contract on Arc. Users connect with MetaMask or a Circle wallet, margin can arrive from any chain through CCTP, and prices come from Chainlink.

## 6. 01-usdc-eurc-settle

In the contract, deposit margin pulls USDC as collateral, and settle swaps USDC and EURC atomically, or pays the difference in USDC.

## 7. 03-cctp-app-kit

Circle App Kit with CCTP version two burns USDC on another chain and mints it on Arc, into the user's own wallet.

## 8. 05-circle-wallets-server

Circle Wallets, user controlled, let a business sign in with email and approve each allowlisted Antex call with a PIN. This runs on testnet.

## 9. 07-usyc-adapter

And idle margin can earn USYC yield through Circle's Teller, on testnet.

## 10. Live on Arc Mainnet (recording)

Now a live trade on Arc mainnet, with real USDC. On the dealer desk, the allowlisted dealer has filled in a quote and clicked Sign quote, so MetaMask asks for a typed EIP-712 signature, which costs no gas. The quote is zero point two USDC notional, maturing a few minutes from now, at the fair forward rate, and cash settled. Once signed, it becomes a shareable link that holds the quote and the signature, and nothing secret.

## 11. Live on Arc Mainnet (recording)

The business opens the link, and switches MetaMask to its own wallet. The quote page shows the position, the locked rate, the maturity and the margin, and it checks everything before any money moves: the signature matches the dealer, the dealer is on the allowlist, the quote is fresh and unused, the rate is inside today's band, and both sides have the margin.

## 12. Live on Arc Mainnet (recording)

Lock rate runs two steps, and each one is approved in MetaMask. First, deposit zero point zero one USDC of margin. Second, open the trade at the dealer's signed rate. Each transaction costs about one cent of gas, paid in USDC on Arc, and confirms in under a second.

## 13. Live on Arc Mainnet (recording)

Trade number eight is now open on chain. My trades shows the live mark to market, the margin each side has posted, and a margin health bar, so the business always knows where it stands.

## 14. Live on Arc Mainnet (recording)

Anyone can check this on the Arc explorer. The Antex contract source code is verified, with an exact match, so the code that runs is the code in our repository.

## 15. Live on Arc Mainnet (recording)

The Proof page reads every Antex event straight from the chain. It shows the trust settings, the owner, which is a two of two Safe multisig, and the totals: eight trades opened, six cash settled, and one physical delivery.

## 16. Live on Arc Mainnet (recording)

The Refusal room replays attacks against the live contract as simulations, such as a forged signature, a replayed quote, or settling early. Here, trying to settle a trade twice is refused with the error Already Settled.

## 17. Live on Arc Mainnet (recording)

Now the trade has reached maturity. The business clicks Settle on My trades and approves it in MetaMask. The contract compares the locked rate with the price and cash settles the difference in USDC. Settle is confirmed.

## 18. Live on Arc Mainnet (recording)

Finally, Withdraw everything returns the margin to the business wallet, also approved in MetaMask. That is the full lifecycle, quote, open, settle and withdraw, live on Arc mainnet with real USDC.

## 19. slide4

In total there are eight mainnet trades, including one physical delivery of USDC for EURC in a single transaction. All are between our own test wallets so far, and there is no external audit yet.

## 20. slide8

Next: a third party audit and a zero point one percent fee, Circle Wallets on mainnet, a pilot with real businesses funding margin through CCTP, and USYC yield, Gateway and StableFX.

## 21. slide10

We are asking for a grant for the audit and legal review, and support from the Circle and Arc network. Antex: lock your exchange rate with Circle money on Arc. Thank you.
