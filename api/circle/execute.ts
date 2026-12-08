/** POST { userToken, walletId, contractAddress, callData, network } → challenge for the user to approve with their PIN. */
import { parseExecute } from '../../src/lib/circle/policy.js'
import { circle, env, fail, json, readJson } from './_lib.js'

export async function POST(req: Request) {
  const parsed = parseExecute(await readJson(req), env())
  if (!parsed.ok) return json({ error: parsed.error }, 400)
  const { userToken, walletId, contractAddress, callData } = parsed.value
  try {
    const r = await circle().createUserTransactionContractExecutionChallenge({
      userToken,
      walletId,
      contractAddress,
      callData,
      fee: { type: 'level', config: { feeLevel: 'MEDIUM' } },
    })
    return json({ challengeId: r.data?.challengeId })
  } catch (e) {
    return fail(e)
  }
}
