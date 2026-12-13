# @yet-another-ai/cap-vite

CLI for [Capacitor](https://capacitorjs.com/) live-reload development using Vite, supporting `ios`, `android`, and `harmony` (HarmonyOS NEXT via [`yet-another-ai/cap-harmony`](https://github.com/yet-another-ai/cap-harmony)).

Forked from [`@proj-airi/cap-vite`](https://github.com/moeru-ai/airi/tree/main/packages/cap-vite).

## Usage

```bash
cap-vite [vite args...] -- <ios|android|harmony> [cap run args...]
```

Examples:

```bash
pnpm exec cap-vite -- ios --target <DEVICE_ID_OR_SIMULATOR_NAME>
pnpm exec cap-vite -- --host 0.0.0.0 --port 5173 -- android --target <DEVICE_ID_OR_SIMULATOR_NAME> --flavor release
pnpm exec cap-vite -- harmony --target 127.0.0.1:5555
CAPACITOR_DEVICE_ID_HARMONY=127.0.0.1:5555 pnpm exec cap-vite -- harmony
```

- Arguments before `--` are forwarded to `vite`.
- Arguments after `--` are forwarded to `cap run` (override binary via `CAP_VITE_CAP_BIN` if needed).
- Platform-specific device IDs: `CAPACITOR_DEVICE_ID_IOS`, `CAPACITOR_DEVICE_ID_ANDROID`, `CAPACITOR_DEVICE_ID_HARMONY`.
- If no `--target` or env var is set, `cap-vite` uses the first target returned by `cap run <platform> --list --json`.
- Press `R` in the terminal to re-run `cap run` without restarting Vite.
