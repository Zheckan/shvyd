import { describe, expect, test } from 'bun:test'
import { supportsLanguage } from '@/domain/languages/languages'
import {
  DEFAULT_SETTINGS,
  migrateUserSettings,
  parseSettings,
  settingsFromEnv,
} from './settings'

describe('OpenCode Go settings', () => {
  test('settings saved before OpenCode Go existed load with its defaults', () => {
    const { opencode: _, ...saved } = structuredClone(DEFAULT_SETTINGS)

    expect(parseSettings(saved).opencode).toEqual({
      key: '',
      model: 'deepseek-v4.1-flash-fast',
    })
  })

  test('choosing OpenCode Go without a key keeps Azure selected', () => {
    expect(
      parseSettings({ ...DEFAULT_SETTINGS, provider: 'opencode' }).provider
    ).toBe('azure')
    expect(
      parseSettings({
        ...DEFAULT_SETTINGS,
        provider: 'opencode',
        opencode: { key: 'go-key', model: 'qwen3.8-flash' },
      }).provider
    ).toBe('opencode')
  })

  test('accepts any plain model ID and rejects anything else', () => {
    const withModel = (model: string) =>
      parseSettings({ ...DEFAULT_SETTINGS, opencode: { key: '', model } })

    expect(withModel('minimax-m3.1-flash').opencode.model).toBe(
      'minimax-m3.1-flash'
    )
    expect(() => withModel('')).toThrow('OpenCode Go model ID')
    expect(() => withModel('../v1/models')).toThrow('OpenCode Go model ID')
  })

  test('upgrading from builds without key provenance clears the OpenCode key too', () => {
    const migrated = migrateUserSettings({
      ...DEFAULT_SETTINGS,
      provider: 'opencode',
      opencode: { key: 'old-key', model: 'deepseek-v4.1-flash' },
    })

    expect(migrated.opencode).toEqual({
      key: '',
      model: 'deepseek-v4.1-flash',
    })
    expect(migrated.provider).toBe('azure')
  })

  test('the playground reads the Go key from .env', () => {
    expect(
      settingsFromEnv({ OPENCODE_GO_API_KEY: 'go-key' }).opencode.key
    ).toBe('go-key')
  })

  test('a language model can translate into every catalog language', () => {
    expect(supportsLanguage('en-us', 'azure')).toBe(false)
    expect(supportsLanguage('en-us', 'opencode')).toBe(true)
  })
})
