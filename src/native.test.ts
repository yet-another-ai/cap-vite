import { describe, expect, it, vi } from 'vitest'

import { hasCapacitorTargetArg, parseCapacitorPlatform, pickServerUrl, resolveCapBin, resolveCapRunArgs, shouldRestartForNativeChange } from './native'

describe('parseCapacitorPlatform', () => {
  it('accepts supported platforms', () => {
    expect(parseCapacitorPlatform('ios')).toBe('ios')
    expect(parseCapacitorPlatform('android')).toBe('android')
    expect(parseCapacitorPlatform('ohos')).toBe('ohos')
  })

  it('rejects unsupported platforms', () => {
    expect(parseCapacitorPlatform('web')).toBeNull()
    expect(parseCapacitorPlatform(undefined)).toBeNull()
  })
})

describe('resolveCapBin', () => {
  it('defaults to cap and respects CAP_VITE_CAP_BIN', () => {
    expect(resolveCapBin({})).toBe('cap')
    expect(resolveCapBin({ CAP_VITE_CAP_BIN: '  /custom/bin/cap  ' })).toBe('/custom/bin/cap')
  })
})

describe('pickServerUrl', () => {
  it('prefers network urls over local urls', () => {
    expect(pickServerUrl({
      resolvedUrls: {
        local: ['http://127.0.0.1:5173/'],
        network: ['http://192.168.1.10:5173/'],
      },
    } as any).toString()).toBe('http://192.168.1.10:5173/')
  })

  it('falls back to local urls when no network url exists', () => {
    expect(pickServerUrl({
      resolvedUrls: {
        local: ['http://127.0.0.1:5173/'],
      },
    } as any).toString()).toBe('http://127.0.0.1:5173/')
  })

  it('throws when vite did not expose any reachable url', () => {
    expect(() => pickServerUrl({
      resolvedUrls: {
        local: [],
        network: [],
      },
    } as any)).toThrow('Vite did not expose a reachable dev server URL.')
  })
})

describe('resolveCapRunArgs', () => {
  it('keeps an explicit --target argument untouched', async () => {
    await expect(resolveCapRunArgs(
      ['ohos', '--target', '127.0.0.1:5555'],
      { CAPACITOR_DEVICE_ID_OHOS: 'ignored-device' },
    )).resolves.toEqual(['ohos', '--target', '127.0.0.1:5555'])
  })

  it('injects --target from CAPACITOR_DEVICE_ID_ANDROID, CAPACITOR_DEVICE_ID_IOS, and CAPACITOR_DEVICE_ID_OHOS', async () => {
    await expect(resolveCapRunArgs(
      ['android', '--flavor', 'release'],
      { CAPACITOR_DEVICE_ID_ANDROID: 'emulator-5554' },
    )).resolves.toEqual(['android', '--target', 'emulator-5554', '--flavor', 'release'])

    await expect(resolveCapRunArgs(
      ['ios', '--scheme', 'AIRI'],
      { CAPACITOR_DEVICE_ID_IOS: 'iPhone 16 Pro' },
    )).resolves.toEqual(['ios', '--target', 'iPhone 16 Pro', '--scheme', 'AIRI'])

    await expect(resolveCapRunArgs(
      ['ohos'],
      { CAPACITOR_DEVICE_ID_OHOS: '127.0.0.1:5555' },
    )).resolves.toEqual(['ohos', '--target', '127.0.0.1:5555'])
  })

  it('does not use the other platform device id', async () => {
    const listTargets = vi.fn(async () => [
      { id: 'ohos-device' },
    ])

    await expect(resolveCapRunArgs(
      ['ohos'],
      { CAPACITOR_DEVICE_ID_ANDROID: 'emulator-5554' },
      listTargets,
    )).resolves.toEqual(['ohos', '--target', 'ohos-device'])
  })

  it('supports the --target=value form when checking existing args', async () => {
    expect(hasCapacitorTargetArg(['android', '--target=emulator-5554'])).toBe(true)
    await expect(resolveCapRunArgs(
      ['android', '--target=emulator-5554', '--flavor', 'release'],
      { CAPACITOR_DEVICE_ID_ANDROID: 'ignored-device' },
    )).resolves.toEqual(['android', '--target=emulator-5554', '--flavor', 'release'])
  })

  it('injects the first listed device when --target and platform device env are missing', async () => {
    const listTargets = vi.fn(async () => [
      { id: 'first-device' },
      { id: 'second-device' },
    ])

    await expect(resolveCapRunArgs(
      ['ohos'],
      {},
      listTargets,
    )).resolves.toEqual(['ohos', '--target', 'first-device'])
    expect(listTargets).toHaveBeenCalledWith('ohos')
  })

  it('throws when no default device target is available', async () => {
    const listTargets = vi.fn(async () => [])

    await expect(resolveCapRunArgs(
      ['ohos'],
      {},
      listTargets,
    )).rejects.toThrow('No ohos devices or simulators found.')
  })
})

describe('shouldRestartForNativeChange', () => {
  it('restarts for native source files inside the selected platform directory', () => {
    expect(shouldRestartForNativeChange('/repo/app/ios/App/AppDelegate.swift', 'ios', '/repo/app')).toBe(true)
    expect(shouldRestartForNativeChange('/repo/app/android/app/src/main/AndroidManifest.xml', 'android', '/repo/app')).toBe(true)
    expect(shouldRestartForNativeChange('/repo/app/ohos/entry/src/main/ets/entryability/EntryAbility.ets', 'ohos', '/repo/app')).toBe(true)
    expect(shouldRestartForNativeChange('/repo/app/ohos/entry/src/main/module.json5', 'ohos', '/repo/app')).toBe(true)
  })

  it('ignores web-side files and generated native output across platforms including ohos', () => {
    expect(shouldRestartForNativeChange('/repo/app/src/main.ts', 'ohos', '/repo/app')).toBe(false)
    expect(shouldRestartForNativeChange('/repo/app/ios/App/CapApp-SPM/Package.swift', 'ios', '/repo/app')).toBe(false)
    expect(shouldRestartForNativeChange('/repo/app/android/app/src/main/assets/public/index.html', 'android', '/repo/app')).toBe(false)
    expect(shouldRestartForNativeChange('/repo/app/ohos/entry/src/main/resources/rawfile/public/index.html', 'ohos', '/repo/app')).toBe(false)
    expect(shouldRestartForNativeChange('/repo/app/ohos/entry/src/main/resources/rawfile/capacitor.config.json', 'ohos', '/repo/app')).toBe(false)
    expect(shouldRestartForNativeChange('/repo/app/ohos/entry/src/main/ets/capacitor/GeneratedPlugins.ets', 'ohos', '/repo/app')).toBe(false)
    expect(shouldRestartForNativeChange('/repo/app/ohos/entry/oh-package.json5', 'ohos', '/repo/app')).toBe(false)
    expect(shouldRestartForNativeChange('/repo/app/ohos/oh_modules/@ohos/hypium/index.ets', 'ohos', '/repo/app')).toBe(false)
    expect(shouldRestartForNativeChange('/repo/app/ohos/.hvigor/cache/build.json5', 'ohos', '/repo/app')).toBe(false)
    expect(shouldRestartForNativeChange('/repo/app/ohos/oh-package-lock.json5', 'ohos', '/repo/app')).toBe(false)
  })
})
