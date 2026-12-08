/** POST { email, deviceId } → device token for Circle's email one-time-code login. */
import { isEmail } from '../../src/lib/circle/policy.js'
import { circle, fail, json, readJson } from './_lib.js'

export async function POST(req: Request) {
  const b = await readJson(req)
  if (!isEmail(b.email)) return json({ error: 'Enter a valid email address.' }, 400)
  if (typeof b.deviceId !== 'string' || !b.deviceId) return json({ error: 'Missing deviceId.' }, 400)
  try {
    const r = await circle().createDeviceTokenForEmailLogin({ email: b.email, deviceId: b.deviceId })
    const d = r.data
    if (!d) return json({ error: 'No device token returned.' }, 502)
    return json({ deviceToken: d.deviceToken, deviceEncryptionKey: d.deviceEncryptionKey, otpToken: d.otpToken })
  } catch (e) {
    return fail(e)
  }
}
