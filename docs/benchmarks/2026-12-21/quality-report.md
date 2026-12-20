# Translation accuracy and run-to-run consistency, 2026-12-21

Earlier reports measured speed. This one asks two other questions about every route from the [2026-12-20 rerun](../2026-12-20/comparison-report.md): is the translation right, and does the same text come back the same way when you ask again?

**Azure, both DeepL modes and Cloudflare M2M100 returned the same output on every run.** Among the LLM routes, Gemini 3.1 Flash-Lite came closest, with 12 of 13 texts identical across five runs. Go DeepSeek V4.1 Flash and Groq Qwen3.8 27B followed with 11, and Go DeepSeek V4.1 Flash Fast with 10. Gemini 3.5 Flash-Lite varied most, with only 6 of 13 texts identical.

**Azure, DeepL, Cohere North Small Translate, Groq Qwen3.8 27B, Go DeepSeek V4.1 Flash and Gemini 3.5 Flash-Lite passed every check.** DeepSeek V4.1 Flash Fast missed one of 65, with an answer the checks did not foresee (see [Where the checks are wrong](#where-the-checks-are-wrong)). Cloudflare M2M100 and Command R7B translated idioms word for word, and R7B mixed Korean and Chinese characters into a technical sentence.

Most of the variation is in idioms and word order. Every LLM route kept numbers, the URL, product names and negation intact on every run. Both DeepSeek routes returned the same paragraph all five times, while Gemini 3.5 Flash-Lite and Go Qwen3.8 Flash returned four different versions of it.

## What was measured

- English to Ukrainian, 13 texts in [inputs-quality-en-uk.json](../inputs-quality-en-uk.json): the single words "bank" and "Save", a saved-changes message, three idioms ("feeling blue", "spilled the beans", "an arm and a leg"), "river bank", "race condition" in a software sentence, a negation, a sentence with a version, date, count and URL, product names, and one UI sentence and one paragraph from the realistic set.
- Each text has a reference translation and checks. A check is a group of acceptable word stems, at least one of which must appear, or a stem that must not appear, such as "синій" in "feeling blue" or "банк" in "river bank".
- Each route translated all 13 texts in five warm rounds, shuffled with seed 42. The runners also send a cold first request and a pass on fresh connections; only the warm rounds are scored, so each text has five comparable outputs.
- No local cache in either runner. Temperature 0 on every LLM route, with the same prompt as the speed benchmarks. Go requests reuse one `x-opencode-session` per text across rounds, because Go now requires the header. Provider-side caching is uncontrolled.
- Runs on Sunday 2026-12-20 from 23:27 to 23:46 UTC, on the same Linux laptop as the 12-20 rerun. Routes ran in parallel processes against different hosts. Groq ran again from 23:30 to 23:37 after its first run hit the rate limit (see [Failures](#failures)).

Not measured: fluency or style judged by a person, other language pairs, and long-term drift. Five runs show whether a route varies, not how often a rare variant appears.

## Metrics

- **Same output every run**: texts out of 13 where every successful output was identical after normalizing apostrophes and spaces.
- **Distinct outputs per text**: the mean number of different outputs per text.
- **Run-to-run chrF**: chrF between every pair of outputs for one text, averaged over all texts. The lowest pair shows how far apart two runs can be. On short texts it falls fast even when both outputs are right: "Я сумую." against "Мені сумно." scores 13.3.
- **Checks passed**: the share of successful outputs that passed every check for their text.
- **chrF vs reference**: the mean chrF against the one reference translation. Claude wrote the references, and no native speaker has reviewed them. chrF rewards wording close to that reference, so a correct translation phrased differently scores lower. Gemini 3.1 Flash-Lite scores highest here partly because its phrasing is close to the references. Treat this column as a rough signal, not a ranking.

chrF uses character n-grams of orders 1 to 6, beta 2, with whitespace removed.

## Results

| Route | Successful runs | Same output every run | Distinct outputs per text | Run-to-run chrF, mean / lowest | Checks passed | chrF vs reference |
|---|---:|---:|---:|---:|---:|---:|
| Go DeepSeek V4.1 Flash | 65 / 65 | 11 / 13 | 1.23 | 96.3 / 36.6 | 100% | 82.3 |
| Gemini 3.5 Flash-Lite | 63 / 65 | 6 / 13 | 2.00 | 86.8 / 13.3 | 100% | 80.6 |
| DeepL quality | 65 / 65 | 13 / 13 | 1.00 | 100.0 / 100.0 | 100% | 78.9 |
| DeepL speed | 65 / 65 | 13 / 13 | 1.00 | 100.0 / 100.0 | 100% | 78.9 |
| Azure | 65 / 65 | 13 / 13 | 1.00 | 100.0 / 100.0 | 100% | 72.1 |
| Cohere North Small Translate | 65 / 65 | 9 / 13 | 1.39 | 97.4 / 60.0 | 100% | 70.5 |
| Groq Qwen3.8 27B | 65 / 65 | 11 / 13 | 1.15 | 98.6 / 75.9 | 100% | 69.0 |
| Go DeepSeek V4.1 Flash Fast | 65 / 65 | 10 / 13 | 1.31 | 95.6 / 43.0 | 98% | 81.6 |
| Go MiMo-V2.6 Flash | 65 / 65 | 8 / 13 | 1.92 | 87.4 / 11.5 | 98% | 78.6 |
| Go GLM-5.3 Flash | 65 / 65 | 9 / 13 | 1.77 | 91.0 / 16.4 | 95% | 84.8 |
| Go Qwen3.8 Flash | 65 / 65 | 9 / 13 | 1.69 | 94.8 / 33.9 | 94% | 77.9 |
| Gemini 3.1 Flash-Lite | 65 / 65 | 12 / 13 | 1.08 | 97.4 / 13.3 | 92% | 88.9 |
| Cloudflare M2M100 | 65 / 65 | 13 / 13 | 1.00 | 100.0 / 100.0 | 77% | 52.8 |
| Cohere Command R7B | 65 / 65 | 7 / 13 | 1.61 | 93.6 / 30.1 | 65% | 52.7 |

Rows are sorted by checks passed, then by chrF against the reference. The per-text table, with how many runs passed and how many versions each route produced, is in [quality-tables.md](quality-tables.md). Every output and its count is in [quality-summary.json](quality-summary.json).

## What varied

Idioms varied most, then technical wording, then word order in long sentences.

- "He eventually spilled the beans." DeepSeek V4.1 Flash answered "Зрештою він усе вибовкав." twice, "Зрештою він розкрив таємницю." twice, and "Зрештою він усе розповів." once. GLM-5.3 Flash gave four wordings in five runs. All were correct.
- "It costs an arm and a leg." MiMo-V2.6 Flash gave five different answers in five runs, from "Це коштує космічних грошей." to "Це коштує нечувано дорого."
- "The patch addresses a race condition in the background worker." MiMo-V2.6 Flash again gave five versions, one with a Russian case ending: "у фоновому воркере". Go Qwen3.8 Flash gave four, one with the misspelled verb "усунує".
- The version sentence: most LLM routes switched between "Версію 2.4.1 випущено" and "Версію 2.4.1 було випущено". Both mean the same thing.
- The 90-word paragraph: DeepSeek V4.1 Flash and Fast, Groq and Gemini 3.1 Flash-Lite returned one version every time. Gemini 3.5 Flash-Lite and Qwen3.8 Flash returned four, Cohere North, MiMo, GLM and R7B three.

Temperature 0 does not make these routes deterministic. The same request to the same model can be batched and scheduled differently on the provider's side.

In the extension, Shvyd keeps the last 32 translations in the background worker's memory, so selecting the same text again in one session shows the first answer. The browser stops an idle worker after about 30 seconds, which clears that cache, so on an LLM route the same selection later can come back worded differently.

## Errors the checks caught

- **Cloudflare M2M100** translated all three idioms literally, the same way every time: "Я відчуваю себе блакитною.", "В кінцевому підсумку він викинув бобові.", "Це коштує однієї руки і однієї ноги."
- **Cohere Command R7B** read "river bank" as a financial bank ("Банк річки стрімкий."), turned "feeling blue" into "Я відчуваю себе погано." and "spilled the beans" into "Він нарешті відвернувся." in three runs. On the race-condition sentence it returned "패치 вирішує проблему競態 в тліному робітнику." in four runs out of five, mixing Korean and Chinese into Ukrainian.
- **Go Qwen3.8 Flash** answered "an arm and a leg" with "Це коштує ціле стан." in four runs. This copies the Russian "целое состояние" and is not grammatical Ukrainian.
- **Go GLM-5.3 Flash** twice added a note the prompt asked it to leave out: "Це коштує дуже дорого. (Дослівно: «Це коштує руку й ногу».)". Once it answered "Це коштує як золоте яйце.", which does not mean the same thing.
- **Gemini 3.1 Flash-Lite** translated "race condition" as "стан перегонів" in all five runs. "Перегони" are sporting races; Ukrainian technical writing uses "стан гонитви" or "стан гонки". The check counts this as wrong, which is a judgment call.

## Where the checks are wrong

Keyword checks find literal readings and wrong senses. They do not judge grammar or style, and they cannot list every good paraphrase.

- False failures: DeepSeek V4.1 Flash Fast's "Зрештою він розколовся." ("he cracked") is a fair rendering of "spilled the beans". MiMo's "Це коштує нечувані гроші." is a fair rendering of "an arm and a leg". Both count as failures. Without them, Fast would score 100% and MiMo 100%.
- False passes: Cohere North's "Це коштує ціле статки." and MiMo's "Це коштує цілого статка." have wrong word forms (correct: "цілий статок", "цілого статку"). Qwen3.8 Flash's "усунує" is a misspelling. All three pass.
- **The checks were widened after the first scoring pass.** Correct answers failed three checks: "Ваші зміни збереглися." (the check accepted only "збережен"), "розказав", and "цілий статок" / "ціле багатство". The checks now accept the stems "зберег", "розказа", "статок" and "багатств". The texts and references did not change. The raw results record the input file's hash from before the change (`c0acd377…`). The scorer compares each sample's text with the corpus instead of the hash and reports any mismatch.

Read pass rates within a few points of each other as equal.

## Failures

- **Gemini 3.5 Flash-Lite**: two warm requests failed with HTTP 503, "This model is currently experiencing high demand" and "The service is currently unavailable". The runner does not retry, so the route has 63 of 65 outputs.
- **Groq Qwen3.8 27B**: the account now allows 10 requests a minute and 100 requests a day for this model. The first run used the old 2.1-second spacing and got HTTP 429 on its 11th request; it is kept in [quality-groq-rpm-stopped](quality-groq-rpm-stopped/results.json). The rerun with `--groq-interval 6.5` finished all five warm rounds. Its fresh-connection request then hit the daily limit, which the 12-20 rerun had already partly used that day. The Groq organization ID in the error messages is redacted.
- **Gemini 3.8 Flash** was not run. Its free tier allows 20 requests a day, fewer than the 65 this run needs, and the 12-20 rerun had already used them.
- OpenCode Go, Azure, DeepL, Cohere and Cloudflare had no failures.

OpenCode Go documents Go for coding agents, so these runs are an internal model evaluation, not an endorsement of Go as a translation service. The runner records this in each result's metadata.

## Archive and reproduction

| Run | Routes | Raw data |
|---|---|---|
| quality-azure-deepl | Azure, DeepL speed, DeepL quality | [results.json](quality-azure-deepl/results.json) |
| quality-cohere | North Small Translate, Command R7B | [results.json](quality-cohere/results.json) |
| quality-cloudflare | M2M100 1.2B | [results.json](quality-cloudflare/results.json) |
| quality-groq | Qwen3.8 27B at 6.5 s spacing | [results.json](quality-groq/results.json) |
| quality-groq-rpm-stopped | Qwen3.8 27B at 2.1 s spacing, stopped by HTTP 429 | [results.json](quality-groq-rpm-stopped/results.json) |
| quality-gemini-3.1 | Gemini 3.1 Flash-Lite | [results.json](quality-gemini-3.1/results.json) |
| quality-gemini-3.5 | Gemini 3.5 Flash-Lite | [results.json](quality-gemini-3.5/results.json) |
| quality-go-deepseek-qwen | Go DeepSeek V4.1 Flash Fast, DeepSeek V4.1 Flash, Qwen3.8 Flash | [results.json](quality-go-deepseek-qwen/results.json) |
| quality-go-glm-mimo | Go GLM-5.3 Flash, MiMo-V2.6 Flash | [results.json](quality-go-glm-mimo/results.json) |

```sh
E=/path/to/.env
I=docs/benchmarks/inputs-quality-en-uk.json
D=docs/benchmarks/YYYY-MM-DD

python3 scripts/benchmark-cloud.py --env $E --inputs $I --rounds 5 \
  --variants azure-auto,deepl-latency_optimized-auto,deepl-quality_optimized-auto \
  --output $D/quality-azure-deepl/results.json
python3 scripts/benchmark-cloud.py --env $E --inputs $I --rounds 5 \
  --variants groq-qwen-complete --groq-interval 6.5 \
  --output $D/quality-groq/results.json
python3 scripts/benchmark-opencode-go.py --env $E --inputs $I --rounds 5 \
  --models deepseek-v4.1-flash-fast,deepseek-v4.1-flash,qwen3.8-flash \
  --output $D/quality-go-deepseek-qwen/results.json

python3 scripts/score-translations.py $D/quality-*/results.json --inputs $I \
  --output $D/quality-summary.json --markdown $D/quality-tables.md
```

The other routes use the same command with `cohere-north-complete,cohere-r7b-complete`, `cloudflare-m2m100-en`, `gemini-flash-lite-complete`, `gemini-3.5-flash-lite-complete`, or `--models glm-5.3-flash,mimo-v2.6-flash`. Leave stopped runs out of the scorer's input; this summary excludes `quality-groq-rpm-stopped`.
