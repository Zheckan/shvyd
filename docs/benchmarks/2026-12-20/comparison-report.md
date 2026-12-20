# Matched translation rerun, 2026-12-20

OpenCode Go added a December 14 update of DeepSeek V4.1 Flash and a separate `deepseek-v4.1-flash-fast` route. This run measures both, together with every other provider and model tested on 2026-10-02, on one input set in one session.

**DeepSeek V4.1 Flash Fast is now the fastest Go route by a wide margin.** It finished the 21-word sentence in 0.342 s, the 90-word paragraph in 0.806 s, and the 623-word passage in 4.039 s, with all 18 warm requests complete. That puts it level with Gemini 3.1 and 3.5 Flash-Lite, the fastest general LLM routes that completed every size. Azure still returns complete translations fastest at every size, and DeepL is second. Neither result changes the recommendation in [translation-options.md](../../translation-options.md).

October's best Go route, `deepseek-v4-flash`, is gone: Go now answers it with HTTP 400, "Model deepseek-v4-flash isn't included in OpenCode Go". The `deepseek-v4.1-flash` ID now serves the 1214 update, so its October numbers come from an earlier version of the model.

## What was measured

- English to Ukrainian. The same six sources as the October model comparison ([inputs-groq-paced-en-uk.json](../inputs-groq-paced-en-uk.json)): word / 4 characters, short / 18, sentence / 117 / 21 words, paragraph / 523 / 90 words, long / 1,694 / 270 words, large / 4,023 / 623 words. Each route attempted every source three times, in a shuffled order with seed 42.
- The same runners, prompts, and request settings as October, with one addition: the fast DeepSeek route disables thinking like the standard route. Persistent HTTP/1.1 connections, one request at a time per process, no local cache, no hidden retries.
- **A different machine and network.** October ran on an Apple M4 Pro / 48 GiB Mac. This run used an Intel Core i7-10510U laptop with 15 GiB on Linux and Python 3.14. Times are mostly network and provider time, but round-trip time to each provider differs between the two locations. Compare routes within this run first. The October columns below are context, not a controlled before-and-after.
- Runs, all on Sunday 2026-12-20, UTC: the Go runner from 21:31 to 21:42. Azure and DeepL, then Cohere, then Cloudflare ran in sequence from 21:34 to 21:42. Groq ran from 21:36 to 21:43, Gemini 3.1 and 3.5 Flash-Lite from 21:34 to 21:45, and Gemini 3.8 Flash from 21:41 to 21:47. These processes overlapped in time against different hosts.
- First text is the first nonempty translated text delta the client saw; reasoning deltas do not count. Azure, DeepL, and Cloudflare return the whole response at once, so they have no first-text column.
- Latency statistics exclude failed generations. HTTP 200 is not enough; the provider's normal completion reason must be present. Each cell is a median of three repeats of one source, which is enough to show large differences and failures, not tail latency.

## Full translation median, seconds

A count in parentheses means fewer than three successful attempts in that cell.

| Route | Word | Short | Sentence | Paragraph | Long | Large |
|---|---:|---:|---:|---:|---:|---:|
| Azure, automatic source | 0.042 | 0.057 | 0.136 | 0.337 | 0.356 | 0.362 |
| DeepL speed, automatic source | 0.123 | 0.145 | 0.223 | 0.623 | 0.682 | 0.737 |
| DeepL quality, automatic source | 0.106 | 0.118 | 0.197 | 0.770 | 0.718 | 1.131 |
| Groq Qwen3.8 27B | 0.059 | 0.119 | 0.191 | 0.630 | 1.360 | No completion |
| North Small Translate | 0.352 | 0.435 | 0.780 | 3.502 | 8.879 | 24.763 |
| Command R7B | 0.266 | 0.354 | 0.707 | 2.210 | 5.908 | 14.588 |
| Cloudflare M2M100 | 0.277 | 0.422 | 1.112 | 6.011 | 7.475 | 7.190 |
| Gemini 3.1 Flash-Lite | 0.522 | 0.562 | 0.455 | 0.710 | 1.388 | 3.142 |
| Gemini 3.5 Flash-Lite | 0.446 | 0.380 | 0.492 | 0.790 | 2.806 | 5.479 |
| Gemini 3.8 Flash | 2.659 (1/2) | 13.310 (1/3) | 23.128 (2/3) | 19.150 (1/3) | 22.015 (1/2) | 33.683 (1/2) |
| Go DeepSeek V4.1 Flash Fast (1214) | 0.499 | 0.562 | 0.342 | 0.806 | 1.340 | 4.039 |
| Go DeepSeek V4.1 Flash (1214) | 1.012 | 0.771 | 1.436 | 2.399 | 8.003 | 9.301 |
| Go Qwen3.8 Flash | 0.928 | 1.015 | 1.164 | 2.295 | 5.188 | 11.877 |
| Go GLM-5.3 Flash | 1.169 | 2.066 | 1.889 | 4.619 | 11.905 | 28.934 |
| Go MiMo-V2.6 Flash | 1.318 | 1.327 | 2.511 | 6.631 | 22.283 | 62.842 |

Cloudflare's long and large times are short because it drops most of the text. See the output checks below.

## First translated text median, seconds

| Route | Word | Short | Sentence | Paragraph | Long | Large |
|---|---:|---:|---:|---:|---:|---:|
| Groq Qwen3.8 27B | 0.058 | 0.062 | 0.061 | 0.104 | 0.096 | No completion |
| Command R7B | 0.231 | 0.239 | 0.238 | 0.237 | 0.232 | 0.253 |
| North Small Translate | 0.288 | 0.248 | 0.271 | 0.261 | 0.262 | 0.286 |
| Gemini 3.1 Flash-Lite | 0.519 | 0.519 | 0.371 | 0.355 | 0.386 | 0.390 |
| Gemini 3.5 Flash-Lite | 0.442 | 0.375 | 0.408 | 0.373 | 1.675 | 1.979 |
| Gemini 3.8 Flash | 2.654 (1/2) | 13.301 (1/3) | 23.065 (2/3) | 18.255 (1/3) | 19.341 (1/2) | 26.655 (1/2) |
| Go DeepSeek V4.1 Flash Fast (1214) | 0.494 | 0.552 | 0.290 | 0.471 | 0.411 | 1.024 |
| Go DeepSeek V4.1 Flash (1214) | 1.011 | 0.727 | 0.977 | 0.623 | 1.147 | 0.809 |
| Go Qwen3.8 Flash | 0.883 | 0.921 | 0.917 | 0.944 | 0.921 | 1.139 |
| Go GLM-5.3 Flash | 1.119 | 1.955 | 1.120 | 0.984 | 1.224 | 1.266 |
| Go MiMo-V2.6 Flash | 1.179 | 0.959 | 1.338 | 0.967 | 2.224 | 1.295 |

## Completion counts

| Route | Warm complete / attempts | Initial complete / attempts | Fresh complete / attempts | Warm responses with reasoning |
|---|---:|---:|---:|---:|
| Azure, automatic source | 18 / 18 | 1 / 1 | 3 / 3 | 0 |
| DeepL speed, automatic source | 18 / 18 | 1 / 1 | 3 / 3 | 0 |
| DeepL quality, automatic source | 18 / 18 | 1 / 1 | 3 / 3 | 0 |
| Groq Qwen3.8 27B | 15 / 18 | 1 / 1 | 2 / 3 | 0 |
| North Small Translate | 18 / 18 | 1 / 1 | 3 / 3 | 0 |
| Command R7B | 18 / 18 | 1 / 1 | 3 / 3 | 0 |
| Cloudflare M2M100 | 18 / 18 | 1 / 1 | 3 / 3 | 0 |
| Gemini 3.1 Flash-Lite | 18 / 18 | 1 / 1 | 3 / 3 | 0 |
| Gemini 3.5 Flash-Lite | 18 / 18 | 1 / 1 | 3 / 3 | 0 |
| Gemini 3.8 Flash | 7 / 15 | 1 / 1 | 0 / 1 | 0 |
| Go DeepSeek V4.1 Flash Fast (1214) | 18 / 18 | 1 / 1 | Not run | 0 |
| Go DeepSeek V4.1 Flash (1214) | 18 / 18 | 1 / 1 | Not run | 0 |
| Go Qwen3.8 Flash | 18 / 18 | 1 / 1 | Not run | 0 |
| Go GLM-5.3 Flash | 18 / 18 | 1 / 1 | Not run | 5 |
| Go MiMo-V2.6 Flash | 18 / 18 | 1 / 1 | Not run | 6 |

The cloud runner's initial request is the short text; the Go runner's is the paragraph. The Go runner has no fresh-connection series.

Groq's four failures are all the 623-word passage. Each stream ended with `finish_reason: length` after about 3,090 characters, because the account allows 1,000 output tokens per minute and the request ceiling is set to fit it. October had the same limit.

Gemini 3.8 Flash was overloaded. Of 15 warm attempts, four returned HTTP 503 "This model is currently experiencing high demand" and four hit the 30-second socket timeout without text. The runner skips a route for the rest of a round after three failures, which is why it made 15 attempts instead of 18. Its successes took 13 to 34 seconds, except one 2.7-second word. The fresh-connection request then returned HTTP 429 for the free tier's 20 generate requests per day for this model.

GLM and MiMo returned short reasoning preambles despite their settings. GLM sent 36 to 38 reasoning characters in five word and short responses. MiMo sent 61 to 95 characters in six sentence and long responses. Neither DeepSeek route nor Qwen returned any reasoning.

## Changes since October

These rows select the same six sources and three repeats from the October runs listed in [comparison-summary.json](comparison-summary.json). For routes outside October's model comparison, the October figures come from runs on larger corpora, filtered to these six texts.

| Route | Sentence, Oct → Dec | Paragraph, Oct → Dec | Large, Oct → Dec |
|---|---:|---:|---:|
| Azure, automatic source | 0.157 → 0.136 | 0.481 → 0.337 | 0.398 → 0.362 |
| DeepL speed, automatic source | 0.242 → 0.223 | 0.758 → 0.623 | 1.007 → 0.737 |
| DeepL quality, automatic source | 0.281 → 0.197 | 1.003 → 0.770 | 1.315 → 1.131 |
| Groq Qwen3.8 27B | 0.261 → 0.191 | 0.444 → 0.630 | Not measured both times |
| North Small Translate | 0.331 → 0.780 | 1.023 → 3.502 | 6.303 → 24.763 |
| Command R7B | 0.722 → 0.707 | 2.267 → 2.210 | 14.557 → 14.588 |
| Cloudflare M2M100 | 1.159 → 1.112 | 5.230 → 6.011 | 5.446 → 7.190 |
| Gemini 3.1 Flash-Lite | 0.832 → 0.455 | 1.798 → 0.710 | 4.662 → 3.142 |
| Gemini 3.5 Flash-Lite | 0.641 → 0.492 | 1.199 → 0.790 | 3.884 → 5.479 |
| Gemini 3.8 Flash | 5.686 → 23.128 | 4.254 → 19.150 | 5.130 → 33.683 |
| Go DeepSeek V4 Flash, reasoning off | 0.587 → removed | 1.030 → removed | 5.218 → removed |
| Go DeepSeek V4.1 Flash Fast (1214) | New → 0.342 | New → 0.806 | New → 4.039 |
| Go DeepSeek V4.1 Flash (pre-1214 → 1214) | 1.488 → 1.436 | 2.365 → 2.399 | 10.206 → 9.301 |
| Go Qwen3.8 Flash | 1.650 → 1.164 | 4.400 → 2.295 | 18.079 → 11.877 |
| Go GLM-5.3 Flash | 0.596 → 1.889 | 9.375 → 4.619 | No completion → 28.934 |
| Go MiMo-V2.6 Flash | 2.205 → 2.511 | 7.255 → 6.631 | 56.891 → 62.842 |

The fast DeepSeek route beats October's V4 Flash at all six sizes.

North Small Translate slowed sharply on long text, from 6.3 to 24.8 seconds for the 623-word passage. Its first text still arrives in under 0.3 seconds, so the streaming rate dropped, not the start time. Command R7B, on the same Cohere account and endpoint, did not change.

GLM-5.3 Flash completed all three 623-word requests this time; in October all three timed out. Its short requests got slower, though: the sentence went from 0.596 to 1.889 seconds.

Gemini 3.1 Flash-Lite is now faster than 3.5 Flash-Lite on the long and large passages, which reverses October's order there.

## OpenCode Go catalog and cost

The [catalog snapshot](model-discovery-212831/catalog.json) taken at 21:28 UTC lists:

- `deepseek-v4.1-flash` as "DeepSeek V4.1 Flash 1214", released 2026-12-14, with reasoning effort `low`, `high`, or `max` and no on/off toggle listed. The request still accepted `thinking.type=disabled`, and all 19 responses reported zero reasoning tokens.
- `deepseek-v4.1-flash-fast` as "DeepSeek V4.1 Flash 1214 Fast", released 2026-12-15, with the same description and a reasoning toggle. For the word, short, and sentence sources the two routes returned identical translations. Longer sources varied between repeats.
- Base URLs under `/inference/go/openai/v1` and `/inference/go/anthropic/v1`. The `/zen/go/v1` paths the runner uses still work. Three short requests on each path to the fast route took 0.49 to 0.85 s and 0.50 to 0.69 s. The runner stays on `/zen/go/v1` to match October.

Each Go response reports an `allowance` figure in its usage block. The 19 fast-route requests used 0.0308 allowance; the same 19 requests on the standard route used 0.0031. The fast route costs about ten times as much of the Go allowance for the same text. At this volume both are small, but heavy translation use would spend the plan ten times faster on the fast route. Go's documented scope is coding-agent traffic; see [additional-providers.md](../../additional-providers.md).

The catalog also lists flash-class models that this run did not test, including `minimax-m3.1-flash`, `hy4-flash`, `glm-5.3-fast`, `claude-haiku-5-5`, and `muse-ember-1.1`.

## Output checks

This study measures speed and normal completion, not translation accuracy. A script compared each successful warm output with the median output length of all routes for the same source, and counted non-Cyrillic letters. It flags outputs shorter than 80% or longer than 125% of that median, or under 90% Cyrillic.

Only Cloudflare M2M100 was flagged. In every round its long output was 40% of the median length and its large output 15%: it omits most of the source, as it did in October. Every other route's outputs were in range. For the sentence, all routes gave close equivalents of "You can choose another language from the menu. Your choice will be saved for the next time you open the browser." Command R7B again had a grammar error ("Ваше вибір").

## Live extension check

The tables above time a script calling each provider directly. To see what a reader gets, the released Shvyd extension translated the same six texts in a real browser (Helium, based on Chromium 159, on macOS) through the shared Azure relay. [live-check.html](live-check.html) holds the texts and times each translation from the click on Shvyd's Translate button to the moment the translation appears in its popup. It makes no provider calls itself; serve it over `http` or `https`, because Shvyd does not run on `file://` pages.

| Text | Extension, via relay | Azure direct, median above | Difference |
| --- | ---: | ---: | ---: |
| Word, first request | 0.212 | 0.042 | +0.170 |
| Short phrase | 0.126 | 0.057 | +0.069 |
| Sentence | 0.176 | 0.136 | +0.040 |
| Paragraph | 0.397 | 0.337 | +0.060 |
| Long | 0.418 | 0.356 | +0.062 |
| Large | 0.405 | 0.362 | +0.043 |

Each text was translated once, so these are single samples on another computer, not medians. The extension, the relay hop, and drawing the popup add about 40 to 70 ms. The first request adds about 0.17 s more, probably for waking Shvyd's background worker and opening a new connection. Every output was complete.

## Failures and archived attempts

Every attempt is kept in the raw files. The summary selects the latest finished run for each route; these other runs are archived:

- [cloud-213102](cloud-213102/results.json): the first attempt ran all ten cloud variants in one process. That runner sends one request at a time across all its variants, so each 30-second Gemini 3.8 request held up the others. DeepL's idle keep-alive connections closed during the wait, and its next requests failed in about 1.5 ms with `RemoteDisconnected`, a client-side artifact rather than a DeepL failure. I stopped the run and split providers into separate processes.
- [cloud-213418](cloud-213418/results.json): Groq stopped after HTTP 429. The runner had not debited the 1,000 tokens of the truncated large generation from its output-token budget, because it only counted successful responses. The runner now debits every HTTP 200 response, a regression test covers it, and [cloud-213643](cloud-213643/results.json) is the corrected run.
- [cloud-213430](cloud-213430/results.json): Gemini 3.8 Flash's readiness request returned HTTP 503 high demand. The retry is [cloud-214145](cloud-214145/results.json).

DeepL's usage endpoint reported 0 of 1,000,000 characters before this session, compared with 134,668 after the October runs. Either the allowance reset or the key changed since then; this run does not show which.

## Archive and reproduction

- [Azure and DeepL](cloud-213412/results.json), [Cohere](cloud-213609/results.json), [Cloudflare](cloud-214104/results.json), [Groq](cloud-213643/results.json), [Gemini 3.1 and 3.5 Flash-Lite](cloud-213424/results.json), [Gemini 3.8 Flash](cloud-214145/results.json).
- [All five Go models](go-213105/results.json).
- [Summary with per-size medians, P95, settings, failure details, October baselines, source hashes, and archived attempts](comparison-summary.json).
- [OpenCode Go catalog](model-discovery-212831/catalog.json).

```sh
python3 -m unittest scripts.test_benchmark_cloud scripts.test_benchmark_opencode_go
I=docs/benchmarks/inputs-groq-paced-en-uk.json
python3 scripts/benchmark-cloud.py --inputs $I --rounds 3 \
  --variants azure-auto,deepl-latency_optimized-auto,deepl-quality_optimized-auto
python3 scripts/benchmark-cloud.py --inputs $I --rounds 3 --variants cohere-north-stream,cohere-r7b-stream
python3 scripts/benchmark-cloud.py --inputs $I --rounds 3 --variants cloudflare-m2m100-en
python3 scripts/benchmark-cloud.py --inputs $I --rounds 3 --variants groq-qwen-stream
python3 scripts/benchmark-cloud.py --inputs $I --rounds 3 --gemini-interval 15 \
  --variants gemini-flash-lite-stream,gemini-3.5-flash-lite-stream
python3 scripts/benchmark-cloud.py --inputs $I --rounds 3 --gemini-interval 15 \
  --variants gemini-3.8-flash-stream
python3 scripts/benchmark-opencode-go.py --inputs $I --rounds 3 \
  --models glm-5.3-flash,mimo-v2.6-flash,deepseek-v4.1-flash,deepseek-v4.1-flash-fast,qwen3.8-flash
```

Run slow routes, especially Gemini 3.8 Flash, in their own process so they do not hold up the others. Add `--env path/to/.env` when running from a Git worktree, which has no `.env` of its own. Each command creates a new timestamped raw archive. No key appears in the results, the summary, or this report.
