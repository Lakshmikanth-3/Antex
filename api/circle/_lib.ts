/**
 * Shared helpers for the Circle user-controlled wallet endpoints. Files starting with `_` are not routes on Vercel.
 * CIRCLE_API_KEY is a server-only secret (Vercel project env, or .env.local for `bun run dev`); it never reaches the browser.
 */
import { initiateUserControlledWalletsClient, type CircleUserControlledWalletsClient } from '@circle-fin/user-controlled-wallets'
import { describeCircleError } from '../../src/lib/circle/policy.js'

let client: CircleUserControlledWalletsClient | undefined

export function circle(): CircleUserControlledWalletsClient {
  const apiKey = process.env.CIRCLE_API_KEY
  if (!apiKey) throw Object.assign(new Error('Circle wallets are not configured on this server (CIRCLE_API_KEY is missing).'), { status: 503 })
  client ??= initiateUserControlledWalletsClient({ apiKey })
  return client
}

export const env = () => process.env as Record<string, string | undefined>

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  try {
    const b: unknown = await req.json()
    return b && typeof b === 'object' ? (b as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

/** Maps a thrown SDK/axios error to a JSON response without leaking internals. */
export function fail(e: unknown): Response {
  const ax = e as { status?: number; response?: { status?: number; data?: { code?: number; message?: string } } }
  const status = ax.status ?? ax.response?.status ?? 500
  const code = ax.response?.data?.code
  const message = ax.response?.data?.message ?? (e instanceof Error ? e.message : 'Request failed')
  const d = describeCircleError({ status, code, message })
  return json({ error: d.message, code, signedOut: d.signedOut }, status >= 400 && status < 600 ? status : 500)
}
