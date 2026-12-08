/**
 * Fund Antex margin from another chain: bridge the user's own USDC to their wallet on Arc
 * with Circle App Kit (CCTP v2 under the hood), using the browser wallet they are connected with.
 *
 * Flow: approve USDC on the source chain → burn on the source chain → Circle attestation →
 * mint on Arc. The USDC lands in the same address on Arc, ready for "Deposit margin".
 * Non-custodial: every transaction is signed in the user's wallet; Antex never holds the funds in transit.
 */
// Types only at the top: the SDK itself is loaded on first use, so it stays out of the main bundle.
import type { AppKit, BridgeChain, BridgeResult } from '@circle-fin/app-kit'
import { createWalletClient, custom, numberToHex, type EIP1193Provider, type Hex } from 'viem'
import { arc, arcTestnet } from 'viem/chains'

/** `domain` is the chain's CCTP domain id, used to look up the attestation of a burn. */
export type SourceChain = { id: `${BridgeChain}`; label: string; chainId: number; domain: number }

/** Source chains offered in the UI: CCTP v2 chains with deep USDC liquidity. */
export const SOURCE_CHAINS: Record<'mainnet' | 'testnet', SourceChain[]> = {
  mainnet: [
    { id: 'Ethereum', label: 'Ethereum', chainId: 1, domain: 0 },
    { id: 'Base', label: 'Base', chainId: 8453, domain: 6 },
    { id: 'Arbitrum', label: 'Arbitrum', chainId: 42161, domain: 3 },
    { id: 'Optimism', label: 'OP Mainnet', chainId: 10, domain: 2 },
    { id: 'Polygon', label: 'Polygon PoS', chainId: 137, domain: 7 },
    { id: 'Avalanche', label: 'Avalanche', chainId: 43114, domain: 1 },
  ],
  testnet: [
    { id: 'Ethereum_Sepolia', label: 'Ethereum Sepolia', chainId: 11155111, domain: 0 },
    { id: 'Base_Sepolia', label: 'Base Sepolia', chainId: 84532, domain: 6 },
    { id: 'Arbitrum_Sepolia', label: 'Arbitrum Sepolia', chainId: 421614, domain: 3 },
    { id: 'Optimism_Sepolia', label: 'OP Sepolia', chainId: 11155420, domain: 2 },
    { id: 'Avalanche_Fuji', label: 'Avalanche Fuji', chainId: 43113, domain: 1 },
  ],
}

export const arcChainId = (isMainnet: boolean): `${BridgeChain}` => (isMainnet ? 'Arc' : 'Arc_Testnet')

export type BridgeStage = 'approve' | 'burn' | 'attestation' | 'mint' | 'done'

/** Maps App Kit event names (e.g. "bridge.burn", "cctp.v2.fetchAttestation") to a UI stage. */
export function stageFromEvent(method: string): BridgeStage | undefined {
  const m = method.toLowerCase()
  if (m.includes('approve')) return 'approve'
  if (m.includes('burn')) return 'burn'
  if (m.includes('attestation')) return 'attestation'
  if (m.includes('mint')) return 'mint'
  return undefined
}

/** Accepts "12", "12.5", "0.000001"; USDC has 6 decimals. Returns an error message or undefined. */
export function validateAmount(amount: string, sourceBalance?: number): string | undefined {
  if (!/^\d+(\.\d{1,6})?$/.test(amount.trim())) return 'Enter an amount, up to 6 decimals.'
  const n = Number(amount)
  if (n <= 0) return 'Enter an amount above zero.'
  if (sourceBalance !== undefined && n > sourceBalance) return 'Not enough USDC on the source chain.'
  return undefined
}

/** Turns SDK and wallet errors into a message a business user can act on. */
export function describeBridgeError(err: unknown): { message: string; retryable: boolean } {
  // viem errors carry the call arguments in `message` (which can contain words like "attestation"): prefer `shortMessage`.
  const short = (err as { shortMessage?: string } | null)?.shortMessage
  const raw = short ?? (err instanceof Error ? err.message : String(err))
  const text = raw.toLowerCase()
  const code = (err as { code?: number } | null)?.code
  const retryable = (err as { retryable?: boolean } | null)?.retryable === true
  if (code === 4001 || text.includes('user rejected') || text.includes('user denied'))
    return { message: 'You cancelled the request in your wallet. Nothing was sent.', retryable: false }
  if (text.includes('insufficient') && text.includes('gas'))
    return { message: 'Not enough native gas on the source chain to pay for the transfer.', retryable: false }
  if (text.includes('insufficient') || text.includes('exceeds balance'))
    return { message: 'Not enough USDC on the source chain.', retryable: false }
  if (text.includes('attestation'))
    return { message: 'The burn went through and Circle is still attesting it. Retry in a minute to finish the mint on Arc.', retryable: true }
  if (text.includes('chain') && (text.includes('mismatch') || text.includes('switch') || text.includes('unsupported')))
    return { message: 'Your wallet is on a different network. Approve the network switch in your wallet and try again.', retryable }
  return { message: raw || 'The transfer failed.', retryable }
}

export type FundParams = {
  provider: EIP1193Provider
  source: SourceChain['id']
  isMainnet: boolean
  amount: string
  onStage?: (stage: BridgeStage, txHash?: string) => void
}

// One kit and one event listener for the app's lifetime; each run points the listener at its own callback.
let current: FundParams['onStage']
let kitPromise: Promise<AppKit> | undefined
function getKit() {
  kitPromise ??= import('@circle-fin/app-kit').then(({ AppKit }) => {
    const kit = new AppKit()
    kit.on('*', (payload) => {
      const p = payload as { method?: string; values?: { txHash?: string } }
      const stage = p.method ? stageFromEvent(p.method) : undefined
      if (stage) current?.(stage, p.values?.txHash)
    })
    return kit
  })
  return kitPromise
}

/**
 * Switches the wallet to Arc, adding the network first only if the wallet does not know it (error 4902).
 * Circle's adapter switches but never adds the network, so a wallet that has not seen Arc fails the mint.
 */
export async function switchToArc(provider: EIP1193Provider, isMainnet: boolean) {
  const c = isMainnet ? arc : arcTestnet
  const chainId = numberToHex(c.id)
  try {
    await provider.request({ method: 'wallet_switchEthereumChain', params: [{ chainId }] })
  } catch (e) {
    if ((e as { code?: number }).code !== 4902 && !/unrecognized chain/i.test(String((e as Error).message))) throw e
    await provider.request({
      method: 'wallet_addEthereumChain',
      params: [
        {
          chainId,
          chainName: c.name,
          nativeCurrency: c.nativeCurrency,
          rpcUrls: [...c.rpcUrls.default.http],
          blockExplorerUrls: c.blockExplorers ? [c.blockExplorers.default.url] : undefined,
        },
      ],
    })
  }
}

/** CCTP v2 MessageTransmitter on Arc (from @circle-fin/app-kit chain definitions). */
const ARC_TRANSMITTER = { mainnet: '0x81D40F21F12A8F0E3252Bccb954D722d4c464B64', testnet: '0xE737e5cEBEEBa77EFE34D4aa090756590b1CE275' } as const
const IRIS = { mainnet: 'https://iris-api.circle.com', testnet: 'https://iris-api-sandbox.circle.com' } as const
const receiveMessageAbi = [
  {
    type: 'function',
    name: 'receiveMessage',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'message', type: 'bytes' },
      { name: 'attestation', type: 'bytes' },
    ],
    outputs: [{ name: 'success', type: 'bool' }],
  },
] as const

/**
 * Finishes a transfer whose burn succeeded but whose mint did not: fetches Circle's attestation for the burn and
 * calls receiveMessage on Arc from the user's wallet. Anyone may submit it; the USDC always goes to the original recipient.
 */
export async function mintPendingOnArc(p: { provider: EIP1193Provider; isMainnet: boolean; sourceDomain: number; burnTxHash: string }): Promise<Hex> {
  const net = p.isMainnet ? 'mainnet' : 'testnet'
  const res = await fetch(`${IRIS[net]}/v2/messages/${p.sourceDomain}?transactionHash=${p.burnTxHash}`)
  const body = (await res.json().catch(() => ({}))) as { messages?: { status?: string; message?: Hex; attestation?: Hex }[] }
  const m = body.messages?.[0]
  if (!res.ok || !m || m.status !== 'complete' || !m.message || !m.attestation)
    throw new Error('Circle is still attesting the burn. Retry in a minute to finish the mint on Arc.')
  await switchToArc(p.provider, p.isMainnet)
  const chain = p.isMainnet ? arc : arcTestnet
  const wallet = createWalletClient({ chain, transport: custom(p.provider) })
  const [account] = await wallet.requestAddresses()
  return wallet.writeContract({
    account,
    chain,
    address: ARC_TRANSMITTER[net],
    abi: receiveMessageAbi,
    functionName: 'receiveMessage',
    args: [m.message, m.attestation],
  })
}

/** The burn tx of a result whose mint is still pending, if any. */
export const pendingBurn = (r: BridgeResult) => {
  const burn = r.steps.find((s) => /burn/i.test(s.name) && s.state === 'success' && s.txHash)
  const minted = r.steps.some((s) => /mint/i.test(s.name) && s.state === 'success')
  return burn && !minted ? burn.txHash : undefined
}

async function adapterFor(provider: EIP1193Provider) {
  const { createViemAdapterFromProvider } = await import('@circle-fin/adapter-viem-v2')
  return createViemAdapterFromProvider({ provider, capabilities: { addressContext: 'user-controlled' } })
}
function watch(onStage: FundParams['onStage']) {
  current = onStage
}

/** Estimated fees and gas for the route, before the user signs anything. */
export async function estimateFunding({ provider, source, isMainnet, amount }: Omit<FundParams, 'onStage'>) {
  const kit = await getKit()
  const adapter = await adapterFor(provider)
  return kit.estimateBridge({
    from: { adapter, chain: source },
    to: { adapter, chain: arcChainId(isMainnet) },
    amount,
  })
}

/**
 * Bridges USDC from `source` to the same wallet on Arc. Transactions run one at a time
 * (batching off), matching how the rest of the app treats Arc.
 */
export async function fundMarginFromChain({ provider, source, isMainnet, amount, onStage }: FundParams): Promise<BridgeResult> {
  const kit = await getKit()
  const adapter = await adapterFor(provider)
  watch(onStage)
  const result = await kit.bridge({
    from: { adapter, chain: source },
    to: { adapter, chain: arcChainId(isMainnet) },
    amount,
    config: { transferSpeed: 'FAST', batchTransactions: false },
  })
  if (result.state === 'success') onStage?.('done')
  return result
}

/** Resumes a bridge that stopped part-way, e.g. after a burn whose attestation was still pending. */
export async function resumeFunding(result: BridgeResult, provider: EIP1193Provider, onStage?: FundParams['onStage']) {
  const kit = await getKit()
  const adapter = await adapterFor(provider)
  watch(onStage)
  const next = await kit.retryBridge(result, { from: adapter, to: adapter })
  if (next.state === 'success') onStage?.('done')
  return next
}
