import { readFileSync } from 'node:fs'
import path from 'node:path'

// Values of the {{NAME}} placeholders in legal/polityka-prywatnosci.html. The defaults are made-up example data, only
// to see the page render; the environment variable of the same name overrides each one at build time.
export const PRIVACY_DEFAULTS = {
  ADMIN_NAME: 'Jan Przykładowy',
  ADMIN_FIRM: 'Przykładowa Firma Jan Przykładowy',
  ADMIN_ADDRESS: 'ul. Zmyślona 12/3, 00-000 Przykładowo',
  ADMIN_NIP: '0000000000',
  ADMIN_REGON: '000000000',
  ADMIN_EMAIL: 'kontakt@example.com',
  AI_PROVIDER: 'Przykładowy Dostawca AI',
  RETENTION_REPORTS: '12 miesięcy',
  RETENTION_LOGS: '30 dni',
  PRIVACY_POLICY_UPDATED_AT: '1 stycznia 2000 r.',
}

type Name = keyof typeof PRIVACY_DEFAULTS

const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export function fillPlaceholders(
  template: string,
  env: Record<string, string | undefined> = process.env,
) {
  const missing = new Set<string>()
  const html = template.replace(/\{\{(\w+)\}\}/g, (_, name: string) => {
    if (!Object.hasOwn(PRIVACY_DEFAULTS, name))
      throw new Error(`Privacy policy: unknown placeholder {{${name}}}`)
    // An unset GitHub variable arrives as an empty string, so empty also means "use the default"
    const value = env[name]?.trim()
    if (!value) missing.add(name)
    return escapeHtml(value || PRIVACY_DEFAULTS[name as Name])
  })
  return { html, missing: [...missing] }
}

export function getPrivacyPolicyHtml() {
  const file = path.join(process.cwd(), 'legal', 'polityka-prywatnosci.html')
  const { html, missing } = fillPlaceholders(readFileSync(file, 'utf8'))
  // `::warning::` shows up in the summary of a GitHub Actions run
  if (missing.length)
    console.warn(`::warning::Privacy policy uses example data for: ${missing.join(', ')}`)
  return html
}
