import { errorMessageFrom } from '@moeru/std'

export function errorMessageFromValue(error: unknown): string {
  return errorMessageFrom(error) ?? String(error)
}
