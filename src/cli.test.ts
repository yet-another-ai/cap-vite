import { describe, expect, it } from 'vitest'

import { parseCapViteCliArgs } from './cli'

describe('parseCapViteCliArgs', () => {
  it('splits vite args from cap run args for ios, android, and harmony', () => {
    expect(parseCapViteCliArgs(['--host', '0.0.0.0', '--port', '5173', '--', 'ios', '--target', 'iPhone 16 Pro'])).toEqual({
      capArgs: ['ios', '--target', 'iPhone 16 Pro'],
      viteArgs: ['--host', '0.0.0.0', '--port', '5173'],
    })

    expect(parseCapViteCliArgs(['--host', '0.0.0.0', '--', 'harmony', '--target', '127.0.0.1:5555'])).toEqual({
      capArgs: ['harmony', '--target', '127.0.0.1:5555'],
      viteArgs: ['--host', '0.0.0.0'],
    })
  })

  it('returns null for help output', () => {
    expect(parseCapViteCliArgs(['--help'])).toBeNull()
  })

  it('keeps cap run args untouched after double dashes', () => {
    expect(parseCapViteCliArgs(['--mode', 'release', '--', 'android', '--target', 'emulator-5554', '--flavor', 'release'])).toEqual({
      capArgs: ['android', '--target', 'emulator-5554', '--flavor', 'release'],
      viteArgs: ['--mode', 'release'],
    })
  })

  it('rejects invocations without the cap run separator', () => {
    expect(() => parseCapViteCliArgs(['ios', '--target', 'iPhone 16 Pro'])).toThrow(
      'cap-vite [vite args...] -- <ios|android|harmony> [cap run args...]',
    )
  })

  it('rejects invocations without a platform after the separator', () => {
    expect(() => parseCapViteCliArgs(['--host', '0.0.0.0', '--'])).toThrow(
      'cap-vite [vite args...] -- <ios|android|harmony> [cap run args...]',
    )
  })

  it('rejects unsupported platforms', () => {
    expect(() => parseCapViteCliArgs(['--host', '0.0.0.0', '--', 'web', '--target', 'chrome'])).toThrow(
      'cap-vite [vite args...] -- <ios|android|harmony> [cap run args...]',
    )
  })
})
