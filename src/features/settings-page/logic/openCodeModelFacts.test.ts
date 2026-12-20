import { expect, test } from 'bun:test'
import { openCodeModelFacts } from './openCodeModelFacts'

test('summarizes measured speed, accuracy and repeatability in plain words', () => {
  expect(
    openCodeModelFacts({
      seconds: { sentence: 0.342, paragraph: 0.806, large: 11.877 },
      checksPassed: 0.94,
      sameEveryRun: 10,
      texts: 13,
      allowance: 'Uses about 10 times as much of the Go allowance per request',
    })
  ).toEqual([
    'Sentence 0.34 s · paragraph 0.81 s · 4,000 characters 11.9 s',
    'Passed 94% of accuracy checks · same output on every run for 10 of 13 texts',
    'Uses about 10 times as much of the Go allowance per request',
  ])
})

test('a model without a measurement says so', () => {
  expect(openCodeModelFacts(undefined)).toEqual([
    "Not measured by Shvyd. Sent with the model's default settings.",
  ])
})
