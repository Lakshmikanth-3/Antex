/**
 * POST { userToken, network } → the user's Arc wallet, or a challenge to create it.
 * New users get a PIN-setup challenge that also creates the wallet; users who already have a PIN get a create-wallet challenge.
 * Accounts are EOAs: on Arc gas is paid in USDC, and smart-account batches are not used by Antex.
 */
import { circleBlockchain, isNetwork } from '../../src/lib/circle/policy.js'
import { circle, fail, json, readJson } from './_lib.js'

export async function POST(req: Request) {
  const b = await readJson(req)
  if (typeof b.userToken !== 'string' || !b.userToken) return json({ error: 'Missing userToken.' }, 400)
  if (!isNetwork(b.network)) return json({ error: 'Unknown network.' }, 400)
  const userToken = b.userToken
  const blockchain = circleBlockchain(b.network)
  try {
    const c = circle()
    const list = await c.listWallets({ userToken, blockchain })
    const wallet = list.data?.wallets?.find((w) => w.state === 'LIVE')
    if (wallet) return json({ wallet: { id: wallet.id, address: wallet.address } })

    const status = await c.getUserStatus({ userToken })
    const hasPin = status.data?.pinStatus === 'ENABLED'
    const r = hasPin
      ? await c.createWallet({ userToken, blockchains: [blockchain], accountType: 'EOA' })
      : await c.createUserPinWithWallets({ userToken, blockchains: [blockchain], accountType: 'EOA' })
    return json({ challengeId: r.data?.challengeId })
  } catch (e) {
    return fail(e)
  }
}
