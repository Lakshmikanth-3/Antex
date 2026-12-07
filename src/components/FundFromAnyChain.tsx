import { useState } from 'react'
import { Check, ExternalLink } from 'lucide-react'
import { clsx } from 'clsx'
import { useAccount } from 'wagmi'
import { useQueryClient } from '@tanstack/react-query'
import type { BridgeResult } from '@circle-fin/app-kit'
import type { EIP1193Provider } from 'viem'
import { useNet, useWallet } from '@/hooks/network'
import { useBalances } from '@/hooks/data'
import { fmtToken } from '@/lib/math'
import {
  SOURCE_CHAINS,
  describeBridgeError,
  fundMarginFromChain,
  resumeFunding,
  validateAmount,
  type BridgeStage,
  type SourceChain,
} from '@/lib/circle/fundMargin'
import { Button, Card, CopyButton, Field, Notice, inputClass } from './ui'

const LINKS = [
  { href: 'https://developers.circle.com/cctp', label: 'About CCTP' },
  { href: 'https://developers.circle.com/gateway', label: 'About Gateway' },
] as const

const linkClass =
  'inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-line-strong/40 bg-surface px-3 text-sm font-semibold text-ink transition hover:bg-surface-muted'

const STAGES: { key: Exclude<BridgeStage, 'done'>; label: string }[] = [
  { key: 'approve', label: 'Approve USDC' },
  { key: 'burn', label: 'Burn on source chain' },
  { key: 'attestation', label: 'Circle attestation' },
  { key: 'mint', label: 'Mint on Arc' },
]

/**
 * Brings the user's own USDC from another chain to their wallet on Arc with Circle App Kit (CCTP v2),
 * then shows what the wallet holds on Arc, ready for a margin deposit.
 */
export function FundFromAnyChain({ className }: { className?: string }) {
  const { net } = useNet()
  const { address, kind } = useWallet()
  const circleWallet = kind === 'circle'
  const { connector } = useAccount()
  const bal = useBalances(address)
  const qc = useQueryClient()
  const value = (v: bigint | undefined) => (address && v !== undefined ? fmtToken(v) : '–')

  const sources = SOURCE_CHAINS[net.isMainnet ? 'mainnet' : 'testnet']
  const [open, setOpen] = useState(false)
  const [source, setSource] = useState<SourceChain['id']>(sources[0].id)
  const [amount, setAmount] = useState('')
  const [busy, setBusy] = useState(false)
  const [stage, setStage] = useState<BridgeStage | undefined>()
  const [hashes, setHashes] = useState<Partial<Record<BridgeStage, string>>>({})
  const [error, setError] = useState<{ message: string; retryable: boolean } | undefined>()
  const [result, setResult] = useState<BridgeResult | undefined>()

  const amountError = amount ? validateAmount(amount) : undefined
  const onStage = (s: BridgeStage, txHash?: string) => {
    setStage(s)
    if (txHash) setHashes((h) => ({ ...h, [s]: txHash }))
  }

  const run = async (resume: boolean) => {
    if (!connector) return
    setBusy(true)
    setError(undefined)
    try {
      const provider = (await connector.getProvider()) as EIP1193Provider
      const r =
        resume && result
          ? await resumeFunding(result, provider, onStage)
          : await fundMarginFromChain({ provider, source, isMainnet: net.isMainnet, amount, onStage })
      setResult(r)
      if (r.state !== 'success') {
        const failed = r.steps.find((s) => s.state === 'error')
        setError(describeBridgeError(failed?.data ?? new Error(`${failed?.name ?? 'A step'} did not complete.`)))
      } else {
        await qc.invalidateQueries()
      }
    } catch (e) {
      setError(describeBridgeError(e))
    } finally {
      setBusy(false)
    }
  }

  const reset = () => {
    setStage(undefined)
    setHashes({})
    setError(undefined)
    setResult(undefined)
  }

  const done = stage === 'done'
  const stageIndex = stage ? (done ? STAGES.length : STAGES.findIndex((s) => s.key === stage)) : -1
  const sourceLabel = sources.find((s) => s.id === source)?.label ?? source
  const explorerFor = (key: BridgeStage) => result?.steps.find((s) => s.name.toLowerCase().includes(key))?.explorerUrl

  return (
    <Card className={className}>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div className="min-w-0">
          <div className="display text-base font-semibold text-ink">Fund from any chain</div>
          <p className="mt-0.5 text-sm text-muted">
            Have USDC on another chain? Bridge it to your wallet on {net.label} with Circle CCTP, signed in your own wallet.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {circleWallet && address ? (
              <CopyButton text={address} label="Copy my Arc address" />
            ) : (
              <Button variant="primary" onClick={() => setOpen((o) => !o)} disabled={!address} aria-expanded={open}>
                {open ? 'Hide bridge' : 'Bridge USDC to Arc'}
              </Button>
            )}
            {LINKS.map((l) => (
              <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" className={linkClass}>
                {l.label}
                <ExternalLink className="h-3.5 w-3.5" aria-hidden />
              </a>
            ))}
            {!net.isMainnet ? (
              <a href="https://faucet.circle.com" target="_blank" rel="noopener noreferrer" className={linkClass}>
                Testnet faucet
                <ExternalLink className="h-3.5 w-3.5" aria-hidden />
              </a>
            ) : null}
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-4 text-sm sm:text-right">
          <div>
            <dt className="label">USDC on Arc</dt>
            <dd className="num mt-1 font-semibold">{value(bal.data?.walletUsdc)}</dd>
          </div>
          <div>
            <dt className="label">EURC on Arc</dt>
            <dd className="num mt-1 font-semibold">{value(bal.data?.walletEurc)}</dd>
          </div>
        </dl>
      </div>

      {circleWallet && address ? (
        <p className="mt-3 text-sm text-muted">
          Your Circle Wallet address on {net.label} is <span className="num break-all text-ink">{address}</span>. Send USDC to it on Arc (for example from an exchange or another wallet).
        </p>
      ) : null}

      {open && address && !circleWallet ? (
        <div className="mt-4 space-y-4 border-t border-line pt-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="From chain">
              <select
                className={inputClass}
                value={source}
                disabled={busy || !!stage}
                onChange={(e) => setSource(e.target.value as SourceChain['id'])}
              >
                {sources.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Amount (USDC)" hint={amountError}>
              <input
                className={inputClass}
                inputMode="decimal"
                placeholder="10.00"
                value={amount}
                disabled={busy || !!stage}
                onChange={(e) => setAmount(e.target.value)}
              />
            </Field>
          </div>

          {stage ? (
            <ol className="grid gap-2 sm:grid-cols-4" aria-label="Bridge progress">
              {STAGES.map((s, i) => {
                const state = i < stageIndex ? 'done' : i === stageIndex ? (error ? 'error' : 'active') : 'todo'
                const url = explorerFor(s.key)
                return (
                  <li
                    key={s.key}
                    className={clsx(
                      'rounded-xl border px-3 py-2 text-sm',
                      state === 'done' && 'border-success/30 bg-success/5',
                      state === 'active' && 'border-accent/40 bg-accent/5',
                      state === 'error' && 'border-danger/40 bg-danger/5',
                      state === 'todo' && 'border-line text-muted',
                    )}
                  >
                    <span className="flex items-center gap-1.5 font-semibold">
                      {state === 'done' ? <Check className="h-3.5 w-3.5" aria-hidden /> : null}
                      {s.label}
                    </span>
                    {url ? (
                      <a href={url} target="_blank" rel="noopener noreferrer" className="mt-0.5 inline-flex items-center gap-1 text-xs underline">
                        View tx <ExternalLink className="h-3 w-3" aria-hidden />
                      </a>
                    ) : hashes[s.key] ? (
                      <span className="num mt-0.5 block truncate text-xs text-muted">{hashes[s.key]}</span>
                    ) : null}
                  </li>
                )
              })}
            </ol>
          ) : null}

          {error ? (
            <Notice tone="bad" title="Transfer stopped">
              {error.message}
            </Notice>
          ) : null}
          {done ? (
            <Notice tone="info" title="USDC is on Arc">
              {result?.amount} USDC arrived in your wallet on {net.label}. Switch your wallet back to {net.label} if asked, then deposit margin.
            </Notice>
          ) : null}

          <div className="flex flex-wrap gap-2">
            {!stage ? (
              <Button variant="primary" loading={busy} disabled={!amount || !!amountError} onClick={() => run(false)}>
                Bridge {amount || '0'} USDC from {sourceLabel}
              </Button>
            ) : null}
            {error?.retryable && result ? (
              <Button variant="primary" loading={busy} onClick={() => run(true)}>
                Resume transfer
              </Button>
            ) : null}
            {(done || (error && !busy)) ? (
              <Button variant="secondary" onClick={reset}>
                {done ? 'Bridge more' : 'Start over'}
              </Button>
            ) : null}
          </div>
          <p className="text-xs text-muted">
            Your wallet will ask to switch to {sourceLabel} and sign an approval and a burn there, and you pay that chain&apos;s gas. Circle then attests the
            burn and USDC is minted to the same address on Arc.
          </p>
        </div>
      ) : null}
    </Card>
  )
}
