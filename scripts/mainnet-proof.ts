/**
 * One small physical EUR/USD forward on Arc Mainnet, end to end, between the project's own two wallets.
 * It proves the deployed contract works with real USDC and EURC; it is not user adoption.
 *
 *   bun run scripts/mainnet-proof.ts          dry run: reads and eth_call simulations only, sends nothing
 *   bun run scripts/mainnet-proof.ts --send   sends the transactions (real funds)
 *
 * Keys come from .env (TENOR_DEALER_PRIVATE_KEY, TENOR_HEDGER_PRIVATE_KEY) and are never printed.
 * Results (hashes only) are written to docs/mainnet-proof.json.
 */
import { writeFileSync } from 'node:fs'
import { createPublicClient, createWalletClient, erc20Abi, http, parseEventLogs, type Address, type Hex } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { arc } from 'viem/chains'
import { tenorAbi } from '../src/lib/tenorAbi'
import { approveCall, tenorCalls, type Call } from '../src/lib/calls'
import { quoteTypedData, randomNonce, type QuoteMsg } from '../src/lib/quote'
import { decodeRevert } from '../src/lib/errors'
import { eurcFor, fmtRate, fmtToken, nowSec } from '../src/lib/math'

const SEND = process.argv.includes('--send')
const TENOR: Address = '0x17e1835B6af8FaDB2D581a4b3CEE86c8796D4212'
const USDC: Address = '0x3600000000000000000000000000000000000000'
const EURC: Address = '0xbEf5f6d51CB62b58e6A8f77868681825C6fe21c1'
const NOTIONAL = 150_000n // 0.15 USDC: the most both wallets can deliver
const MARGIN_BPS = 500n

const key = (name: string): Hex => {
  const v = process.env[name]?.trim()
  if (!v) throw new Error(`${name} is missing in .env`)
  return (v.startsWith('0x') ? v : `0x${v}`) as Hex
}
const dealer = privateKeyToAccount(key('TENOR_DEALER_PRIVATE_KEY'))
const hedger = privateKeyToAccount(key('TENOR_HEDGER_PRIVATE_KEY'))
const pc = createPublicClient({ chain: arc, transport: http() })
const wc = (a: typeof dealer) => createWalletClient({ account: a, chain: arc, transport: http() })
const t = tenorCalls(TENOR)
const read = <T>(functionName: string, args: unknown[] = []) =>
  pc.readContract({ address: TENOR, abi: tenorAbi, functionName: functionName as never, args: args as never }) as Promise<T>
const bal = (token: Address, who: Address) => pc.readContract({ address: token, abi: erc20Abi, functionName: 'balanceOf', args: [who] })
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

const rows: { step: string; from: string; hash?: string; status: string; gasUsed?: string }[] = []

/** Simulates first; sends only with --send. Without --send a step that depends on an earlier transaction is skipped. */
async function step(who: typeof dealer, name: string, call: Call) {
  const sim = await pc.call({ account: who.address, to: call.to, data: call.data }).then(
    () => undefined,
    (e: unknown) => decodeRevert(e),
  )
  if (sim) throw new Error(`${name}: simulation reverted (${sim.name ?? sim.message})`)
  if (!SEND) {
    console.log(`ok (simulated)  ${name}`)
    rows.push({ step: name, from: who.address, status: 'simulated' })
    return undefined
  }
  const hash = await wc(who).sendTransaction({ to: call.to, data: call.data })
  const rc = await pc.waitForTransactionReceipt({ hash })
  rows.push({ step: name, from: who.address, hash, status: rc.status, gasUsed: rc.gasUsed.toString() })
  console.log(`${rc.status}  ${name}  ${hash}`)
  if (rc.status !== 'success') throw new Error(`${name} reverted`)
  return rc
}

async function main() {
  console.log(`${SEND ? 'SENDING (real funds)' : 'DRY RUN (nothing is sent)'} on Arc Mainnet, Antex ${TENOR}`)
  console.log(`dealer ${dealer.address}\nhedger ${hedger.address}`)

  // Preflight: everything the contract will check, read first.
  const [isDealer, minTenor, maxNotional, imBps, gasPrice] = await Promise.all([
    read<boolean>('dealers', [dealer.address]),
    read<bigint>('minTenor'),
    read<bigint>('maxNotionalUsd6'),
    read<bigint>('initialMarginBps'),
    pc.getGasPrice(),
  ])
  const tenorSecs = minTenor + 120n
  const [, rate] = await read<readonly [bigint, bigint]>('quote', [NOTIONAL, tenorSecs])
  const eurAmt = eurcFor(NOTIONAL, rate)
  const margin = (NOTIONAL * MARGIN_BPS) / 10_000n
  const [hU, hFree, dU, dE, dFree] = await Promise.all([
    bal(USDC, hedger.address),
    read<bigint>('marginOf', [hedger.address]),
    bal(USDC, dealer.address),
    bal(EURC, dealer.address),
    read<bigint>('marginOf', [dealer.address]),
  ])
  console.log(`dealer allowlisted ${isDealer}; minTenor ${minTenor}s; cap ${fmtToken(maxNotional)}; IM ${imBps} bps`)
  console.log(`rate ${fmtRate(rate)} for ${fmtToken(NOTIONAL)} USDC -> ${fmtToken(eurAmt)} EURC; margin ${fmtToken(margin)} each`)
  console.log(`hedger ${fmtToken(hU)} USDC wallet, ${fmtToken(hFree)} free margin; dealer ${fmtToken(dU)} USDC, ${fmtToken(dE)} EURC, ${fmtToken(dFree)} free margin`)
  console.log(`gas price ${gasPrice} wei (USDC has 18 decimals as gas on Arc)`)
  if (!isDealer) throw new Error('dealer is not allowlisted')
  if (MARGIN_BPS < imBps) throw new Error('margin below the contract minimum')
  if (dE < eurAmt) throw new Error('dealer does not hold enough EURC for the delivery leg')
  if (dFree < margin) throw new Error('dealer free margin is too small')
  const hedgerNeeds = margin + NOTIONAL
  if (hU < hedgerNeeds) throw new Error(`hedger needs ${fmtToken(hedgerNeeds)} USDC plus gas`)

  // 1. hedger posts margin
  await step(hedger, 'Hedger: allow USDC (margin + USD leg)', approveCall(USDC, TENOR, hedgerNeeds))
  if (!SEND) {
    console.log('\nDry run stops here: the next steps need the approval above to exist on chain.')
    return
  }
  await step(hedger, `Hedger: deposit margin ${fmtToken(margin)} USDC`, t.depositMargin(margin))

  // 2. dealer signs the quote off chain; hedger locks the rate
  const msg: QuoteMsg = {
    dealer: dealer.address,
    side: 0, // hedger sells USD, receives EURC
    notionalUsd6: NOTIONAL,
    rate,
    maturity: BigInt(nowSec()) + tenorSecs,
    initialMarginBps: MARGIN_BPS,
    quoteExpiry: BigInt(nowSec() + 900),
    nonce: randomNonce(),
    cashSettled: false,
  }
  const signature = await dealer.signTypedData(quoteTypedData(arc.id, TENOR, msg))
  const rcOpen = await step(hedger, 'Hedger: lock rate (open)', t.open(msg, signature))
  const id = parseEventLogs({ abi: tenorAbi, logs: rcOpen?.logs ?? [], eventName: 'TradeOpened' })[0]?.args.tradeId
  if (id === undefined) throw new Error('no TradeOpened event')
  console.log(`trade id ${id}, maturity ${new Date(Number(msg.maturity) * 1000).toISOString()}`)

  // 3. maturity: both legs, then settle
  const wait = Number(msg.maturity) - nowSec() + 5
  if (wait > 0) {
    console.log(`waiting ${wait}s for maturity...`)
    await sleep(wait * 1000)
  }
  await step(hedger, 'Hedger: fund USDC leg', t.fundLeg(id))
  await step(dealer, `Dealer: allow EURC ${fmtToken(eurAmt)}`, approveCall(EURC, TENOR, eurAmt))
  await step(dealer, 'Dealer: fund EURC leg', t.fundLeg(id))
  const rcSettle = await step(hedger, 'Anyone: settle (atomic USDC/EURC swap)', t.settle(id))
  const delivered = parseEventLogs({ abi: tenorAbi, logs: rcSettle?.logs ?? [] }).some((e) => e.eventName === 'Delivered')

  // 4. hedger takes everything out
  await step(hedger, 'Hedger: withdraw USDC margin', t.withdraw())
  await step(hedger, 'Hedger: withdraw EURC', t.withdrawEurc())

  const [hE2, dU2] = await Promise.all([bal(EURC, hedger.address), bal(USDC, dealer.address)])
  console.log(`Delivered event: ${delivered}; hedger now holds ${fmtToken(hE2)} EURC; dealer ${fmtToken(dU2)} USDC`)
  writeFileSync(
    'docs/mainnet-proof.json',
    JSON.stringify(
      { network: 'Arc Mainnet (5042)', tenor: TENOR, tradeId: id.toString(), dealer: dealer.address, hedger: hedger.address, notionalUsd6: NOTIONAL.toString(), rate: rate.toString(), eurc: eurAmt.toString(), delivered, rows },
      null,
      2,
    ),
  )
}

main().catch((e) => {
  console.error('STOPPED:', e instanceof Error ? e.message : e)
  if (rows.some((r) => r.hash)) writeFileSync('docs/mainnet-proof.json', JSON.stringify({ partial: true, rows }, null, 2))
  process.exit(1)
})
