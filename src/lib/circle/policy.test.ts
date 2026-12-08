import { describe, expect, test } from 'bun:test'
import { allowedContracts, circleBlockchain, describeCircleError, isEmail, parseExecute } from './policy'

const TENOR_TESTNET = '0xfa9d0a455959c5fa6e57b4e3fdee9b062bacc3ee'
const ok = {
  userToken: 'tok',
  walletId: 'w-1',
  network: 'testnet',
  contractAddress: TENOR_TESTNET,
  callData: '0xa9059cbb' + '00'.repeat(64),
}

test('maps networks to Circle blockchain ids', () => {
  expect(circleBlockchain('mainnet')).toBe('ARC')
  expect(circleBlockchain('testnet')).toBe('ARC-TESTNET')
})

describe('allowedContracts', () => {
  test('defaults to Antex, EURC and USDC', () => {
    const list = allowedContracts('testnet')
    expect(list).toContain(TENOR_TESTNET)
    expect(list).toContain('0x3600000000000000000000000000000000000000')
    expect(list).toHaveLength(3)
  })
  test('env overrides, but only with a valid address', () => {
    const other = '0x1111111111111111111111111111111111111111'
    expect(allowedContracts('mainnet', { VITE_TENOR_ADDRESS_MAINNET: other })).toContain(other)
    expect(allowedContracts('mainnet', { VITE_TENOR_ADDRESS_MAINNET: 'nope' })).toContain('0x17e1835b6af8fadb2d581a4b3cee86c8796d4212')
  })
})

describe('parseExecute', () => {
  test('accepts a call to an allowed contract', () => {
    const r = parseExecute(ok)
    expect(r.ok).toBe(true)
  })
  test('accepts mixed-case addresses', () => {
    expect(parseExecute({ ...ok, contractAddress: TENOR_TESTNET.toUpperCase().replace('0X', '0x') }).ok).toBe(true)
  })
  test('refuses any other contract', () => {
    const r = parseExecute({ ...ok, contractAddress: '0x2222222222222222222222222222222222222222' })
    expect(r).toEqual({ ok: false, error: 'This wallet can only call the Antex, USDC and EURC contracts.' })
  })
  test('refuses the mainnet contract on testnet', () => {
    expect(parseExecute({ ...ok, contractAddress: '0x17e1835B6af8FaDB2D581a4b3CEE86c8796D4212' }).ok).toBe(false)
  })
  test('refuses bad input', () => {
    expect(parseExecute({ ...ok, callData: '0x12' }).ok).toBe(false)
    expect(parseExecute({ ...ok, callData: '0xabc' }).ok).toBe(false)
    expect(parseExecute({ ...ok, network: 'polygon' }).ok).toBe(false)
    expect(parseExecute({ ...ok, userToken: '' }).ok).toBe(false)
    expect(parseExecute(null).ok).toBe(false)
  })
})

test('isEmail', () => {
  expect(isEmail('owner@shop.eu')).toBe(true)
  expect(isEmail('not an email')).toBe(false)
  expect(isEmail(42)).toBe(false)
})

describe('describeCircleError', () => {
  test('expired session signs out', () => {
    expect(describeCircleError({ status: 401, message: 'Unauthorized' }).signedOut).toBe(true)
  })
  test('closing the window is a cancel', () => {
    expect(describeCircleError({ code: 155701, message: 'User canceled' }).cancelled).toBe(true)
  })
  test('wrong PIN and bad code get clear messages', () => {
    expect(describeCircleError(new Error('PIN code is incorrect')).message).toContain('PIN')
    expect(describeCircleError(new Error('Invalid OTP')).message).toContain('email code')
  })
})
