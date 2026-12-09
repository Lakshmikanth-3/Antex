# Antex: demo video script (about 4:45)

Read the **Say** column aloud while showing the **Show** column. About 130 words a minute. Record with OBS, Loom or Windows + Alt + R, in your own voice. Upload to YouTube as **Unlisted**. Because you read this script word for word, this file is also the video transcript: upload it to the Drive folder as `Video-transcript`.

**Before recording:** open these tabs and files so you only have to click:
1. https://antex-fx.vercel.app (MetaMask connected on **Arc Mainnet**, Account 1)
2. Deck: `docs/Antex-deck.pptx` (slides 1, 2, 3, 5, 8, 10)
3. VS Code: `contracts/Tenor.sol`, `src/lib/circle/fundMargin.ts`, `src/lib/circle/userWallet.ts`, `api/circle/session.ts`, `contracts/adapters/USYCYieldVault.sol`
4. `docs/screenshots/08-architecture.png`
5. Explorer: https://explorer.arc.io/address/0x17e1835B6af8FaDB2D581a4b3CEE86c8796D4212
6. A quote link for the demo, signed beforehand at https://antex-fx.vercel.app/dealer

---

## 1. Intro (0:00–0:15)

| Show | Say |
| --- | --- |
| Deck slide 1 | "Hi, I'm Lakshmi Kanth, founder of Antex. Antex is a EUR/USD FX forward on Arc, built with Circle's USDC and EURC. In the next five minutes: the problem, our solution, the architecture, a live demo on mainnet, and our plan." |

## 2. The problem (0:15–0:45)

| Show | Say |
| --- | --- |
| Deck slide 2 | "Imagine a small business that invoices a client in dollars but pays its staff and suppliers in euros. Between the invoice and the payment, the exchange rate moves, and the business can lose its margin. Big companies fix this with an FX forward: they lock a rate today for a future date. But banks only offer forwards to clients with a credit line, large minimum sizes and opaque pricing. So most small businesses and freelancers simply stay exposed." |

## 3. The solution (0:45–1:15)

| Show | Say |
| --- | --- |
| Deck slide 3, then the app's Business dashboard | "Antex gives them the same tool on-chain. A dealer signs a quote with a rate and a date. The business accepts it, and the rate is locked in a smart contract that no one can change. Instead of a credit line, both sides post a small margin, five percent, in USDC. The contract checks the price against Chainlink, makes margin calls if the market moves, and at the end date it swaps USDC for EURC at the locked rate, both legs or neither, in one transaction." |

## 4. Why Circle and why Arc (1:15–1:40)

| Show | Say |
| --- | --- |
| Deck slide 5 (Built on Arc and Circle) | "This only works with Circle. A forward needs two real currencies on the same chain: USDC for dollars and EURC for euros, both fully reserved and regulated. And Arc is built for exactly this: gas is paid in USDC, so a business never needs a volatile token, fees are under a cent, and finality is fast. That makes a fair, cheap settlement possible for small amounts." |

## 5. Architecture and code (1:40–2:50)

| Show | Say |
| --- | --- |
| `08-architecture.png` | "Here's the architecture. A React web app talks to one smart contract on Arc. Users connect with MetaMask, or with a Circle wallet. Margin can come from any chain through CCTP. Prices come from Chainlink." |
| `Tenor.sol` line 450, `depositMargin` | "In the contract: depositMargin pulls **USDC** from the user as collateral." |
| `Tenor.sol` line 577, `open` | "open verifies the dealer's signed quote and locks the rate and the margin." |
| `Tenor.sol` line 643, `mark` | "mark compares the locked rate with the live price and raises a margin call if a side is short." |
| `Tenor.sol` line 829, `settle` | "And settle, at maturity, swaps **USDC** and **EURC** atomically, or pays the difference in USDC." |
| `fundMargin.ts` line 201, `fundMarginFromChain` | "Here we use **Circle App Kit** with **CCTP v2**: the user's USDC is burned on another chain, Circle attests, and it's minted on Arc, straight into their wallet." |
| `userWallet.ts` line 111 and 151, `api/circle/session.ts` | "This is **Circle Wallets**, user-controlled: a business signs in with email and a PIN, no seed phrase, and approves every Antex action with that PIN. It runs on testnet today." |
| `USYCYieldVault.sol` lines 67 and 82, `Tenor.sol` line 331 | "And idle margin can earn yield in **USYC** through Circle's Teller. This is live on testnet with an adapter that Circle allowlisted." |

## 6. Live demo on Arc Mainnet (2:50–3:55)

| Show | Say |
| --- | --- |
| Open the quote link | "Now a live trade on Arc mainnet with real USDC. This is a quote signed by our dealer." |
| Click **Deposit margin**, approve in MetaMask | "I deposit margin in USDC. The fee is under one cent." |
| Click **Lock rate**, approve | "Now I lock the rate. The trade is open on-chain." |
| My trades, then the explorer tab | "Here's the trade, and here it is on the Arc explorer. The contract source is verified, so anyone can read it." |
| Proof page, then the Refusal room | "The Proof page reads every event from the chain. And the Refusal room replays eight attacks against the live contract, like a forged signature or settling twice, and shows the contract refusing each one." |
| Explorer: the physical delivery settle tx `0x42177ef4…` | "And this is an earlier trade that settled by physical delivery: USDC and EURC swapped in one transaction on mainnet." |

## 7. Status and future plan (3:55–4:30)

| Show | Say |
| --- | --- |
| Deck slide 8 (Milestones) | "Where we are today: live on Arc mainnet, six trades so far between our own test wallets, 245 automated tests, and the owner is a two-of-two multisig. We're honest that we have no outside users yet and no external audit. Our plan: first, a third-party audit and version two with a small fee of 0.1% per trade. Second, Circle Wallets on mainnet, so businesses onboard with just an email. Third, a pilot with real businesses, funding margin from any chain with CCTP. And fourth, USYC yield on mainnet, more dealers, and Circle Gateway and StableFX for liquidity." |

## 8. The ask (4:30–4:45)

| Show | Say |
| --- | --- |
| Deck slide 10 | "We're asking for a grant of ten to fifteen thousand dollars, mostly for the security audit and the legal review, plus support from the Circle and Arc network: introductions to dealers, access to StableFX, and USYC on mainnet. Antex: lock your exchange rate, with Circle money on Arc. Thank you." |

---

**Tips**
- Practise once before recording. If it runs over 5:00, shorten section 5.
- Zoom VS Code in (Ctrl + =) so the code is readable.
- Say each Circle product's name clearly: USDC, EURC, App Kit, CCTP, Circle Wallets, USYC.
