# Translation options and prototype recommendation

Updated 2026-12-21. The timings below come from the 2026-12-20 matched rerun on an Intel Core i7-10510U / 15 GiB Linux laptop, and the accuracy notes from the 2026-12-21 quality run on the same laptop. Earlier measurements were collected on 2026-10-02 from an Apple M4 Pro / 48 GiB Mac. All translate English to Ukrainian.

## Working recommendation

**Use a dedicated translation API for the first prototype: Azure as the default, with DeepL as a selectable alternative.** The prototype now implements this choice. See the [setup and development guide](../README.md).

Shvyd also accepts an OpenCode Go key, for people who already pay for Go. Settings list the three quickest Go models with their measured speed and accuracy, and accept any other Go model ID. OpenCode's terms allow Go for each user's own use, so Shvyd offers it only with the user's own key. Azure stays the default because it is faster at every measured size.

Azure best fits the priorities of fast complete translations, lightweight client code, and a useful recurring free allowance. DeepL is worth keeping because it handled our sampled idioms more naturally. Start its alternative route with `latency_optimized`; the tested speed and quality modes produced identical outputs on those idioms, while quality mode took longer on the realistic passages.

The choice is about the API contract as well as the model. A dedicated service accepts text and language parameters directly. A general LLM requires a translation prompt, generation settings, streamed-output handling, and completion checks. Providers can offer NMT and LLM translation behind the same service: Azure now supports both, but its default is standard NMT, and our tested requests did not select an LLM deployment. See the [Azure API overview](https://learn.microsoft.com/en-us/azure/ai-services/translator/text-translation/2026-06-06/overview).

## What our practical choices are

| Choice                                               | Proposed role                              | Why consider it                                                                                       | Main limitation observed                                                                                                                               |
| ---------------------------------------------------- | ------------------------------------------ | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Azure Translator, standard NMT                       | Default for the prototype                  | Fast completed results across the tested sizes; automatic source detection in the translation request | Some idiom wording was awkward                                                                                                                         |
| DeepL, latency optimized                             | Selectable alternative                     | More natural wording on our small idiom sample; completed the full realistic repeated corpus          | Slower than Azure; the configured free allowance is finite                                                                                             |
| Groq, Qwen3.8 27B, reasoning off                     | Optional short-text streaming experiment   | Fastest observed first text for the matched paragraph; competitive completion time                    | Account output limits prevented reliable repeated large-text tests                                                                                     |
| Gemini 3.5 Flash-Lite, minimal thinking              | General LLM alternative if needed          | All 18 selected warm requests completed, covering all six sizes                                       | Slower complete translations than Azure and DeepL in the matched samples                                                                               |
| Cohere North Small Translate                         | Translation-focused LLM alternative        | Starts text quickly; natural handling of the sampled idioms                                           | Long translations take much longer to finish: 24.8 s for 623 words in December, up from 6.3 s in October; trial and production terms need to fit usage |
| OpenCode Go, DeepSeek V4.1 Flash Fast, reasoning off | Opt-in provider with the user's own Go key | Fastest Go route measured; close to Gemini Flash-Lite at every size in the December rerun             | Uses about ten times the Go allowance of the standard route; needs the user's own Go subscription                                                      |

North Small Translate is a purpose-built generative translation model, between the usual dedicated NMT service and a general chat model. Its [official documentation](https://docs.cohere.com/docs/north-small-translate-1.0) describes free-tier access and separate commercial terms. The working model ID in our account was `north-small-translate-09-2026`.

OpenCode Go's intended use and subscription limits are described in its [official documentation](https://opencode.ai/docs/go/). The Go benchmarks used direct cloud API requests, not CLI inference. Their results do not establish the speed of the same model through a different host.

## Comparable timings

Seconds, medians of three successful warm repeats of each identical source, all from the [2026-12-20 rerun](benchmarks/2026-12-20/comparison-report.md). The sentence has 21 words, the paragraph 90 words, and the large passage 623 words. The routes ran in one session, in overlapping processes against different hosts. Service load and provider caching were not controlled. The rerun report also lists the October numbers, which came from a different machine and network.

| Route                                      | Sentence complete |     Paragraph first text | Paragraph complete |      Large passage complete |
| ------------------------------------------ | ----------------: | -----------------------: | -----------------: | --------------------------: |
| Azure, automatic source                    |             0.136 | 0.337, complete response |              0.337 |                       0.362 |
| DeepL speed, automatic source              |             0.223 | 0.623, complete response |              0.623 |                       0.737 |
| DeepL quality, automatic source            |             0.197 | 0.770, complete response |              0.770 |                       1.131 |
| Groq Qwen3.8 27B                           |             0.191 |                    0.104 |              0.630 | Cut off by the output limit |
| North Small Translate                      |             0.780 |                    0.261 |              3.502 |                      24.763 |
| Gemini 3.1 Flash-Lite                      |             0.455 |                    0.355 |              0.710 |                       3.142 |
| Gemini 3.5 Flash-Lite                      |             0.492 |                    0.373 |              0.790 |                       5.479 |
| Go DeepSeek V4.1 Flash Fast, reasoning off |             0.342 |                    0.471 |              0.806 |                       4.039 |

Azure and DeepL return complete responses on the tested routes; the other rows stream. Starting text quickly can make a popup feel responsive, but it does not mean the translation is finished. Groq shows that LLMs are not universally slower: it starts text in about 0.1 seconds and finishes the sentence faster than DeepL. The account's 1,000-output-token limit cut off every large request.

These are service-call timings, including network and response reading, not extension click-to-visible measurements. A longer passage being faster than a paragraph in one provider's sample is not a general rule. The small matched sample does not establish a stable latency ranking or independent translation-quality score.

The earlier dedicated-provider comparison covered 18 distinct texts, three at each of six sizes, repeated three times. Azure, both DeepL modes, and North completed all 54 warm requests per variant. The model comparisons use one source at each size, repeated three times. Both datasets remain available rather than treating their sample counts as interchangeable.

## Accuracy and consistency

The [2026-12-21 quality run](benchmarks/2026-12-21/quality-report.md) translated 13 short texts five times on every route, with no local cache. Each text targets one kind of error: an idiom read literally, the wrong sense of "bank", a dropped negation, broken numbers or a URL, or mangled product names.

- Azure and both DeepL modes passed every check and returned the same text every run.
- Go DeepSeek V4.1 Flash, Groq Qwen3.8 27B, North Small Translate and Gemini 3.5 Flash-Lite also passed every check. Go DeepSeek V4.1 Flash Fast passed 64 of 65; its one miss was a fair paraphrase the checks did not list.
- LLM routes at temperature 0 still reworded idioms and technical terms between runs. Gemini 3.1 Flash-Lite returned the same text on 12 of 13 texts, both DeepSeek routes and Groq on 10 or 11, and Gemini 3.5 Flash-Lite on only 6.
- Cloudflare M2M100 and Command R7B translated idioms word for word. R7B also read "river bank" as a financial bank and mixed Korean and Chinese characters into one sentence.

The checks look for keywords, and Claude wrote the reference translations without review by a native speaker. Treat the results as a screen for literal and wrong-sense errors, not as a quality ranking.

## Free usage and setup

- **Azure F0: 2 million characters per month.** This is the strongest recurring free allowance among our recommended routes. See [Azure Translator pricing](https://azure.microsoft.com/en-us/pricing/details/translator/).
- **DeepL API Developer: 1 million characters total, without a monthly reset.** It is useful for evaluation and initial personal use, but should not be treated as an ongoing monthly free budget. See [DeepL API plans](https://support.deepl.com/hc/en-us/articles/360021200939-DeepL-API-plans).
- LLM free tiers and subscription limits differ by account and model. Our actual quota failures are recorded in the reports; a successful benchmark does not guarantee an unlimited free production route.
- Google Cloud Translation and Cerebras remain skipped at the user's request because their onboarding did not fit the preferred setup. No speed result is claimed for either. Gemini's developer API was tested separately from Google Cloud Translation.

Provider credentials and setup instructions are in [api-keys.md](api-keys.md). Keys belong in the ignored `.env`, outside documentation and results.

## Other tested routes

- Gemini 3.8 Flash was overloaded in the December rerun: 7 of 15 warm attempts completed, taking 13 to 34 seconds, and the rest returned HTTP 503 or timed out. In October it was slower than 3.5 Flash-Lite and completed 14 of 18. The free tier allows this account 20 requests per day for the model.
- Go GLM-5.3 Flash completed the 623-word passage in December, in a median 28.9 seconds, after all three large requests timed out in October. Its sentence took 1.9 seconds, up from 0.6. Raycast's Vercel route was not measured, so this is not a result for Raycast.
- Go dropped DeepSeek V4 Flash, October's best Go route, by December 2026. The standard `deepseek-v4.1-flash` route, which now serves the 1214 update, Qwen3.8 Flash, and MiMo-V2.6 Flash were slower than the V4.1 Fast route at every size.
- Command R7B had translation errors and slow long-text completion. Cloudflare M2M100 omitted source content in at least 24 of 54 warm responses in October, and dropped most of the long and large passages in every December round. MyMemory had weaker sampled idiom handling. None is recommended as the default from this evidence.

## First prototype scope

Build the Chromium extension around the requested interaction: select text, click the small translation button, and read the result in a larger popup. Default the target to Ukrainian and remember the last chosen target language. Use Azure automatic source detection in the same request, and expose DeepL as an alternative provider.

The popup opens immediately and populates when the translation arrives. A bounded in-memory cache reuses repeat selections, keyed by source text, target language, provider, and, for OpenCode Go, model. It clears when the background worker restarts. The benchmark deliberately used no local cache.

The next useful validation is the real Helium extension: measure click to visible translation, including worker startup, messaging, network, and rendering. Review Ukrainian outputs on actual reading selections as well. Those results should decide whether the default needs changing.

## Future ideas

Offline mode and a tiny open-weight browser LLM remain speculative, outside the first prototype. Their usefulness is unproven, and they may be dropped entirely. The discussion, local test evidence, and unanswered questions are saved in [future.md](future.md).

## Evidence

- [Local engines and original short-text results](benchmarks/2026-10-02/report.md)
- [Azure, DeepL, and Cohere comparison, including actual idiom outputs](benchmarks/2026-10-02/cloud-report.md)
- [Groq, earlier Gemini, and Cloudflare results and quota failures](benchmarks/2026-10-02/additional-cloud-report.md)
- [New Gemini and five OpenCode Go models](benchmarks/2026-10-02/model-comparison-report.md)
- [December matched rerun of every cloud route, including Go DeepSeek V4.1 Flash Fast](benchmarks/2026-12-20/comparison-report.md)
- [Accuracy and run-to-run consistency of every cloud route](benchmarks/2026-12-21/quality-report.md)
- [Model-size research and browser-LLM opinion](benchmarks/2026-10-02/model-research.md)
- [All dated runs and reproduction instructions](benchmarks/README.md)
