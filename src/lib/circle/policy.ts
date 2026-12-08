/**
 * Rules shared by the browser and the server functions in `api/circle/` for Circle user-controlled wallets.
 * Pure: no SDK imports, so it is unit-tested and safe to bundle on both sides.
 */

export type CircleNetwork = 'testnet' | 'mainnet'

/** Circle's blockchain id for each Antex network. */
export const circleBlockchain = (network: CircleNetwork): 'ARC' | 'ARC-TESTNET' => (network === 'mainnet' ? 'ARC' : 'ARC-TESTNET')

export const isNetwork = (v: unknown): v is CircleNetwork => v === 'testnet' || v === 'mainnet'

/** USDC is the same predeploy on both Arc networks. */
const USDC = '0x3600000000000000000000000000000000000000'

/** Public addresses (also in .env.production). The server's env vars of the same names override them. */
const DEFAULTS: Record<CircleNetwork, { tenor: string; eurc: string }> = {
  testnet: { tenor: '0xfa9d0a455959c5fa6e57b4e3fdee9b062bacc3ee', eurc: '0x89B50855Aa3bE2F677cD6303Cec089B5F319D72a' },
  mainnet: { tenor: '0x17e1835B6af8FaDB2D581a4b3CEE86c8796D4212', eurc: '0xbEf5f6d51CB62b58e6A8f77868681825C6fe21c1' },
}

const ADDRESS = /^0x[0-9a-fA-F]{40}$/

/**
 * The only contracts a Circle wallet may call through our API key: Antex (Tenor contract), USDC and EURC.
 * Without this list anyone could use the server to send any contract call from their wallet under our Circle app.
 */
export function allowedContracts(network: CircleNetwork, env: Record<string, string | undefined> = {}): string[] {
  const suffix = network === 'mainnet' ? 'MAINNET' : 'TESTNET'
  const pick = (name: string, fallback: string) => {
    const v = env[name]?.trim()
    return v && ADDRESS.test(v) ? v : fallback
  }
  return [
    pick(`VITE_TENOR_ADDRESS_${suffix}`, DEFAULTS[network].tenor),
    pick(`VITE_EURC_${suffix}`, DEFAULTS[network].eurc),
    USDC,
  ].map((a) => a.toLowerCase())
}

export const isEmail = (v: unknown): v is string => typeof v === 'string' && v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)

const str = (v: unknown, max = 4096): v is string => typeof v === 'string' && v.length > 0 && v.length <= max

export type ExecuteRequest = { userToken: string; walletId: string; contractAddress: string; callData: `0x${string}`; network: CircleNetwork }

/** Validates a contract-call request before it reaches Circle. */
export function parseExecute(body: unknown, env: Record<string, string | undefined> = {}): { ok: true; value: ExecuteRequest } | { ok: false; error: string } {
  const b = (body ?? {}) as Record<string, unknown>
  if (!str(b.userToken)) return { ok: false, error: 'Missing userToken.' }
  if (!str(b.walletId, 100)) return { ok: false, error: 'Missing walletId.' }
  if (!isNetwork(b.network)) return { ok: false, error: 'Unknown network.' }
  if (typeof b.contractAddress !== 'string' || !ADDRESS.test(b.contractAddress)) return { ok: false, error: 'Bad contract address.' }
  if (typeof b.callData !== 'string' || !/^0x([0-9a-fA-F]{2}){4,}$/.test(b.callData) || b.callData.length > 20_000)
    return { ok: false, error: 'Bad call data.' }
  if (!allowedContracts(b.network, env).includes(b.contractAddress.toLowerCase()))
    return { ok: false, error: 'This wallet can only call the Antex, USDC and EURC contracts.' }
  return {
    ok: true,
    value: { userToken: b.userToken, walletId: b.walletId, contractAddress: b.contractAddress, callData: b.callData as `0x${string}`, network: b.network },
  }
}

/** Turns Circle API and SDK errors into messages a business user can act on. */
export function describeCircleError(err: unknown): { message: string; signedOut: boolean; cancelled: boolean } {
  const e = (err ?? {}) as { code?: number; message?: string; status?: number }
  const text = String(e.message ?? err).toLowerCase()
  if (e.status === 401 || e.code === 155104 || text.includes('token') && text.includes('expire'))
    return { message: 'Your sign-in expired. Sign in again with your email.', signedOut: true, cancelled: false }
  if (e.code === 155701 || e.code === 155706 || text.includes('cancel') || text.includes('closed'))
    return { message: 'You closed the Circle window. Nothing was sent.', signedOut: false, cancelled: true }
  if (text.includes('pin') && (text.includes('incorrect') || text.includes('invalid') || text.includes('locked')))
    return { message: 'The PIN was not accepted. Try again, or reset it from the Circle window.', signedOut: false, cancelled: false }
  if (text.includes('otp') || text.includes('verification code'))
    return { message: 'The email code was not accepted. Request a new code and try again.', signedOut: false, cancelled: false }
  return { message: e.message ?? 'The Circle wallet request failed.', signedOut: false, cancelled: false }
}

/** PIN-only users are identified by a random UUID kept on their device. */
export const isUserId = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)
