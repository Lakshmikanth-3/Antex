/**
 * POST { userId } → { userToken, encryptionKey } for PIN-only sign-in (no email server needed).
 * The userId is a random UUID the browser keeps for this device. A token alone cannot move funds:
 * every transaction still needs the user's PIN in Circle's window.
 */
import { isUserId } from '../../src/lib/circle/policy.js'
import { circle, fail, json, readJson } from './_lib.js'

export async function POST(req: Request) {
  const b = await readJson(req)
  if (!isUserId(b.userId)) return json({ error: 'Bad userId.' }, 400)
  const c = circle()
  try {
    await c.createUser({ userId: b.userId })
  } catch (e) {
    const status = (e as { response?: { status?: number } }).response?.status
    if (status !== 409) return fail(e) // 409: user already exists, which is fine
  }
  try {
    const r = await c.createUserToken({ userId: b.userId })
    if (!r.data) return json({ error: 'No user token returned.' }, 502)
    return json({ userToken: r.data.userToken, encryptionKey: r.data.encryptionKey })
  } catch (e) {
    return fail(e)
  }
}
