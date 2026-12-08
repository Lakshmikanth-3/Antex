/** POST { userToken, challengeId } → { state, txHash } of the transaction a completed challenge created. */
import { circle, fail, json, readJson } from './_lib.js'

export async function POST(req: Request) {
  const b = await readJson(req)
  if (typeof b.userToken !== 'string' || typeof b.challengeId !== 'string') return json({ error: 'Missing userToken or challengeId.' }, 400)
  try {
    const c = circle()
    const ch = await c.getUserChallenge({ userToken: b.userToken, challengeId: b.challengeId })
    const challenge = ch.data?.challenge
    const txId = challenge?.correlationIds?.[0]
    if (!txId) return json({ state: challenge?.status ?? 'PENDING' })
    const t = await c.getTransaction({ userToken: b.userToken, id: txId })
    const tx = t.data?.transaction
    return json({ state: tx?.state ?? 'PENDING', txHash: tx?.txHash, errorReason: tx?.errorReason })
  } catch (e) {
    return fail(e)
  }
}
