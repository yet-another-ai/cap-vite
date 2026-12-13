import type { ViteDevServer } from 'vite'

import process from 'node:process'

import { basename, extname, relative, resolve, sep } from 'node:path'

import { x } from 'tinyexec'

export type CapacitorPlatform = 'android' | 'ios' | 'harmony'

interface CapacitorTarget {
  id?: string
}

type ListCapacitorTargets = (platform: CapacitorPlatform) => Promise<readonly CapacitorTarget[]>

const nativeExtensionsByPlatform: Record<CapacitorPlatform, Set<string>> = {
  ios: new Set([
    '.entitlements',
    '.h',
    '.hpp',
    '.m',
    '.mm',
    '.pbxproj',
    '.plist',
    '.storyboard',
    '.strings',
    '.swift',
    '.xcodeproj',
    '.xcconfig',
    '.xcscheme',
    '.xib',
  ]),
  android: new Set([
    '.gradle',
    '.java',
    '.json',
    '.kts',
    '.kt',
    '.properties',
    '.xml',
  ]),
  harmony: new Set([
    '.c',
    '.cmake',
    '.cpp',
    '.ets',
    '.h',
    '.hpp',
    '.json5',
    '.ts',
  ]),
}

const nativeNamesByPlatform: Record<CapacitorPlatform, Set<string>> = {
  ios: new Set([
    'Podfile',
    'Podfile.lock',
    'project.pbxproj',
  ]),
  android: new Set([
    'AndroidManifest.xml',
    'build.gradle',
    'build.gradle.kts',
    'gradle.properties',
    'settings.gradle',
    'settings.gradle.kts',
  ]),
  harmony: new Set([
    'app.json5',
    'build-profile.json5',
    'CMakeLists.txt',
    'hvigorfile.ts',
    'module.json5',
    'oh-package.json5',
  ]),
}

const ignoredNames = new Set([
  'capacitor.config.json',
  'capacitor.plugins.json',
  'oh-package-lock.json5',
])

const ignoredPathSegments = new Set([
  '.cxx',
  '.gradle',
  '.hvigor',
  'DerivedData',
  'Pods',
  'build',
  'oh_modules',
  'xcuserdata',
])

const ignoredPathPrefixesByPlatform: Record<CapacitorPlatform, string[][]> = {
  ios: [
    ['App', 'CapApp-SPM'],
  ],
  android: [
    ['app', 'src', 'main', 'assets', 'public'],
    ['app', 'src', 'main', 'assets', 'capacitor.plugins.json'],
    ['app', 'src', 'main', 'res', 'xml', 'config.xml'],
    ['app', 'capacitor.build.gradle'],
    ['capacitor-cordova-android-plugins'],
    ['capacitor.settings.gradle'],
  ],
  harmony: [
    ['capacitor-plugins'],
    ['entry', 'oh-package.json5'],
    ['entry', 'src', 'main', 'ets', 'capacitor'],
    ['entry', 'src', 'main', 'resources', 'rawfile', 'public'],
    ['entry', 'src', 'main', 'resources', 'rawfile', 'capacitor.config.json'],
    ['entry', 'src', 'main', 'resources', 'rawfile', 'capacitor.plugins.json'],
  ],
}

export function resolveCapBin(env: NodeJS.ProcessEnv = process.env): string {
  const custom = env.CAP_VITE_CAP_BIN?.trim()
  return custom && custom.length > 0 ? custom : 'cap'
}

export function parseCapacitorPlatform(value: string | undefined): CapacitorPlatform | null {
  return value === 'android' || value === 'ios' || value === 'harmony' ? value : null
}

export function hasCapacitorTargetArg(capArgs: string[]): boolean {
  return capArgs.some((arg, index) => arg === '--target' || (index > 0 && arg.startsWith('--target=')))
}

function parseCapacitorTargetList(value: string): CapacitorTarget[] {
  const parsed = JSON.parse(value)
  if (!Array.isArray(parsed)) {
    throw new TypeError('Expected `cap run --list --json` to return a JSON array.')
  }

  return parsed
    .filter((target): target is CapacitorTarget => typeof target === 'object' && target !== null && typeof (target as CapacitorTarget).id === 'string')
}

async function listCapacitorTargets(platform: CapacitorPlatform): Promise<CapacitorTarget[]> {
  const output = await x(resolveCapBin(), ['run', platform, '--list', '--json'])

  return parseCapacitorTargetList(output.stdout)
}

export async function resolveCapRunArgs(
  capArgs: string[],
  env: NodeJS.ProcessEnv = process.env,
  listTargets: ListCapacitorTargets = listCapacitorTargets,
): Promise<string[]> {
  if (capArgs.length === 0 || hasCapacitorTargetArg(capArgs)) {
    return capArgs
  }

  const [platformArg, ...rest] = capArgs
  const platform = parseCapacitorPlatform(platformArg)
  let target: string | undefined
  if (platform === 'ios') {
    target = env.CAPACITOR_DEVICE_ID_IOS
  }
  else if (platform === 'android') {
    target = env.CAPACITOR_DEVICE_ID_ANDROID
  }
  else if (platform === 'harmony') {
    target = env.CAPACITOR_DEVICE_ID_HARMONY
  }

  if (!target) {
    if (!platform) {
      return capArgs
    }

    const targets = await listTargets(platform)
    target = targets.find(device => device.id)?.id
  }

  if (!target) {
    throw new Error(`No ${platform} devices or simulators found. Connect a device, start a simulator or emulator, or pass --target explicitly.`)
  }

  return [platformArg, '--target', target, ...rest]
}

export function pickServerUrl(server: Pick<ViteDevServer, 'resolvedUrls'>): URL {
  const url = server.resolvedUrls?.network?.[0] ?? server.resolvedUrls?.local?.[0]

  if (!url) {
    throw new Error('Vite did not expose a reachable dev server URL.')
  }

  return new URL(url)
}

export function shouldRestartForNativeChange(file: string, platform: CapacitorPlatform, cwd: string): boolean {
  const absoluteFile = resolve(cwd, file)
  const platformRoot = resolve(cwd, platform)

  if (!absoluteFile.startsWith(`${platformRoot}${sep}`) && absoluteFile !== platformRoot) {
    return false
  }

  const fileName = basename(absoluteFile)

  if (ignoredNames.has(fileName)) {
    return false
  }

  const segments = absoluteFile.split(sep)
  if (segments.some(segment => ignoredPathSegments.has(segment))) {
    return false
  }

  const relativeFile = relative(platformRoot, absoluteFile)
  const relativeSegments = relativeFile.split(sep).filter(Boolean)

  if (ignoredPathPrefixesByPlatform[platform].some(prefix =>
    prefix.every((segment, index) => relativeSegments[index] === segment),
  )) {
    // NOTICE: Capacitor regenerates SPM / Gradle / Harmony plugin manifests and rawfile/public
    // assets during `cap run` / `cap update`. Ignoring them avoids an infinite restart loop.
    return false
  }

  if (nativeNamesByPlatform[platform].has(fileName)) {
    return true
  }

  return nativeExtensionsByPlatform[platform].has(extname(fileName).toLowerCase())
}
