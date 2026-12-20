import type { OpenCodeBenchmark } from '@/domain/translation/opencode-models'

function seconds(value: number): string {
  return `${value < 1 ? value.toFixed(2) : value.toFixed(1)} s`
}

/** Lines shown under a model choice: speed, accuracy, and any extra cost. */
export function openCodeModelFacts(
  benchmark: OpenCodeBenchmark | undefined
): string[] {
  if (!benchmark) {
    return ["Not measured by Shvyd. Sent with the model's default settings."]
  }

  const { sentence, paragraph, large } = benchmark.seconds
  const lines = [
    `Sentence ${seconds(sentence)} · paragraph ${seconds(paragraph)} · 4,000 characters ${seconds(large)}`,
    `Passed ${Math.round(benchmark.checksPassed * 100)}% of accuracy checks · same output on every run for ${benchmark.sameEveryRun} of ${benchmark.texts} texts`,
  ]

  return benchmark.allowance ? [...lines, benchmark.allowance] : lines
}
