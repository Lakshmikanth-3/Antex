import { describe, expect, test } from 'bun:test'
import { SOURCE_CHAINS, arcChainId, describeBridgeError, stageFromEvent, validateAmount } from './fundMargin'

describe('validateAmount', () => {
  test('accepts USDC amounts up to 6 decimals', () => {
    expect(validateAmount('10')).toBeUndefined()
    expect(validateAmount('0.000001')).toBeUndefined()
  })
  test('rejects bad input', () => {
    expect(validateAmount('')).not.toBeUndefined()
    expect(validateAmount('abc')).not.toBeUndefined()
    expect(validateAmount('1.0000001')).not.toBeUndefined()
    expect(validateAmount('0')).toBe('Enter an amount above zero.')
  })
  test('checks the source balance', () => {
    expect(validateAmount('5', 4.99)).toBe('Not enough USDC on the source chain.')
    expect(validateAmount('5', 5)).toBeUndefined()
  })
})

describe('stageFromEvent', () => {
  test('maps App Kit events to stages', () => {
    expect(stageFromEvent('bridge.approve')).toBe('approve')
    expect(stageFromEvent('bridge.burn')).toBe('burn')
    expect(stageFromEvent('cctp.v2.fetchAttestation')).toBe('attestation')
    expect(stageFromEvent('bridge.mint')).toBe('mint')
    expect(stageFromEvent('something.else')).toBeUndefined()
  })
})

describe('describeBridgeError', () => {
  test('wallet rejection is not retryable', () => {
    const e = Object.assign(new Error('User rejected the request.'), { code: 4001 })
    expect(describeBridgeError(e)).toEqual({ message: 'You cancelled the request in your wallet. Nothing was sent.', retryable: false })
  })
  test('insufficient balance and gas', () => {
    expect(describeBridgeError(new Error('transfer amount exceeds balance')).message).toBe('Not enough USDC on the source chain.')
    expect(describeBridgeError(new Error('insufficient funds for gas * price + value')).message).toContain('native gas')
  })
  test('pending attestation can be resumed', () => {
    const r = describeBridgeError(new Error('Attestation not ready'))
    expect(r.retryable).toBe(true)
    expect(r.message).toContain('Retry')
  })
  test('wrong network', () => {
    expect(describeBridgeError(new Error('Chain mismatch: expected 8453')).message).toContain('different network')
  })
})

test('Arc destination and source lists per network', () => {
  expect(arcChainId(true)).toBe('Arc')
  expect(arcChainId(false)).toBe('Arc_Testnet')
  expect(SOURCE_CHAINS.mainnet.some((c) => c.id.includes('Sepolia'))).toBe(false)
  expect(SOURCE_CHAINS.testnet.every((c) => c.id !== 'Ethereum')).toBe(true)
})
