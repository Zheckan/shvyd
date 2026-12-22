import { expect, test } from 'bun:test'
import { OPENCODE_MODELS } from './opencode-models'
import { openCodeRequest, openCodeUserAgentRule } from './opencode'

const rule = openCodeUserAgentRule({
  extensionId: 'fccglnmggflkkamnjjkibkbbakdkhgil',
  version: '1.2.3',
})

test('Go requests are named Shvyd with the installed version', () => {
  expect(rule.action).toEqual({
    type: 'modifyHeaders',
    requestHeaders: [
      { header: 'User-Agent', operation: 'set', value: 'Shvyd/1.2.3' },
    ],
  })
})

test('the rule leaves pages and other extensions alone', () => {
  expect(rule.condition.initiatorDomains).toEqual([
    'fccglnmggflkkamnjjkibkbbakdkhgil',
  ])
  expect(rule.condition.resourceTypes).toEqual(['xmlhttprequest'])
})

test('the rule covers the endpoint of every listed and custom model', () => {
  // A leading `|` anchors the filter to the start of the URL.
  expect(rule.condition.urlFilter.startsWith('|https://')).toBe(true)
  const prefix = rule.condition.urlFilter.slice(1)

  for (const model of [
    ...OPENCODE_MODELS.map(({ id }) => id),
    'custom-model',
  ]) {
    const { url } = openCodeRequest({
      key: 'test-key',
      model,
      session: 'ses_test',
      text: 'Hello',
      format: 'plain',
      language: 'Ukrainian',
    })
    expect(url.startsWith(prefix)).toBe(true)
  }
})
