import { describe, expect, test } from 'bun:test'
import { DEFAULT_SETTINGS, type Settings } from '@/domain/settings/settings'
import { createTranslationService } from './createTranslationService'

describe('selected-text translation', () => {
  test('the request deadline also covers a stalled response body and permits a fresh retry', async () => {
    let calls = 0
    const service = createTranslationService({
      requestTimeoutMs: 10,
      readSettings: async () => ({
        ...DEFAULT_SETTINGS,
        azure: { key: 'test-key', region: '' },
      }),
      fetcher: async (_url, init) => {
        calls++
        if (calls > 1) {
          return Response.json({
            value: [{ translations: [{ text: 'Recovered' }] }],
          })
        }
        return new Response(
          new ReadableStream({
            start(controller) {
              init.signal?.addEventListener(
                'abort',
                () =>
                  controller.error(
                    new DOMException('aborted body', 'AbortError')
                  ),
                { once: true }
              )
            },
          })
        )
      },
    })
    await expect(
      service.translate({ text: 'Hello', target: 'uk' })
    ).rejects.toMatchObject({ code: 'timeout' })
    expect(
      await service.translate({ text: 'Hello', target: 'uk' })
    ).toMatchObject({ text: 'Recovered', cached: false })
  }, 20_000)

  test('a provider timeout has its own retryable error instead of a connection failure', async () => {
    const service = createTranslationService({
      readSettings: async () => ({
        ...DEFAULT_SETTINGS,
        azure: { key: 'test-key', region: '' },
      }),
      fetcher: async () => {
        throw new DOMException('deadline', 'TimeoutError')
      },
    })
    await expect(
      service.translate({ text: 'Hello', target: 'uk' })
    ).rejects.toMatchObject({
      code: 'timeout',
      message: 'Translation took too long. Try again.',
    })
  })

  test('DeepL 456 reports exhausted allowance without interpreting provider text', async () => {
    const service = createTranslationService({
      readSettings: async () => ({
        ...DEFAULT_SETTINGS,
        provider: 'deepl',
        deepl: { key: 'test-key', endpoint: 'https://api-free.deepl.com' },
      }),
      fetcher: async () =>
        new Response('private provider details', { status: 456 }),
    })
    await expect(
      service.translate({ text: 'Hello', target: 'uk' })
    ).rejects.toMatchObject({
      code: 'quota',
      message:
        "The provider's character allowance is exhausted. Check your quota or choose another provider in settings.",
    })
  })

  test('malformed or unknown Azure 403 responses still report authentication failure', async () => {
    for (const body of [
      'not JSON',
      '{"error":{"code":403000,"message":"private"}}',
    ]) {
      const service = createTranslationService({
        readSettings: async () => ({
          ...DEFAULT_SETTINGS,
          azure: { key: 'test-key', region: '' },
        }),
        fetcher: async () => new Response(body, { status: 403 }),
      })
      await expect(
        service.translate({ text: 'Hello', target: 'uk' })
      ).rejects.toMatchObject({
        code: 'authentication',
        message: 'The API key was rejected. Check Shvyd settings.',
      })
    }
  })

  test('Azure error 403001 is exhausted allowance rather than a rejected API key', async () => {
    const service = createTranslationService({
      readSettings: async () => ({
        ...DEFAULT_SETTINGS,
        azure: { key: 'test-key', region: '' },
      }),
      fetcher: async () =>
        Response.json(
          { error: { code: 403001, message: 'private upstream details' } },
          { status: 403 }
        ),
    })
    await expect(
      service.translate({ text: 'Hello', target: 'uk' })
    ).rejects.toMatchObject({
      code: 'quota',
      message:
        "The provider's character allowance is exhausted. Check your quota or choose another provider in settings.",
    })
  })

  test('temporary request limiting is retryable and distinct from character quota exhaustion', async () => {
    const service = createTranslationService({
      readSettings: async () => ({
        ...DEFAULT_SETTINGS,
        azure: { key: 'test-key', region: '' },
      }),
      fetcher: async () =>
        new Response('Do not expose provider details', { status: 429 }),
    })
    await expect(
      service.translate({ text: 'Hello', target: 'uk' })
    ).rejects.toMatchObject({
      code: 'rate-limit',
      message: 'Too many translation requests. Wait a moment and try again.',
    })
  })

  test('keeps the 32-entry cache limit and refreshes recently read entries', async () => {
    const service = createTranslationService({
      readSettings: async () => ({
        ...DEFAULT_SETTINGS,
        azure: { key: 'test-key', region: '' },
      }),
      fetcher: async () =>
        Response.json({ value: [{ translations: [{ text: 'Translation' }] }] }),
    })
    for (let index = 0; index < 32; index++) {
      await service.translate({ text: `Selection ${index}`, target: 'uk' })
    }
    await service.translate({ text: 'Selection 0', target: 'uk' })
    await service.translate({ text: 'Selection 32', target: 'uk' })
    expect(
      (await service.translate({ text: 'Selection 0', target: 'uk' })).cached
    ).toBe(true)
    expect(
      (await service.translate({ text: 'Selection 1', target: 'uk' })).cached
    ).toBe(false)
  })

  test('a recreated service starts with an empty cache and still translates with saved settings', async () => {
    const options = {
      readSettings: async () => ({
        ...DEFAULT_SETTINGS,
        azure: { key: 'saved-key', region: '' },
      }),
      fetcher: async () =>
        Response.json({ value: [{ translations: [{ text: 'Привіт' }] }] }),
    }
    const first = createTranslationService(options)
    await first.translate({ text: 'Hello', target: 'uk' })
    expect(
      (await first.translate({ text: 'Hello', target: 'uk' })).cached
    ).toBe(true)

    const restarted = createTranslationService(options)
    expect(
      await restarted.translate({ text: 'Hello', target: 'uk' })
    ).toMatchObject({ text: 'Привіт', cached: false })
  })

  test('a failed shared request reaches every caller and a later retry sends fresh work', async () => {
    let calls = 0
    const service = createTranslationService({
      readSettings: async () => ({
        ...DEFAULT_SETTINGS,
        azure: { key: 'test-key', region: '' },
      }),
      fetcher: async () => {
        calls++
        if (calls === 1) {
          await Bun.sleep(0)
          throw new TypeError('Unreachable')
        }
        return Response.json({
          value: [{ translations: [{ text: 'Recovered' }] }],
        })
      },
    })
    const outcomes = await Promise.allSettled([
      service.translate({ text: 'Hello', target: 'uk' }),
      service.translate({ text: 'Hello', target: 'uk' }),
    ])
    expect(outcomes).toMatchObject([
      { status: 'rejected', reason: { code: 'network' } },
      { status: 'rejected', reason: { code: 'network' } },
    ])
    expect(
      await service.translate({ text: 'Hello', target: 'uk' })
    ).toMatchObject({ text: 'Recovered', cached: false })
    expect(calls).toBe(2)
  })

  test('changing a DeepL endpoint cannot reuse a translation from the previous endpoint', async () => {
    let settings: Settings = {
      ...DEFAULT_SETTINGS,
      provider: 'deepl',
      deepl: { key: 'test-key', endpoint: 'https://api-free.deepl.com' },
    }
    const urls: string[] = []
    const service = createTranslationService({
      readSettings: async () => settings,
      fetcher: async (url) => {
        urls.push(url)
        return Response.json({ translations: [{ text: 'Translation' }] })
      },
    })

    await service.translate({ text: 'Hello', target: 'uk' })
    settings = {
      ...settings,
      deepl: { key: 'test-key', endpoint: 'https://api.deepl.com' },
    }
    expect(
      (await service.translate({ text: 'Hello', target: 'uk' })).cached
    ).toBe(false)
    expect(urls).toEqual([
      'https://api-free.deepl.com/v2/translate',
      'https://api.deepl.com/v2/translate',
    ])
  })

  test('returns oversized translations without caching them or evicting useful small entries', async () => {
    const service = createTranslationService({
      readSettings: async () => ({
        ...DEFAULT_SETTINGS,
        azure: { key: 'test-key', region: '' },
      }),
      fetcher: async (_url, init) => {
        const body = JSON.parse(String(init.body))
        return Response.json({
          value: [
            {
              translations: [
                {
                  text:
                    body.inputs[0].text === 'Huge'
                      ? 'ї'.repeat(300_000)
                      : 'Small',
                },
              ],
            },
          ],
        })
      },
    })

    await service.translate({ text: 'Small', target: 'uk' })
    expect(
      (await service.translate({ text: 'Huge', target: 'uk' })).text.length
    ).toBe(300_000)
    expect(
      (await service.translate({ text: 'Huge', target: 'uk' })).cached
    ).toBe(false)
    expect(
      (await service.translate({ text: 'Small', target: 'uk' })).cached
    ).toBe(true)
  })

  test('evicts old translations when UTF-8 payloads exceed the 512 KiB cache budget', async () => {
    let calls = 0
    const service = createTranslationService({
      readSettings: async () => ({
        ...DEFAULT_SETTINGS,
        azure: { key: 'test-key', region: '' },
      }),
      fetcher: async () => {
        calls++
        return Response.json({
          value: [{ translations: [{ text: 'ї'.repeat(100_000) }] }],
        })
      },
    })

    for (const text of ['First', 'Second', 'Third']) {
      await service.translate({ text, target: 'uk' })
    }
    expect(
      await service.translate({ text: 'Third', target: 'uk' })
    ).toMatchObject({ cached: true })
    expect(
      await service.translate({ text: 'Second', target: 'uk' })
    ).toMatchObject({ cached: true })
    expect(
      await service.translate({ text: 'First', target: 'uk' })
    ).toMatchObject({ cached: false })
    expect(calls).toBe(4)
  })

  test('clearing settings while a request runs starts fresh work and keeps late results out of the cache', async () => {
    let release: () => void = () => undefined
    const ready = new Promise<void>((resolve) => {
      release = resolve
    })
    let calls = 0
    const service = createTranslationService({
      readSettings: async () => ({
        ...DEFAULT_SETTINGS,
        azure: { key: 'test-key', region: '' },
      }),
      fetcher: async () => {
        const call = ++calls
        if (call === 1) {
          await ready
        }
        return Response.json({
          value: [{ translations: [{ text: call === 1 ? 'Old' : 'Fresh' }] }],
        })
      },
    })

    const old = service.translate({ text: 'Hello', target: 'uk' })
    await Bun.sleep(0)
    service.clearCache()
    const fresh = service.translate({ text: 'Hello', target: 'uk' })
    await Bun.sleep(0)
    release()

    expect(await old).toMatchObject({ text: 'Old' })
    expect(await fresh).toMatchObject({ text: 'Fresh', cached: false })
    expect(
      await service.translate({ text: 'Hello', target: 'uk' })
    ).toMatchObject({ text: 'Fresh', cached: true })
    expect(calls).toBe(2)
  })

  test('simultaneous identical selections share one provider request', async () => {
    let release: () => void = () => undefined
    const ready = new Promise<void>((resolve) => {
      release = resolve
    })
    let calls = 0
    const service = createTranslationService({
      readSettings: async () => ({
        ...DEFAULT_SETTINGS,
        azure: { key: 'test-key', region: '' },
      }),
      fetcher: async () => {
        calls++
        await ready
        return Response.json({
          value: [{ translations: [{ text: 'Привіт' }] }],
        })
      },
    })

    const first = service.translate({ text: 'Hello', target: 'uk' })
    const second = service.translate({ text: 'Hello', target: 'uk' })
    await Bun.sleep(0)
    release()

    expect(await Promise.all([first, second])).toMatchObject([
      { text: 'Привіт', cached: false },
      { text: 'Привіт', cached: false },
    ])
    expect(calls).toBe(1)
  })

  test('uses shared Azure without receiving the owner key and switches to BYOK even for the same selection', async () => {
    let settings = structuredClone(DEFAULT_SETTINGS)
    const requests: Request[] = []
    const service = createTranslationService({
      readSettings: async () => settings,
      managedAzureUrl: 'https://translation.example.com/translate',
      fetcher: async (url, init) => {
        requests.push(new Request(url, init))

        return Response.json({
          value: [{ translations: [{ text: 'Привіт' }] }],
        })
      },
    })

    await service.translate({ text: 'Hello', target: 'uk' })
    expect(requests[0]?.url).toBe('https://translation.example.com/translate')
    expect(requests[0]?.headers.has('Ocp-Apim-Subscription-Key')).toBe(false)
    expect(await requests[0]?.json()).toEqual({
      text: 'Hello',
      format: 'plain',
      target: 'uk',
    })

    settings = { ...settings, azure: { key: 'user-owned-key', region: '' } }
    await service.translate({ text: 'Hello', target: 'uk' })
    expect(requests).toHaveLength(2)
    expect(requests[1]?.url).toStartWith(
      'https://api.cognitive.microsofttranslator.com/'
    )
    expect(requests[1]?.headers.get('Ocp-Apim-Subscription-Key')).toBe(
      'user-owned-key'
    )
  })

  test('rejects a target unavailable with the provider before sending selected text', async () => {
    let sent = false
    const service = createTranslationService({
      readSettings: async () => ({
        ...DEFAULT_SETTINGS,
        azure: { key: 'test-key', region: '' },
      }),
      fetcher: async () => {
        sent = true
        return Response.json({})
      },
    })

    await expect(
      service.translate({ text: 'Hello', target: 'en-us' })
    ).rejects.toMatchObject({ code: 'configuration' })

    expect(sent).toBe(false)
  })

  test("uses the provider's script-specific language code for Traditional Chinese", async () => {
    const requests: Request[] = []
    const service = createTranslationService({
      readSettings: async () => ({
        ...DEFAULT_SETTINGS,
        azure: { key: 'test-key', region: '' },
      }),
      fetcher: async (input, init) => {
        requests.push(new Request(input, init))
        return Response.json({
          value: [{ translations: [{ text: '早安', language: 'zh-Hant' }] }],
        })
      },
    })

    expect(
      await service.translate({ text: 'Good morning', target: 'zh-hant' })
    ).toMatchObject({ text: '早安', target: 'zh-hant' })

    expect(await requests[0]?.json()).toEqual({
      inputs: [{ text: 'Good morning', targets: [{ language: 'zh-Hant' }] }],
    })
  })

  test('receives an automatic-source Azure translation in the selected target language', async () => {
    const requests: Request[] = []
    const service = createTranslationService({
      readSettings: async () => ({
        ...DEFAULT_SETTINGS,
        azure: { key: 'test-key', region: '' },
      }),
      fetcher: async (input, init) => {
        requests.push(new Request(input, init))
        return Response.json({
          value: [
            {
              detectedLanguage: { language: 'en' },
              translations: [{ text: 'Привіт', language: 'uk' }],
            },
          ],
        })
      },
    })

    const result = await service.translate({ text: 'Hello', target: 'uk' })
    expect(result).toMatchObject({
      text: 'Привіт',
      target: 'uk',
      provider: 'azure',
      cached: false,
    })

    const request = requests[0]
    expect(request?.url).toBe(
      'https://api.cognitive.microsofttranslator.com/translate?api-version=2026-06-06'
    )

    expect(await request?.json()).toEqual({
      inputs: [{ text: 'Hello', targets: [{ language: 'uk' }] }],
    })
  })

  test('preserves selected paragraph markup in one Azure request', async () => {
    const requests: Request[] = []
    const service = createTranslationService({
      readSettings: async () => ({
        ...DEFAULT_SETTINGS,
        azure: { key: 'test-key', region: '' },
      }),
      fetcher: async (input, init) => {
        requests.push(new Request(input, init))
        return Response.json({
          value: [
            {
              translations: [
                { text: '<div><p>Привіт.</p><p>Другий абзац.</p></div>' },
              ],
            },
          ],
        })
      },
    })

    const text = '<div><p>Hello.</p><p>Second paragraph.</p></div>'
    expect(
      await service.translate({ text, format: 'html', target: 'uk' })
    ).toMatchObject({
      text: '<div><p>Привіт.</p><p>Другий абзац.</p></div>',
      format: 'html',
    })

    expect(requests).toHaveLength(1)
    expect(await requests[0]?.json()).toEqual({
      inputs: [{ text, textType: 'html', targets: [{ language: 'uk' }] }],
    })
  })

  test('can use DeepL speed mode without a separate language-detection request', async () => {
    const requests: Request[] = []
    const service = createTranslationService({
      readSettings: async () => ({
        ...DEFAULT_SETTINGS,
        provider: 'deepl',
        deepl: {
          key: 'test-deepl-key',
          endpoint: 'https://api-free.deepl.com',
        },
      }),
      fetcher: async (input, init) => {
        requests.push(new Request(input, init))
        return Response.json({
          translations: [
            { text: 'Мені сумно.', detected_source_language: 'EN' },
          ],
        })
      },
    })

    expect(
      await service.translate({ text: 'I am feeling blue.', target: 'uk' })
    ).toMatchObject({
      text: 'Мені сумно.',
      provider: 'deepl',
      target: 'uk',
    })

    expect(requests).toHaveLength(1)
    expect(requests[0]?.url).toBe('https://api-free.deepl.com/v2/translate')
    expect(await requests[0]?.json()).toEqual({
      text: ['I am feeling blue.'],
      target_lang: 'UK',
      model_type: 'latency_optimized',
    })
  })

  test('preserves HTML lists with DeepL while keeping its speed model', async () => {
    const requests: Request[] = []
    const service = createTranslationService({
      readSettings: async () => ({
        ...DEFAULT_SETTINGS,
        provider: 'deepl',
        deepl: { key: 'test-key', endpoint: 'https://api-free.deepl.com' },
      }),
      fetcher: async (input, init) => {
        requests.push(new Request(input, init))
        return Response.json({
          translations: [{ text: '<div><ul><li>Привіт.</li></ul></div>' }],
        })
      },
    })

    const text = '<div><ul><li>Hello.</li></ul></div>'
    expect(
      await service.translate({ text, format: 'html', target: 'uk' })
    ).toMatchObject({ format: 'html' })

    expect(requests).toHaveLength(1)
    expect(await requests[0]?.json()).toEqual({
      text: [text],
      target_lang: 'UK',
      model_type: 'latency_optimized',
      tag_handling: 'html',
      tag_handling_version: 'v1',
    })
  })

  test('reuses a selection only for the same provider and target language', async () => {
    let calls = 0
    const service = createTranslationService({
      readSettings: async () => ({
        ...DEFAULT_SETTINGS,
        azure: { key: 'test-key', region: '' },
      }),
      fetcher: async () => {
        calls++
        return Response.json({
          value: [{ translations: [{ text: 'Translated' }] }],
        })
      },
    })

    await service.translate({ text: 'Hello', target: 'uk' })
    expect(
      await service.translate({ text: 'Hello', target: 'uk' })
    ).toMatchObject({ cached: true })

    await service.translate({ text: 'Hello', target: 'pl' })
    expect(calls).toBe(2)
  })

  test("reports rejected credentials without exposing a provider's response or key", async () => {
    const service = createTranslationService({
      readSettings: async () => ({
        ...DEFAULT_SETTINGS,
        azure: { key: 'private-test-key', region: '' },
      }),
      fetcher: async () =>
        new Response('Rejected private-test-key', { status: 401 }),
    })

    await expect(
      service.translate({ text: 'Hello', target: 'uk' })
    ).rejects.toMatchObject({
      code: 'authentication',
      message: 'The API key was rejected. Check Shvyd settings.',
    })
  })

  test('keeps literal angle brackets separate from cached formatted translations', async () => {
    let calls = 0
    const service = createTranslationService({
      readSettings: async () => ({
        ...DEFAULT_SETTINGS,
        azure: { key: 'test-key', region: '' },
      }),
      fetcher: async () => {
        calls++
        return Response.json({
          value: [{ translations: [{ text: '<p>Привіт</p>' }] }],
        })
      },
    })

    const request = { text: '<p>Hello</p>', target: 'uk' }
    expect(await service.translate(request)).toMatchObject({
      format: 'plain',
      cached: false,
    })

    expect(
      await service.translate({ ...request, format: 'html' })
    ).toMatchObject({ format: 'html', cached: false })

    expect(
      await service.translate({ ...request, format: 'html' })
    ).toMatchObject({ format: 'html', cached: true })

    expect(calls).toBe(2)
  })
})

describe('usage events', () => {
  const azureSettings = async (): Promise<Settings> => ({
    ...DEFAULT_SETTINGS,
    azure: { key: 'test-key', region: '' },
  })

  test('a provider call is reported once, and cache hits and shared requests are reported as reused', async () => {
    const events: unknown[] = []
    let release = () => {}
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    const service = createTranslationService({
      readSettings: azureSettings,
      onEvent: (event) => events.push(event),
      fetcher: async () => {
        await gate
        return Response.json({
          value: [{ translations: [{ text: 'Привіт' }] }],
        })
      },
    })

    const first = service.translate({ text: ' Hello ', target: 'uk' })
    const second = service.translate({ text: 'Hello', target: 'uk' })
    await Bun.sleep(0)
    release()
    await Promise.all([first, second])
    await service.translate({ text: 'Hello', target: 'uk' })

    expect(events).toEqual([
      {
        kind: 'provider-call',
        provider: 'azure',
        access: 'own-key',
        characters: 5,
        durationMs: expect.any(Number),
        outcome: 'success',
      },
      { kind: 'reused', provider: 'azure', access: 'own-key' },
      { kind: 'reused', provider: 'azure', access: 'own-key' },
    ])
  })

  test('a caller joining a shared call that fails is not counted as reused', async () => {
    const events: string[] = []
    let fail = () => {}
    const service = createTranslationService({
      readSettings: azureSettings,
      onEvent: (event) =>
        events.push(
          event.kind === 'reused' ? 'reused' : `call:${event.outcome}`
        ),
      fetcher: () =>
        new Promise((_resolve, reject) => {
          fail = () => reject(new TypeError('offline'))
        }),
    })

    const first = service.translate({ text: 'Hello', target: 'uk' })
    const second = service.translate({ text: 'Hello', target: 'uk' })
    await Bun.sleep(0)
    fail()

    const results = await Promise.allSettled([first, second])
    expect(results.map((result) => result.status)).toEqual([
      'rejected',
      'rejected',
    ])
    expect(events).toEqual(['call:failure'])
  })

  test('a failed provider call reports its category and HTTP status, never the response body', async () => {
    const events: unknown[] = []
    const service = createTranslationService({
      readSettings: async () => ({ ...DEFAULT_SETTINGS }),
      managedAzureUrl: 'https://relay.example/translate',
      onEvent: (event) => events.push(event),
      fetcher: async () => new Response('secret details', { status: 429 }),
    })

    await expect(
      service.translate({ text: 'Hi there', target: 'uk' })
    ).rejects.toMatchObject({ code: 'rate-limit' })
    expect(events).toEqual([
      {
        kind: 'provider-call',
        provider: 'azure',
        access: 'included',
        characters: 8,
        durationMs: expect.any(Number),
        outcome: 'failure',
        code: 'rate-limit',
        status: 429,
      },
    ])
  })

  test('requests rejected before a provider call are not counted', async () => {
    const events: unknown[] = []
    const service = createTranslationService({
      readSettings: async () => ({ ...DEFAULT_SETTINGS }),
      onEvent: (event) => events.push(event),
      fetcher: async () => Response.json({}),
    })

    await expect(
      service.translate({ text: 'Hello', target: 'uk' })
    ).rejects.toMatchObject({ code: 'configuration' })
    expect(events).toEqual([])
  })

  test('a throwing usage listener cannot break translation', async () => {
    const service = createTranslationService({
      readSettings: azureSettings,
      onEvent: () => {
        throw new Error('storage failed')
      },
      fetcher: async () =>
        Response.json({ value: [{ translations: [{ text: 'Привіт' }] }] }),
    })

    expect(
      await service.translate({ text: 'Hello', target: 'uk' })
    ).toMatchObject({ text: 'Привіт' })
    expect(
      await service.translate({ text: 'Hello', target: 'uk' })
    ).toMatchObject({ cached: true })
  })
})

describe('included Azure access', () => {
  test('a relay that refuses this installation explains that included access is unavailable, not that a key was rejected', async () => {
    const service = createTranslationService({
      readSettings: async () => ({ ...DEFAULT_SETTINGS }),
      managedAzureUrl: 'https://relay.example/translate',
      fetcher: async () => new Response('Forbidden', { status: 403 }),
    })

    await expect(
      service.translate({ text: 'Hello', target: 'uk' })
    ).rejects.toMatchObject({
      code: 'configuration',
      message:
        'Included Azure access is not available for this installation. Add your own Azure key in Shvyd settings.',
      status: 403,
    })
  })

  test('your own rejected key keeps the key message', async () => {
    const service = createTranslationService({
      readSettings: async () => ({
        ...DEFAULT_SETTINGS,
        azure: { key: 'wrong', region: '' },
      }),
      managedAzureUrl: 'https://relay.example/translate',
      fetcher: async () => new Response('', { status: 401 }),
    })

    await expect(
      service.translate({ text: 'Hello', target: 'uk' })
    ).rejects.toMatchObject({ code: 'authentication' })
  })
})

describe('OpenCode Go', () => {
  const opencode = (model: string): Settings => ({
    ...DEFAULT_SETTINGS,
    provider: 'opencode',
    opencode: { key: 'go-key', model },
  })

  function chatReply(content: string, finish = 'stop') {
    return Response.json({
      choices: [{ message: { content }, finish_reason: finish }],
    })
  }

  test('sends the benchmarked prompt to the chat endpoint with reasoning off', async () => {
    const requests: Request[] = []
    const service = createTranslationService({
      readSettings: async () => opencode('deepseek-v4.1-flash-fast'),
      fetcher: async (input, init) => {
        requests.push(new Request(input, init))
        return chatReply('Відкрийте налаштування.')
      },
    })

    expect(
      await service.translate({ text: 'Open the settings.', target: 'uk' })
    ).toMatchObject({
      text: 'Відкрийте налаштування.',
      provider: 'opencode',
      format: 'plain',
    })

    const request = requests[0]
    expect(request?.url).toBe(
      'https://opencode.ai/inference/go/openai/v1/chat/completions'
    )
    expect(request?.headers.get('Authorization')).toBe('Bearer go-key')
    expect(await request?.json()).toEqual({
      model: 'deepseek-v4.1-flash-fast',
      temperature: 0,
      max_tokens: 1024,
      thinking: { type: 'disabled' },
      messages: [
        {
          role: 'user',
          content:
            'Translate everything that follows into Ukrainian. Return only the translation, without commentary:\n\nOpen the settings.',
        },
      ],
    })
  })

  test('every request carries one stable Go session ID for routing and caching', async () => {
    const sessions: (string | null)[] = []
    const service = createTranslationService({
      readSettings: async () => opencode('deepseek-v4.1-flash-fast'),
      fetcher: async (input, init) => {
        sessions.push(
          new Request(input, init).headers.get('x-opencode-session')
        )
        return chatReply('Привіт')
      },
    })

    await service.translate({ text: 'Hello', target: 'uk' })
    await service.translate({ text: 'Goodbye', target: 'uk' })

    expect(sessions[0]).toMatch(/^ses_[0-9a-f]{32}$/)
    expect(sessions[1]).toBe(sessions[0])
  })

  test('Qwen uses the Messages endpoint and ignores thinking blocks', async () => {
    const requests: Request[] = []
    const service = createTranslationService({
      readSettings: async () => opencode('qwen3.8-flash'),
      fetcher: async (input, init) => {
        requests.push(new Request(input, init))
        return Response.json({
          content: [
            { type: 'thinking', thinking: 'The user wants…' },
            { type: 'text', text: 'Зберегти' },
          ],
          stop_reason: 'end_turn',
        })
      },
    })

    expect(
      await service.translate({ text: 'Save', target: 'uk' })
    ).toMatchObject({ text: 'Зберегти' })

    const request = requests[0]
    expect(request?.url).toBe(
      'https://opencode.ai/inference/go/anthropic/v1/messages'
    )
    expect(request?.headers.get('x-api-key')).toBe('go-key')
    expect(request?.headers.get('anthropic-version')).toBe('2023-06-01')
    expect(request?.headers.get('Authorization')).toBeNull()
    expect(await request?.json()).toMatchObject({
      model: 'qwen3.8-flash',
      thinking: { type: 'disabled' },
    })
  })

  test('a custom model ID goes to the chat endpoint with no model-specific fields', async () => {
    const requests: Request[] = []
    const service = createTranslationService({
      readSettings: async () => opencode('minimax-m3.1-flash'),
      fetcher: async (input, init) => {
        requests.push(new Request(input, init))
        return chatReply('Привіт')
      },
    })

    await service.translate({ text: 'Hello', target: 'uk' })

    const body = await requests[0]?.json()
    expect(body.model).toBe('minimax-m3.1-flash')
    expect(body).not.toHaveProperty('thinking')
    expect(body).not.toHaveProperty('reasoning_effort')
  })

  test('names any catalog language in the prompt, including ones Azure and DeepL lack', async () => {
    const requests: Request[] = []
    const service = createTranslationService({
      readSettings: async () => opencode('deepseek-v4.1-flash'),
      fetcher: async (input, init) => {
        requests.push(new Request(input, init))
        return chatReply('Hello')
      },
    })

    await service.translate({ text: 'Привіт', target: 'en-us' })

    const body = await requests[0]?.json()
    expect(body.messages[0].content).toStartWith(
      'Translate everything that follows into English (American).'
    )
  })

  test('asks the model to keep markup for formatted selections', async () => {
    const requests: Request[] = []
    const service = createTranslationService({
      readSettings: async () => opencode('deepseek-v4.1-flash-fast'),
      fetcher: async (input, init) => {
        requests.push(new Request(input, init))
        return chatReply('<p>Привіт.</p><p>Другий абзац.</p>')
      },
    })

    expect(
      await service.translate({
        text: '<p>Hello.</p><p>Second paragraph.</p>',
        format: 'html',
        target: 'uk',
      })
    ).toMatchObject({ format: 'html' })

    const body = await requests[0]?.json()
    expect(body.messages[0].content).toBe(
      'Translate the text in the following HTML into Ukrainian. Keep every tag exactly as it is. Return only the translated HTML, without commentary:\n\n<p>Hello.</p><p>Second paragraph.</p>'
    )
  })

  test('a translation cut off by the output limit is an error, not a partial result', async () => {
    const service = createTranslationService({
      readSettings: async () => opencode('deepseek-v4.1-flash'),
      fetcher: async () => chatReply('Частковий переклад', 'length'),
    })

    await expect(
      service.translate({ text: 'A long text', target: 'uk' })
    ).rejects.toMatchObject({ code: 'provider' })
  })

  test('an answer with only reasoning and no translation is unreadable', async () => {
    const service = createTranslationService({
      readSettings: async () => opencode('deepseek-v4.1-flash'),
      fetcher: async () =>
        Response.json({
          choices: [
            {
              message: { content: '', reasoning_content: 'Thinking…' },
              finish_reason: 'stop',
            },
          ],
        }),
    })

    await expect(
      service.translate({ text: 'Hello', target: 'uk' })
    ).rejects.toMatchObject({ code: 'provider' })
  })

  test('a model Go does not offer points to the model setting, not the key', async () => {
    const service = createTranslationService({
      readSettings: async () => opencode('deepseek-v4-flash'),
      fetcher: async () =>
        Response.json(
          { error: { message: "Model deepseek-v4-flash isn't included" } },
          { status: 400 }
        ),
    })

    await expect(
      service.translate({ text: 'Hello', target: 'uk' })
    ).rejects.toMatchObject({
      code: 'configuration',
      message:
        'OpenCode Go did not accept this model. Choose another model in Shvyd settings.',
    })
  })

  test('a rejected request that is not about the model is a provider error', async () => {
    const service = createTranslationService({
      readSettings: async () => opencode('deepseek-v4.1-flash'),
      fetcher: async () =>
        Response.json(
          { error: { type: 'MissingSessionID', message: 'private detail' } },
          { status: 400 }
        ),
    })

    await expect(
      service.translate({ text: 'Hello', target: 'uk' })
    ).rejects.toMatchObject({
      code: 'provider',
      message: 'OpenCode Go could not handle this request. Try again.',
    })
  })

  test('an exhausted Go allowance is a quota error', async () => {
    const service = createTranslationService({
      readSettings: async () => opencode('deepseek-v4.1-flash'),
      fetcher: async () => new Response('limit', { status: 402 }),
    })

    await expect(
      service.translate({ text: 'Hello', target: 'uk' })
    ).rejects.toMatchObject({ code: 'quota' })
  })

  test('language models get a longer deadline than translation APIs', async () => {
    const service = createTranslationService({
      requestTimeoutMs: 10,
      llmTimeoutMs: 200,
      readSettings: async () => opencode('deepseek-v4.1-flash'),
      fetcher: async () => {
        await Bun.sleep(40)
        return chatReply('Привіт')
      },
    })

    expect(
      await service.translate({ text: 'Hello', target: 'uk' })
    ).toMatchObject({ text: 'Привіт' })
  })

  test('changing the model cannot reuse a translation from the previous model', async () => {
    let settings = opencode('deepseek-v4.1-flash')
    let calls = 0
    const service = createTranslationService({
      readSettings: async () => settings,
      fetcher: async () => chatReply(`Привіт ${++calls}`),
    })

    await service.translate({ text: 'Hello', target: 'uk' })
    settings = opencode('deepseek-v4.1-flash-fast')
    expect(
      await service.translate({ text: 'Hello', target: 'uk' })
    ).toMatchObject({ text: 'Привіт 2', cached: false })
  })

  test('without a key, nothing is sent', async () => {
    let sent = false
    const service = createTranslationService({
      readSettings: async () => ({
        ...DEFAULT_SETTINGS,
        opencode: { key: '', model: 'deepseek-v4.1-flash-fast' },
      }),
      fetcher: async () => {
        sent = true
        return chatReply('Привіт')
      },
    })

    await expect(
      service.translate({ text: 'Hello', target: 'uk', provider: 'opencode' })
    ).rejects.toMatchObject({ code: 'configuration' })
    expect(sent).toBe(false)
  })
})
