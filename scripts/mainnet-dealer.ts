/**
 * R6: separate the mainnet dealer from the owner. The owner allowlists NEW_DEALER, then removes itself as dealer.
 *
 *   bun run scripts/mainnet-dealer.ts          dry run (simulations only)
 *   bun run scripts/mainnet-dealer.ts --send   sends both transactions from the owner key in .env (never printed)
 */
import { createPublicClient, createWalletClient, encodeFunctionData, http, type Address, type Hex } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { arc } from 'viem/chains'
import { tenorAbi } from '../src/lib/tenorAbi'

const SEND = process.argv.includes('--send')
const TENOR: Address = '0x17e1835B6af8FaDB2D581a4b3CEE86c8796D4212'
const NEW_DEALER: Address = '0x7aC046dE516A8EAAA359b87269E9528d60e0B44A'

const raw = process.env.TENOR_DEALER_PRIVATE_KEY?.trim()
if (!raw) throw new Error('TENOR_DEALER_PRIVATE_KEY is missing in .env')
const owner = privateKeyToAccount((raw.startsWith('0x') ? raw : `0x${raw}`) as Hex)
const pc = createPublicClient({ chain: arc, transport: http() })
const wc = createWalletClient({ account: owner, chain: arc, transport: http() })
const isDealer = (a: Address) => pc.readContract({ address: TENOR, abi: tenorAbi, functionName: 'dealers', args: [a] })

const onChainOwner = await pc.readContract({ address: TENOR, abi: tenorAbi, functionName: 'owner' })
if (onChainOwner.toLowerCase() !== owner.address.toLowerCase()) throw new Error(`the .env key is not the owner (${onChainOwner})`)
console.log(`${SEND ? 'SENDING' : 'DRY RUN'}: owner ${owner.address}`)
console.log(`before: new dealer ${await isDealer(NEW_DEALER)}, owner as dealer ${await isDealer(owner.address)}`)

for (const [label, who, allowed] of [
  ['allowlist new dealer', NEW_DEALER, true],
  ['remove owner as dealer', owner.address, false],
] as const) {
  const data = encodeFunctionData({ abi: tenorAbi, functionName: 'setDealer', args: [who, allowed] })
  await pc.call({ account: owner.address, to: TENOR, data })
  if (!SEND) {
    console.log(`ok (simulated)  ${label}`)
    continue
  }
  const hash = await wc.sendTransaction({ to: TENOR, data })
  const rc = await pc.waitForTransactionReceipt({ hash })
  console.log(`${rc.status}  ${label}  ${hash}`)
  if (rc.status !== 'success') throw new Error(`${label} reverted`)
}
console.log(`after: new dealer ${await isDealer(NEW_DEALER)}, owner as dealer ${await isDealer(owner.address)}`)
