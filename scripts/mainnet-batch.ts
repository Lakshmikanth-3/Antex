/**
 * Takes dealer-signed quote links with the project's own .env wallets on Arc Mainnet, then settles and withdraws.
 * These are project test trades (every wallet is controlled by the project), not user adoption.
 *
 *   bun run scripts/mainnet-batch.ts open <links file>   top up, deposit margin, lock rate
 *   bun run scripts/mainnet-batch.ts settle               after maturity: settle each trade, withdraw
 *
 * Keys are read from .env and never printed. Results go to docs/mainnet-batch.json.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createPublicClient, createWalletClient, encodeFunctionData, erc20Abi, http, parseEventLogs, type Address, type Hex } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { arc } from 'viem/chains'
import { tenorAbi } from '../src/lib/tenorAbi'
import { approveCall, tenorCalls, type Call } from '../src/lib/calls'
import { decodeQuote } from '../src/lib/quote'
import { decodeRevert } from '../src/lib/errors'
import { fmtToken } from '../src/lib/math'

const TENOR: Address = '0x17e1835B6af8FaDB2D581a4b3CEE86c8796D4212'
const USDC: Address = '0x3600000000000000000000000000000000000000'
const OUT = 'docs/mainnet-batch.json'
const acct = (name: string) => {
  const v = process.env[name]?.trim()
  if (!v) throw new Error(`${name} is missing in .env`)
  return privateKeyToAccount((v.startsWith('0x') ? v : `0x${v}`) as Hex)
}
const W = {
  hedger: acct('TENOR_HEDGER_PRIVATE_KEY'),
  merchant: acct('ARC_MAINNET_MERCHANT_PRIVATE_KEY'),
  agent: acct('ARC_MAINNET_AGENT_PRIVATE_KEY'),
  owner: acct('TENOR_DEALER_PRIVATE_KEY'),
}
type Who = keyof typeof W
const pc = createPublicClient({ chain: arc, transport: http() })
const t = tenorCalls(TENOR)
type BatchState = { rows: { step: string; from: string; hash: string; status: string }[]; trades: { id: string; hedger: string; link: number }[] }
const state = (existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : { rows: [], trades: [] }) as BatchState
const save = () => writeFileSync(OUT, JSON.stringify(state, null, 2))

/** Caps the fee near the live gas price, so a small wallet is not refused for viem's worst-case reserve. */
async function fees() {
  const block = await pc.getBlock()
  const base = block.baseFeePerGas ?? 20_000_000_000n
  const tip = 5_000_000_000n
  return { maxFeePerGas: base + base / 20n + tip, maxPriorityFeePerGas: tip }
}

async function send(who: Who, step: string, call: Call) {
  const a = W[who]
  const sim = await pc.call({ account: a.address, to: call.to, data: call.data }).then(() => undefined, (e: unknown) => decodeRevert(e))
  if (sim) throw new Error(`${step}: would revert (${sim.name ?? sim.message})`)
  const hash = await createWalletClient({ account: a, chain: arc, transport: http() }).sendTransaction({ to: call.to, data: call.data, ...(await fees()) })
  const rc = await pc.waitForTransactionReceipt({ hash })
  state.rows.push({ step, from: a.address, hash, status: rc.status })
  save()
  console.log(`${rc.status}  ${step}  ${hash}`)
  if (rc.status !== 'success') throw new Error(`${step} reverted`)
  return rc
}

async function open(file: string) {
  const links = readFileSync(file, 'utf8').split(/\s+/).filter((l) => l.includes('/quote?q='))
  const quotes = links.map((l) => decodeQuote(new URL(l).searchParams.get('q') ?? ''))
  if (quotes.some((q) => !q)) throw new Error('a link did not decode')
  // Which wallet takes which quote: what each one can afford in margin plus gas.
  const plan: [Who, number][] = [['hedger', 0], ['hedger', 1], ['merchant', 2], ['agent', 3]]
  await send('owner', 'Owner: send 0.02 USDC gas money to agent', { to: USDC, data: encodeFunctionData({ abi: erc20Abi, functionName: 'transfer', args: [W.agent.address, 20_000n] }) })
  for (const who of ['hedger', 'merchant', 'agent'] as const) {
    const mine = plan.filter(([w]) => w === who).map(([, i]) => quotes[i]!.quote)
    const margin = mine.reduce((s, q) => s + (q.notionalUsd6 * q.initialMarginBps) / 10_000n, 0n)
    await send(who, `${who}: allow ${fmtToken(margin)} USDC`, approveCall(USDC, TENOR, margin))
    await send(who, `${who}: deposit margin ${fmtToken(margin)} USDC`, t.depositMargin(margin))
  }
  for (const [who, i] of plan) {
    const q = quotes[i]!
    const rc = await send(who, `${who}: lock rate, quote ${i + 1}`, t.open(q.quote, q.signature))
    const id = parseEventLogs({ abi: tenorAbi, logs: rc.logs, eventName: 'TradeOpened' })[0]?.args.tradeId
    state.trades.push({ id: String(id), hedger: W[who].address, link: i + 1 })
    save()
    console.log(`trade #${id} opened by ${who}`)
  }
}

async function settle() {
  for (const tr of state.trades) {
    const trade = await pc.readContract({ address: TENOR, abi: tenorAbi, functionName: 'getTrade', args: [BigInt(tr.id)] })
    if (trade.status !== 1) continue
    const wait = Number(trade.maturity) - Math.floor(Date.now() / 1000) + 5
    if (wait > 0) {
      console.log(`waiting ${wait}s for maturity of #${tr.id}`)
      await new Promise((r) => setTimeout(r, wait * 1000))
    }
    // Anyone may settle; the hedger wallet has the most gas left.
    await send('hedger', `hedger: settle trade #${tr.id} (cash)`, t.settle(BigInt(tr.id)))
  }
  for (const who of ['hedger', 'merchant', 'agent'] as const) {
    const m = await pc.readContract({ address: TENOR, abi: tenorAbi, functionName: 'marginOf', args: [W[who].address] })
    if (m > 0n) await send(who, `${who}: withdraw ${fmtToken(m)} USDC`, t.withdraw())
  }
}

/** Opens the quotes that are not open yet (after a stop), with the same wallet plan. */
async function rest(file: string) {
  const links = readFileSync(file, 'utf8').split(/\s+/).filter((l) => l.includes('/quote?q='))
  const done = new Set(state.trades.map((x) => x.link))
  for (const [who, i] of [['merchant', 2], ['agent', 3]] as [Who, number][]) {
    if (done.has(i + 1)) continue
    const q = decodeQuote(new URL(links[i]).searchParams.get('q') ?? '')!
    const rc = await send(who, `${who}: lock rate, quote ${i + 1}`, t.open(q.quote, q.signature))
    const id = parseEventLogs({ abi: tenorAbi, logs: rc.logs, eventName: 'TradeOpened' })[0]?.args.tradeId
    state.trades.push({ id: String(id), hedger: W[who].address, link: i + 1 })
    save()
    console.log(`trade #${id} opened by ${who}`)
  }
}

const [cmd, arg] = process.argv.slice(2)
;(cmd === 'open' ? open(arg) : cmd === 'rest' ? rest(arg) : cmd === 'settle' ? settle() : Promise.reject(new Error('use: open <file> | settle'))).catch((e) => {
  console.error('STOPPED:', e instanceof Error ? e.message : e)
  process.exit(1)
})
