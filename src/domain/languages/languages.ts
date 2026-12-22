import snapshot from './language-data.json'

export type Language = string
export type Provider = 'azure' | 'deepl' | 'opencode'

export const PROVIDERS: readonly Provider[] = ['azure', 'deepl', 'opencode']

export const PROVIDER_NAMES: Record<Provider, string> = {
  azure: 'Azure',
  deepl: 'DeepL',
  opencode: 'OpenCode Go',
}

export const LANGUAGES = snapshot.languages.map((language) => ({
  ...language,
  direction: language.direction === 'rtl' ? ('rtl' as const) : ('ltr' as const),
}))

const byCode = new Map(LANGUAGES.map((language) => [language.code, language]))

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && byCode.has(value)
}

export function getLanguage(code: Language) {
  return byCode.get(code)
}

/**
 * How the provider names a language: its own code for the translation APIs,
 * the English name for a language model prompt, which covers every language.
 */
export function providerLanguage(
  code: Language,
  provider: Provider
): string | undefined {
  const language = getLanguage(code)

  if (!language) {
    return undefined
  }

  return provider === 'opencode'
    ? language.name
    : (language[provider] ?? undefined)
}

export function supportedLanguages(provider: Provider) {
  return LANGUAGES.filter((language) =>
    providerLanguage(language.code, provider)
  )
}

export function supportsLanguage(code: Language, provider: Provider): boolean {
  return !!providerLanguage(code, provider)
}

export function languageLabel(code: Language): string {
  return getLanguage(code)?.label ?? code
}

export function languageTitle(code: Language): string {
  const language = getLanguage(code)
  if (!language) {
    return code
  }

  if (language.name === language.label) {
    return language.name
  }

  return `${language.label} · ${language.name}`
}
