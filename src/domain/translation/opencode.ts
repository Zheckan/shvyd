import { isRecord } from '@/utils/isRecord'
import { openCodeModel } from './opencode-models'
import { TranslationError, type TranslationFormat } from './translation'

// The base URLs Go's model catalog lists for its OpenAI and Anthropic formats.
const BASE_URL = 'https://opencode.ai/inference/go'

function prompt(text: string, format: TranslationFormat, language: string) {
  return format === 'html'
    ? `Translate the text in the following HTML into ${language}. Keep every tag exactly as it is. Return only the translated HTML, without commentary:\n\n${text}`
    : `Translate everything that follows into ${language}. Return only the translation, without commentary:\n\n${text}`
}

export function openCodeRequest({
  key,
  model: id,
  session,
  text,
  format,
  language,
}: {
  key: string
  model: string
  /** Go asks every client for a stable `x-opencode-session` ID. */
  session: string
  text: string
  format: TranslationFormat
  /** The target language's English name. */
  language: string
}): { url: string; headers: Record<string, string>; body: unknown } {
  const model = openCodeModel(id)
  const body = {
    model: model.id,
    temperature: 0,
    // Ukrainian takes more tokens than characters only rarely; this leaves room
    // for a full 10,000-character selection without inviting runaway output.
    max_tokens: Math.min(8192, Math.max(1024, text.length)),
    ...(model.reasoningOff ? { thinking: { type: 'disabled' } } : {}),
    messages: [{ role: 'user', content: prompt(text, format, language) }],
  }

  if (model.api === 'messages') {
    return {
      url: `${BASE_URL}/anthropic/v1/messages`,
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'x-opencode-session': session,
      },
      body,
    }
  }

  return {
    url: `${BASE_URL}/openai/v1/chat/completions`,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${key}`,
      'x-opencode-session': session,
    },
    body,
  }
}

/**
 * A browser header rule that names Shvyd in Go requests, as Go asks clients to
 * do. Chromium ignores a User-Agent passed to `fetch`. Only requests started by
 * the extension match, so opencode.ai pages keep the browser's User-Agent.
 */
export function openCodeUserAgentRule({
  extensionId,
  version,
}: {
  extensionId: string
  version: string
}) {
  return {
    id: 1,
    condition: {
      urlFilter: `|${BASE_URL}/`,
      initiatorDomains: [extensionId],
      resourceTypes: ['xmlhttprequest' as const],
    },
    action: {
      type: 'modifyHeaders' as const,
      requestHeaders: [
        {
          header: 'User-Agent',
          operation: 'set' as const,
          value: `Shvyd/${version}`,
        },
      ],
    },
  }
}

function unreadable(message: string): TranslationError {
  return new TranslationError('provider', message)
}

const CUT_OFF =
  'The translation was cut off before it finished. Select less text and try again.'

/** The translated text of a chat or Messages reply, never its reasoning. */
export function readOpenCodeText(payload: unknown, modelId: string): string {
  let text: string
  let stop: unknown

  if (openCodeModel(modelId).api === 'messages') {
    if (!isRecord(payload) || !Array.isArray(payload.content)) {
      throw unreadable('OpenCode Go returned an unreadable translation.')
    }

    const blocks: unknown[] = payload.content

    text = blocks
      .map((block) =>
        isRecord(block) &&
        block.type === 'text' &&
        typeof block.text === 'string'
          ? block.text
          : ''
      )
      .join('')
    stop = payload.stop_reason

    if (stop === 'max_tokens') {
      throw unreadable(CUT_OFF)
    }
  } else {
    const choice: unknown =
      isRecord(payload) && Array.isArray(payload.choices)
        ? payload.choices[0]
        : undefined
    const message = isRecord(choice) ? choice.message : undefined

    if (!isRecord(choice) || !isRecord(message)) {
      throw unreadable('OpenCode Go returned an unreadable translation.')
    }

    text = typeof message.content === 'string' ? message.content : ''
    stop = choice.finish_reason

    if (stop === 'length') {
      throw unreadable(CUT_OFF)
    }
  }

  if (!text.trim()) {
    throw unreadable('OpenCode Go returned an empty translation.')
  }

  return text.trim()
}
