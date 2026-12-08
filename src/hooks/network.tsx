import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { createPublicClient, http, type PublicClient } from 'viem'
import { useAccount } from 'wagmi'
import { useCircleSession } from '@/lib/circle/userWallet'
import { NETWORKS, defaultNetwork, type NetworkCfg, type NetworkKey } from '@/lib/networks'

interface NetCtx {
  net: NetworkCfg
  setKey: (k: NetworkKey) => void
  client: PublicClient
}

const Ctx = createContext<NetCtx | undefined>(undefined)

const clients: Partial<Record<NetworkKey, PublicClient>> = {}

function clientFor(net: NetworkCfg): PublicClient {
  let c = clients[net.key]
  if (!c) {
    c = createPublicClient({ chain: net.chain, transport: http(net.rpcUrl) })
    clients[net.key] = c
  }
  return c
}

export function NetworkProvider({ children }: { children: ReactNode }) {
  const [key, setKeyState] = useState<NetworkKey>(defaultNetwork)
  const setKey = useCallback((k: NetworkKey) => {
    localStorage.setItem('tenor.network', k)
    setKeyState(k)
  }, [])
  const value = useMemo<NetCtx>(() => {
    const net = NETWORKS[key]
    return { net, setKey, client: clientFor(net) }
  }, [key, setKey])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useNet(): NetCtx {
  const v = useContext(Ctx)
  if (!v) throw new Error('useNet outside NetworkProvider')
  return v
}

/** Wallet state relative to the selected network. */
/** The active wallet: a Circle wallet signed in for this network takes precedence over a browser wallet. */
export function useWallet() {
  const { net } = useNet()
  const { address, chainId, isConnected } = useAccount()
  const circle = useCircleSession()
  if (circle?.address && circle.network === net.key)
    return { address: circle.address, isConnected: true, walletChainId: net.chainId, wrongNetwork: false, kind: 'circle' as const }
  return {
    kind: 'browser' as const,
    address,
    isConnected,
    walletChainId: chainId,
    wrongNetwork: isConnected && chainId !== net.chainId,
  }
}
