# dgx-spark-local-llm

[日本語版 (Japanese)](docs/README.ja.md)

Evaluation results, operating guidelines, and reproducible benchmarks for local LLMs running on **one or two** NVIDIA DGX Spark systems (GB10, 128 GB of unified memory each).

> This repository is still being prepared for wider use. The publication checklist is below.

## Model Comparison & Operating Policy (Updated 26/12/17)

| Model | Role | Basics (150 questions) | Tool Eval | Long context (cases passed /4) | Coding, passes /60 (thinking off / 16K thinking) | Decode speed (1 request / 8 combined) |
|---|---|---|---|---|---|---|
| Ornith-1.5-35B-A3B | **Default always-on model** (T1) | 94.7% | 93 | 4/4 | 28 / 33 | ≈97 / ≈345 tok/s |
| Qwen3.8-27B | Coding-focused T1 | 94.0% | 94 | 4/4 | 30 / 39 | ≈78–123 / ≈322 tok/s |
| DeepSeek-V4.1-Flash-1214 (EXL3, 2-node) | Long context and coding | 96.7% | 92 | 4/4 | 35 / 50 | 126.2–127.4 / 190.7–193.4 tok/s |

Basics used six categories of 25 questions each. Long context used four cases at nominal 32K and 128K input lengths. Coding reports LiveCodeBench passes with generation limits of 4,096 tokens (thinking off) and 16,384 tokens (thinking on). The October runs used one Spark and the December run used two. Full alignment of the evaluation conditions remains unverified. [October results](results/RESULTS.md), [December results](results/2026-12-17/README.md)

- **Keep T0 orchestration in the cloud.** Use cloud models for difficult design work and problem solving.
- Run one model per system and keep at least 15% of total memory free.
- See the [benchmark results](results/RESULTS.md) and [operating guidelines](docs/operations.md).

## Repository Layout

| Path | Contents |
|---|---|
| `results/` | Aggregated benchmark results (raw data excluded) |
| `docs/operations.md` | Agent concurrency, memory requirements, model selection, and known pitfalls |
| `docs/survey/` | Dated surveys with source links and confidence levels |
| `harness/` | Basic capability (`basics/`) and coding (`code/`) evaluation harnesses |
| `scripts/spark/` | Spark model launch scripts with container images pinned by digest |
| `CONTRIBUTING.md` | Repository scope, contribution workflow, and CI policy |

## Reproducing the Benchmarks

- The basic evaluation harness (`harness/basics/runner.mjs`) uses sparkDash's `server/collectors/qualitySuite.js` to generate and score questions. Supply your own copy of that dependency in `./server/collectors/`.
- The repository excludes LiveCodeBench problem statements and tests. Use `harness/code/prepare.py` and `manifest.json` to retrieve the dataset at the recorded revision and seed.
- Run evaluations in streaming mode. In non-streaming mode, Node's `fetch` can time out on responses that take more than 300 seconds.

## Publication Checklist

- [x] Hostnames, usernames, and absolute paths are replaced with placeholders such as `<spark-host>`. Verified with `scripts/ci/check-public.mjs` and a Git history search.
- [x] The `check-public` key and token checks and a Git history search passed. The only matches were dummy tokens used in tests.
- [x] Third-party problem statements, test cases, and raw JSONL results are excluded.
- [x] Code and documentation are licensed under [Apache-2.0](LICENSE).
- [x] Unverified external information is attributed and marked as unverified.
- [ ] Some commits from 2026-10-20 or earlier use regular email addresses. The owner approved keeping the history as-is. Use a GitHub noreply address for future commits.

## Archived models

On 2026-12-17, we moved Gemma and Nemotron from the current comparison to this archive.

| Model | Role | Basics | Tool Eval | Long context | Coding (thinking off / 16K thinking) | Decode speed (1 request / 8 combined) |
|---|---|---|---|---|---|---|
| Gemma-4-26B-A4B | Drafting with thinking off (T2) | 52.7%※ | 93 | 32K and 64K, 1/2 each | 37 / 24 | ≈30 / ≈195 tok/s |
| Nemotron-3.5-Lightning 30B | Fast information gathering and formatting (T2) | 81.3% | 88 | 4/4 (about 160K tokens) | 29 / 25 | ≈94 / ≈290 tok/s |

※ Responses truncated at the output limit count against Gemma's score.

- See the [2026-10-18 evaluation of Nemotron Bolt and Flash Next FP4 QAD](results/2026-10-18/README.md) for measurement conditions, API limitations, and the reproduction manifest.
