import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { ConnectKitButton } from 'connectkit'
import { useAccount, useConnect, useConnectors } from 'wagmi'
import { useNet } from '@/hooks/network'
import { circleLoginMode, circleWalletsEnabled, ensureWallet, signInWithEmail, signInWithPin, signOutCircle, useCircleSession } from '@/lib/circle/userWallet'

/** Circle Wallets on Arc Mainnet need a LIVE Circle API key on the server; set VITE_CIRCLE_MAINNET=true once it is in place. */
const circleOnMainnet = (import.meta.env as Record<string, string | undefined>).VITE_CIRCLE_MAINNET === 'true'
import { describeCircleError, isEmail } from '@/lib/circle/policy'
import { shortAddr } from '@/lib/math'
import { Button, inputClass } from './ui'

const isMetaMask = (c: { id: string; name: string }) => c.id === 'io.metamask' || c.id === 'io.metamask.flask' || /^metamask/i.test(c.name)

/**
 * Connect button that chooses the wallet by EIP-6963, so one installed wallet cannot intercept another's requests.
 * MetaMask is listed first and marked recommended. Once connected, ConnectKit's account menu takes over.
 */
export function WalletButton({ className }: { className?: string }) {
  const { isConnected } = useAccount()
  const { net } = useNet()
  const circle = useCircleSession()
  const [open, setOpen] = useState(false)
  if (circle) return <CircleAccount onSetup={() => void ensureWallet(net.key)} />
  if (isConnected) return <ConnectKitButton showBalance={false} />
  return (
    <>
      <Button variant="primary" className={className} onClick={() => setOpen(true)}>
        Connect wallet
      </Button>
      {/* Portal: the header uses backdrop blur, which would clip a fixed overlay rendered inside it. */}
      {open ? createPortal(<WalletChooser onClose={() => setOpen(false)} />, document.body) : null}
    </>
  )
}

function WalletChooser({ onClose }: { onClose: () => void }) {
  const { net } = useNet()
  const connectors = useConnectors()
  const { connectAsync, isPending, error, variables } = useConnect()
  const [message, setMessage] = useState<string>()

  // Wallets announced through EIP-6963 each have their own id. The generic `injected` entry reads window.ethereum, which any
  // wallet may have taken over, so it is only offered when nothing announced itself.
  const wallets = useMemo(() => {
    const announced = connectors.filter((c) => c.id !== 'injected')
    const list = announced.length > 0 ? announced : connectors.filter((c) => c.id === 'injected')
    return [...list].sort((a, b) => Number(isMetaMask(b)) - Number(isMetaMask(a)))
  }, [connectors])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const pick = async (connector: (typeof wallets)[number]) => {
    setMessage(undefined)
    try {
      await connectAsync({ connector })
      onClose()
    } catch (e) {
      const msg = e instanceof Error ? e.message : ''
      setMessage(
        /already pending|-32002/i.test(msg)
          ? 'Your wallet already has a connection request waiting. Open the wallet extension from the browser toolbar and approve or reject it.'
          : /rejected|denied/i.test(msg)
            ? 'Connection cancelled in the wallet.'
            : 'Could not connect. Unlock the wallet and try again.',
      )
    }
  }

  const multiple = wallets.length > 1
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/40 p-4 sm:items-center" role="presentation" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="wallet-chooser-title"
        className="w-full max-w-sm rounded-2xl border border-line bg-surface p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="wallet-chooser-title" className="display text-lg font-semibold text-ink">
          Choose a wallet
        </h2>
        <p className="mt-1 text-sm text-muted">
          {multiple ? 'You have more than one wallet installed. Pick the one you want to use here.' : 'Connect the wallet you want to use here.'}
        </p>
        <ul className="mt-4 space-y-2">
          {wallets.length === 0 ? <li className="text-sm text-muted">No browser wallet found. Install MetaMask, then reload.</li> : null}
          {wallets.map((c) => (
            <li key={c.uid}>
              <button
                type="button"
                disabled={isPending}
                onClick={() => void pick(c)}
                className="flex min-h-[48px] w-full items-center gap-3 rounded-xl border border-line px-3 text-left transition hover:bg-surface-muted disabled:opacity-60"
              >
                {c.icon ? <img src={c.icon} alt="" className="h-7 w-7 rounded-md" /> : <span className="h-7 w-7 rounded-md bg-surface-muted" aria-hidden />}
                <span className="flex-1 font-semibold text-ink">{c.id === 'injected' ? 'Browser wallet' : c.name}</span>
                {isMetaMask(c) ? <span className="rounded-full bg-success/10 px-2 py-0.5 text-xs font-semibold text-success">Recommended</span> : null}
                {isPending && variables?.connector === c ? <span className="text-xs text-muted">Check your wallet…</span> : null}
              </button>
            </li>
          ))}
        </ul>
        {circleWalletsEnabled && (!net.isMainnet || circleOnMainnet) ? (
          circleLoginMode === 'email' ? <EmailSignIn onDone={onClose} /> : <PinSignIn onDone={onClose} />
        ) : circleWalletsEnabled ? (
          <p className="mt-4 border-t border-line pt-4 text-sm text-muted">No wallet? Switch to Testnet at the top to create a free Circle Wallet and try Antex.</p>
        ) : null}
        {message || error ? (
          <p className="mt-3 text-sm text-danger" role="alert">
            {message ?? 'Could not connect.'}
          </p>
        ) : null}
        <div className="mt-4 flex justify-end">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </div>
    </div>
  )
}

/** Signed in with a Circle wallet: shows the address, or a button to set up the wallet on this network. */
function CircleAccount({ onSetup }: { onSetup: () => void }) {
  const { net } = useNet()
  const circle = useCircleSession()
  if (!circle) return null
  const here = circle.address && circle.network === net.key
  return (
    <div className="flex items-center gap-2">
      {here ? (
        <span className="num rounded-xl border border-line px-3 py-2 text-sm font-semibold text-ink" title={circle.email ? `Circle Wallet for ${circle.email}` : 'Circle Wallet'}>
          {shortAddr(circle.address!)} <span className="font-normal text-muted">· Circle</span>
        </span>
      ) : (
        <Button variant="primary" onClick={onSetup}>
          Set up wallet on {net.label}
        </Button>
      )}
      <Button variant="ghost" onClick={signOutCircle}>
        Sign out
      </Button>
    </div>
  )
}

/** No browser wallet needed: email one-time code, then a PIN, in Circle's own window. */
function EmailSignIn({ onDone }: { onDone: () => void }) {
  const { net } = useNet()
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const submit = async () => {
    if (!isEmail(email)) return setError('Enter a valid email address.')
    setBusy(true)
    setError(undefined)
    try {
      await signInWithEmail(email, net.key)
      onDone()
    } catch (e) {
      const d = describeCircleError(e)
      if (!d.cancelled) setError(d.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="mt-4 border-t border-line pt-4">
      <div className="font-semibold text-ink">No wallet? Use your email</div>
      <p className="mt-1 text-sm text-muted">
        Circle creates a wallet for you on {net.label}. You confirm each transaction with a PIN only you know; Antex never holds your keys.
      </p>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <input
          type="email"
          autoComplete="email"
          className={inputClass}
          placeholder="you@business.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-label="Email address"
        />
        <Button variant="secondary" type="submit" loading={busy}>
          Continue
        </Button>
      </form>
      {error ? (
        <p className="mt-2 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}

/** No wallet and no email needed: Circle creates a wallet protected by a PIN, set in Circle's own window. */
function PinSignIn({ onDone }: { onDone: () => void }) {
  const { net } = useNet()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const go = async () => {
    setBusy(true)
    setError(undefined)
    try {
      await signInWithPin(net.key)
      onDone()
    } catch (e) {
      const d = describeCircleError(e)
      if (!d.cancelled) setError(d.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="mt-4 border-t border-line pt-4">
      <div className="font-semibold text-ink">No wallet? Create one with Circle</div>
      <p className="mt-1 text-sm text-muted">
        Circle creates a wallet for you on {net.label}, protected by a PIN only you know. You approve each transaction with it; Antex never holds your keys. The
        wallet is tied to this browser, and Circle's security questions let you recover it.
      </p>
      <Button variant="secondary" className="mt-3 w-full" loading={busy} onClick={go}>
        Create or open my Circle Wallet
      </Button>
      {error ? (
        <p className="mt-2 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
