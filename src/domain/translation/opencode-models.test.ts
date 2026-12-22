import { describe, expect, test } from 'bun:test'
import { openCodeModel } from './opencode-models'

describe('openCodeModel', () => {
  test('a listed model keeps its measured settings', () => {
    expect(openCodeModel('qwen3.8-flash')).toMatchObject({
      api: 'messages',
      reasoningOff: true,
    })
  })

  test('another Go model is sent with default settings', () => {
    expect(openCodeModel('glm-5.3-flash')).toEqual({
      id: 'glm-5.3-flash',
      name: 'glm-5.3-flash',
      api: 'chat',
      reasoningOff: false,
    })
  })
})
