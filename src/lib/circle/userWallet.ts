/**
 * Circle user-controlled wallets in the browser: sign in with an email code, get (or create) the user's Arc wallet,
 * and send contract calls that the user approves with their PIN in Circle's own window.
 *
 * Non-custodial: the wallet key is protected by the user's PIN inside Circle's secure frame. Antex's server only
 * creates challenges (with the API key) and can only target the Antex, USDC and EURC contracts (see policy.ts).
 */
import { useSyncExternalStore } from 'react'
import type { Address, Hex } from 'viem'
import type { W3SSdk } from '@circle-fin/w3s-pw-web-sdk'
import type { CircleNetwork } from './policy'

export type CircleSession = {
  email: string
  userToken: string
  encryptionKey: string
  network: CircleNetwork
  walletId?: string
  address?: Address
  /** Circle user tokens last about an hour. */
  expiresAt: number
}

const APP_ID = (import.meta.env as Record<string, string | undefined>).VITE_CIRCLE_APP_ID
export const circleWalletsEnabled = !!APP_ID
/** 'pin' (default) needs no email server; 'email' needs SMTP configured in the Circle console. */
export const circleLoginMode: 'pin' | 'email' = (import.meta.env as Record<string, string | undefined>).VITE_CIRCLE_LOGIN === 'email' ? 'email' : 'pin'

// ---- session store (sessionStorage: gone when the tab closes) ----
const KEY = 'antex.circleSession'
const listeners = new Set<() => void>()
let session: CircleSession | undefined = load()

function load(): CircleSession | undefined {
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as CircleSession | null
    return s && s.expiresAt > Date.now() ? s : undefined
  } catch {
    return undefined
  }
}
function save(next: CircleSession | undefined) {
  session = next
  if (next) sessionStorage.setItem(KEY, JSON.stringify(next))
  else sessionStorage.removeItem(KEY)
  listeners.forEach((l) => l())
}
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
export const getCircleSession = () => (session && session.expiresAt > Date.now() ? session : undefined)
export const useCircleSession = () => useSyncExternalStore(subscribe, getCircleSession, () => undefined)
export const signOutCircle = () => save(undefined)

// ---- SDK and server ----
let sdkPromise: Promise<W3SSdk> | undefined
function sdk(): Promise<W3SSdk> {
  if (!APP_ID) return Promise.reject(new Error('Circle wallets are not configured (VITE_CIRCLE_APP_ID is missing).'))
  sdkPromise ??= import('@circle-fin/w3s-pw-web-sdk').then(({ W3SSdk }) => new W3SSdk({ appSettings: { appId: APP_ID } }))
  return sdkPromise
}

export class CircleApiError extends Error {
  constructor(message: string, readonly signedOut: boolean) {
    super(message)
  }
}

async function api<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`/api/circle/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  const data = (await res.json().catch(() => ({}))) as T & { error?: string; signedOut?: boolean }
  if (!res.ok) {
    if (data.signedOut) signOutCircle()
    throw new CircleApiError(data.error ?? `Circle request failed (${res.status}).`, !!data.signedOut)
  }
  return data
}

/** Opens Circle's window for a challenge (PIN setup, wallet creation or a transaction) and resolves when the user finishes it. */
async function runChallenge(challengeId: string): Promise<void> {
  const s = await sdk()
  await new Promise<void>((resolve, reject) => {
    s.execute(challengeId, (error) => {
      if (error) reject(Object.assign(new Error(error.message ?? 'Circle challenge failed.'), { code: error.code }))
      else resolve()
    })
  })
}

// ---- sign in ----
const USER_KEY = 'antex.circleUserId'

/**
 * PIN-only sign-in: this device keeps a random Circle user id. First time, Circle asks the user to set a PIN and
 * security questions (for recovery), and creates the wallet. No email or password is involved.
 */
export async function signInWithPin(network: CircleNetwork): Promise<CircleSession> {
  let userId = localStorage.getItem(USER_KEY)
  if (!userId) {
    userId = crypto.randomUUID()
    localStorage.setItem(USER_KEY, userId)
  }
  const login = await api<{ userToken: string; encryptionKey: string }>('session', { userId })
  ;(await sdk()).setAuthentication(login)
  save({ email: '', ...login, network, expiresAt: Date.now() + 55 * 60_000 })
  return ensureWallet(network)
}

/** Step 1: emails a one-time code. Step 2 happens in Circle's window (`verifyOtp`), then the wallet is loaded or created. */
export async function signInWithEmail(email: string, network: CircleNetwork): Promise<CircleSession> {
  const s = await sdk()
  const deviceId = await s.getDeviceId()
  const t = await api<{ deviceToken: string; deviceEncryptionKey: string; otpToken: string }>('device-token', { email, deviceId })
  const login = await new Promise<{ userToken: string; encryptionKey: string }>((resolve, reject) => {
    s.updateConfigs(
      { appSettings: { appId: APP_ID! }, loginConfigs: { deviceToken: t.deviceToken, deviceEncryptionKey: t.deviceEncryptionKey, otpToken: t.otpToken } },
      (error, result) => {
        if (error || !result) reject(Object.assign(new Error(error?.message ?? 'Email sign-in failed.'), { code: error?.code }))
        else resolve({ userToken: result.userToken, encryptionKey: result.encryptionKey })
      },
    )
    s.verifyOtp()
  })
  s.setAuthentication(login)
  save({ email, ...login, network, expiresAt: Date.now() + 55 * 60_000 })
  return ensureWallet(network)
}

/** Loads the user's wallet on `network`, creating it (with PIN setup for new users) when there is none. */
export async function ensureWallet(network: CircleNetwork): Promise<CircleSession> {
  const cur = getCircleSession()
  if (!cur) throw new CircleApiError('Sign in with your email first.', true)
  const s = await sdk()
  s.setAuthentication({ userToken: cur.userToken, encryptionKey: cur.encryptionKey })
  for (let attempt = 0; attempt < 15; attempt++) {
    const r = await api<{ wallet?: { id: string; address: string }; challengeId?: string }>('wallet', { userToken: cur.userToken, network })
    if (r.wallet) {
      const next = { ...cur, network, walletId: r.wallet.id, address: r.wallet.address as Address }
      save(next)
      return next
    }
    if (r.challengeId && attempt === 0) await runChallenge(r.challengeId)
    else await new Promise((ok) => setTimeout(ok, 2000)) // wallet is being created
  }
  throw new Error('The wallet is still being created. Try again in a minute.')
}

// ---- transactions ----
/** Sends one contract call from the Circle wallet: the user approves it with their PIN; resolves with the onchain hash. */
export async function sendCircleCall(call: { to: Address; data: Hex }): Promise<Hex> {
  const cur = getCircleSession()
  if (!cur?.walletId) throw new CircleApiError('Sign in with your email first.', true)
  const { challengeId } = await api<{ challengeId: string }>('execute', {
    userToken: cur.userToken,
    walletId: cur.walletId,
    contractAddress: call.to,
    callData: call.data,
    network: cur.network,
  })
  const s = await sdk()
  s.setAuthentication({ userToken: cur.userToken, encryptionKey: cur.encryptionKey })
  await runChallenge(challengeId)
  const deadline = Date.now() + 120_000
  while (Date.now() < deadline) {
    const t = await api<{ state: string; txHash?: string; errorReason?: string }>('tx', { userToken: cur.userToken, challengeId })
    if (t.txHash) return t.txHash as Hex
    if (t.state === 'FAILED' || t.state === 'DENIED' || t.state === 'CANCELLED')
      throw new Error(`Circle did not send the transaction (${t.errorReason ?? t.state}).`)
    await new Promise((ok) => setTimeout(ok, 1500))
  }
  throw new Error('Circle accepted the transaction but it has not been broadcast yet. Check My trades in a minute before trying again.')
}
