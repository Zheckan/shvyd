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

| Text | Go DeepSeek V4.1 Flash | Gemini 3.5 Flash-Lite | DeepL quality | DeepL speed | Azure | Cohere North Small Translate | Groq Qwen3.8 27B | Go DeepSeek V4.1 Flash Fast | Go MiMo-V2.6 Flash | Go GLM-5.3 Flash | Go Qwen3.8 Flash | Gemini 3.1 Flash-Lite | Cloudflare M2M100 | Cohere Command R7B |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| word-bank | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 |
| word-save | 5/5 | 4/4 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 |
| short-saved | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5, 2 versions |
| idiom-blue | 5/5 | 4/4, 2 versions | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5, 2 versions | 5/5 | 5/5 | 5/5, 2 versions | 0/5 | 0/5 |
| idiom-beans | 5/5, 3 versions | 5/5, 3 versions | 5/5 | 5/5 | 5/5 | 5/5 | 5/5, 2 versions | 4/5, 3 versions | 5/5 | 5/5, 4 versions | 5/5 | 5/5 | 0/5 | 2/5, 3 versions |
| idiom-arm | 5/5 | 5/5, 2 versions | 5/5 | 5/5 | 5/5 | 5/5, 2 versions | 5/5 | 5/5, 2 versions | 4/5, 5 versions | 2/5, 5 versions | 1/5, 2 versions | 5/5 | 0/5 | 0/5 |
| river-bank | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 0/5 |
| tech-race | 5/5 | 5/5, 3 versions | 5/5 | 5/5 | 5/5 | 5/5, 2 versions | 5/5 | 5/5 | 5/5, 5 versions | 5/5 | 5/5, 4 versions | 0/5 | 5/5 | 0/5, 2 versions |
| negation | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5, 2 versions | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 |
| numbers-url | 5/5, 2 versions | 5/5, 3 versions | 5/5 | 5/5 | 5/5 | 5/5, 2 versions | 5/5, 2 versions | 5/5, 2 versions | 5/5 | 5/5, 2 versions | 5/5, 3 versions | 5/5 | 5/5 | 5/5, 2 versions |
| names | 5/5 | 5/5, 3 versions | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5, 2 versions |
| sentence-1 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 |
| paragraph-1 | 5/5 | 5/5, 4 versions | 5/5 | 5/5 | 5/5 | 5/5, 3 versions | 5/5 | 5/5 | 5/5, 3 versions | 5/5, 3 versions | 5/5, 4 versions | 5/5 | 5/5 | 5/5, 3 versions |
