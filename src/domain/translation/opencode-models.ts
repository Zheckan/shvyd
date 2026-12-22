/**
 * OpenCode Go models Shvyd offers. Kept free of imports so settings parsing can
 * use it without pulling in the translation request code.
 */
export type OpenCodeApi = 'chat' | 'messages'

export type OpenCodeBenchmark = {
  /** Seconds to the complete translation; medians of three rounds on 2026-12-20. */
  seconds: { sentence: number; paragraph: number; large: number }
  /** Share of the 65 outputs that passed the accuracy checks on 2026-12-21. */
  checksPassed: number
  /** Texts, out of `texts`, that came back identical in all five rounds. */
  sameEveryRun: number
  texts: number
  /** How much more of the Go allowance one request uses, when it differs. */
  allowance?: string
}

export type OpenCodeModel = {
  id: string
  name: string
  api: OpenCodeApi
  /** Send `thinking: disabled`, as the benchmark did. Unknown models get defaults. */
  reasoningOff: boolean
  benchmark?: OpenCodeBenchmark
}

/**
 * The quickest Go models in docs/benchmarks/2026-12-20 and their accuracy and
 * consistency in docs/benchmarks/2026-12-21. Fastest first.
 */
export const OPENCODE_MODELS: readonly OpenCodeModel[] = [
  {
    id: 'deepseek-v4.1-flash-fast',
    name: 'DeepSeek V4.1 Flash Fast',
    api: 'chat',
    reasoningOff: true,
    benchmark: {
      seconds: { sentence: 0.342, paragraph: 0.806, large: 4.039 },
      checksPassed: 64 / 65,
      sameEveryRun: 10,
      texts: 13,
      allowance: 'Uses about 10 times as much of the Go allowance per request',
    },
  },
  {
    id: 'deepseek-v4.1-flash',
    name: 'DeepSeek V4.1 Flash',
    api: 'chat',
    reasoningOff: true,
    benchmark: {
      seconds: { sentence: 1.436, paragraph: 2.399, large: 9.301 },
      checksPassed: 1,
      sameEveryRun: 11,
      texts: 13,
    },
  },
  {
    id: 'qwen3.8-flash',
    name: 'Qwen3.8 Flash',
    api: 'messages',
    reasoningOff: true,
    benchmark: {
      seconds: { sentence: 1.164, paragraph: 2.295, large: 11.877 },
      checksPassed: 61 / 65,
      sameEveryRun: 9,
      texts: 13,
    },
  },
]

export const DEFAULT_OPENCODE_MODEL = 'deepseek-v4.1-flash-fast'

const MODEL_ID = /^[a-z0-9][a-z0-9._-]{0,79}$/i

export function isOpenCodeModelId(value: unknown): value is string {
  return typeof value === 'string' && MODEL_ID.test(value)
}

/** A listed model, or any other Go model ID sent with default settings. */
export function openCodeModel(id: string): OpenCodeModel {
  return (
    OPENCODE_MODELS.find((model) => model.id === id) ?? {
      id,
      name: id,
      api: 'chat',
      reasoningOff: false,
    }
  )
}
