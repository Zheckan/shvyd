import { createSettingsStore } from '@/domain/settings/createSettingsStore'
import { createSiteStore } from '@/domain/sites/createSiteStore'
import { parseReleaseConfig } from '@/domain/settings/release-config'
import { createTranslationService } from '@/domain/translation/createTranslationService'
import { openCodeUserAgentRule } from '@/domain/translation/opencode'
import type { TranslationEvent } from '@/domain/translation/translation'
import type { TabMessage } from '@/domain/translation/translation-client'
import { createUsageStore } from '@/domain/usage/createUsageStore'
import { createExtensionRouter } from '@/features/extension-router/createExtensionRouter'

const ready = chrome.storage.local.setAccessLevel({
  accessLevel: 'TRUSTED_CONTEXTS',
})

async function readKey(key: string): Promise<unknown> {
  await ready
  const result = await chrome.storage.local.get(key)
  return result[key]
}

const settings = createSettingsStore({
  credentialMode: 'byok',
  read: () => readKey('settings'),
  write: (value) => chrome.storage.local.set({ settings: value }),
})

const usage = createUsageStore({
  read: () => readKey('usage'),
  write: (value) => chrome.storage.local.set({ usage: value }),
  version: chrome.runtime.getManifest().version,
})

const sites = createSiteStore({
  read: () => readKey('hiddenSites'),
  write: (value) => chrome.storage.local.set({ hiddenSites: value }),
})

async function notifyTabs(message: TabMessage): Promise<void> {
  // Each frame decides whether a message concerns it; tabs without Shvyd do not answer.
  for (const tab of await chrome.tabs.query({})) {
    if (tab.id !== undefined) {
      chrome.tabs.sendMessage(tab.id, message).catch(() => undefined)
    }
  }
}

function recordUsage(event: TranslationEvent): void {
  // Counters are best effort; a storage failure must not affect the translation.
  usage.record(event).catch(() => undefined)
}

const managedAzureUrl = fetch(chrome.runtime.getURL('release-config.json'))
  .then(async (response) => parseReleaseConfig(await response.json()))
  .then((config) => config.managedAzureUrl || undefined)

const handle = createExtensionRouter({
  settings,
  usage,
  sites,
  notifyTabs: (message) => {
    void notifyTabs(message).catch(() => undefined)
  },
  recordUsage,
  managedAzureUrl,
  translator: managedAzureUrl.then((url) =>
    createTranslationService({
      readSettings: settings.settings,
      managedAzureUrl: url,
      onEvent: recordUsage,
    })
  ),
  openSettings: () => chrome.runtime.openOptionsPage(),
})

// The browser keeps this rule across restarts; an update replaces the version in it.
chrome.runtime.onInstalled.addListener(() => {
  const rule = openCodeUserAgentRule({
    extensionId: chrome.runtime.id,
    version: chrome.runtime.getManifest().version,
  })

  void chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: [rule.id],
    addRules: [rule],
  })
})

const SETTINGS_PAGE = chrome.runtime.getURL('options.html')
const EXTENSION_ORIGIN = chrome.runtime.getURL('')

chrome.runtime.onMessage.addListener((message: unknown, sender, respond) => {
  void handle(message, {
    extension: sender.id === chrome.runtime.id,
    extensionPage: !!sender.url?.startsWith(EXTENSION_ORIGIN),
    settingsPage: sender.url?.split(/[?#]/)[0] === SETTINGS_PAGE,
  }).then(respond)

  return true
})
