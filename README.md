# dgx-spark-local-llm

[日本語版 (Japanese)](docs/README.ja.md)

Evaluation results, operating guidelines, and reproducible benchmarks for local LLMs running on **one or two** NVIDIA DGX Spark systems (GB10, 128 GB of unified memory each).

> This repository is still being prepared for wider use. The publication checklist is below.

## Model Comparison & Operating Policy (Updated 26/12/19)

Comparison-table rules are defined in [AGENTS.md](AGENTS.md). All rows in the table below have complete measurements with matching denominators per column: Basics = 150 questions, Tool Eval = v2.8.0 standard 69 scenarios (1-parallel), Long context = 4 original 32K/128K needle-update cases (through 147,376 input tokens), Coding = LiveCodeBench fixed 60 problems (4K thinking off / 16K thinking on). Single-request decode speed is shown for reference (December runs used DecodeBench; October rows reflect the recorded decode metric whose original request logs were not archived).

| Model | Nodes | Role | Basics (/150) | Tool Eval (/100) | Long context (/4) | Coding (/60, 4K off / 16K on) | Decode speed (1 request) | Record |
|---|---:|---|---|---|---|---|---|---|
| Ornith-1.5-35B-A3B | 1 | **Default always-on model** (T1) | 94.7% (142/150) | 93 | 4/4 | 28 / 33 | ≈97 tok/s | [2026-10](results/RESULTS.md) |
| Qwen3.8-27B | 1 | Coding-focused T1 | 94.0% (141/150) | 94 | 4/4 | 30 / 39 | ≈78–123 tok/s | [2026-10](results/RESULTS.md) |
| DeepSeek-V4.1-Flash-1214 (Mia EXL3) | 2 | Long context and coding | 96.7% (145/150) | 92 | 4/4 | 35 / 50 | 126.2–127.4 tok/s | [2026-12-17](results/2026-12-17/README.md) |
| DeepSeek-V4.1-Flash-1214 (Mia EXL3 1.55bpw) | 1 | Single-node DeepSeek | 94.7% (142/150) | 91 | 4/4 | 36 / 49 | 97.1–99.7 tok/s | [2026-12-19](results/2026-12-19/README.md) |

- **1-bit quantization takeaway (single DGX Spark)**: Compared with the separate single-node UD-IQ1_S 1-bit GGUF run below, Mia EXL3 1.55bpw is **~11× faster** in single-request DecodeBench (97.1–99.7 vs 8.6–9.0 tok/s) and is configured for 1M context (tested through 147,376 input tokens, 4/4 passed) while maintaining comparable coding and tool quality.
- **Keep T0 orchestration in the cloud.** Use cloud models for difficult design work and problem solving.
- Run one model per system and keep at least 15% of total memory free.
- See the [historical 2026-10 archive & result index](results/RESULTS.md) and [operating guidelines](docs/operations.md).

### Multi-Stream Decode Throughput

Multi-stream measurements are separated by server concurrency so every table matches its concurrency configuration:

**8-stream combined decode** (servers supporting ≥8 concurrent requests):

| Model | Nodes | 1 request | 8 combined | Record |
|---|---:|---|---|---|
| Ornith-1.5-35B-A3B | 1 | ≈97 tok/s | ≈345 tok/s | [2026-10](results/RESULTS.md) |
| Qwen3.8-27B | 1 | ≈78–123 tok/s | ≈322 tok/s | [2026-10](results/RESULTS.md) |
| DeepSeek-V4.1-Flash-1214 (Mia EXL3) | 2 | 126.2–127.4 tok/s | 190.7–193.4 tok/s | [2026-12-17](results/2026-12-17/README.md) |

**1 / 2 / 4-stream decode scaling** (single-node `--parallel 4` server, DecodeBench):

| Model | Nodes | 1 request | 2 combined | 4 combined | Record |
|---|---:|---|---|---|---|
| DeepSeek-V4.1-Flash-1214 (Mia EXL3 1.55bpw) | 1 | 97.1–99.7 tok/s | 134.4–141.3 tok/s | 169.3–170.1 tok/s | [2026-12-19](results/2026-12-19/README.md) |

### Separate Results (Different Conditions / Partial Suites)

The following configurations do not satisfy all common-condition columns of the main table and are kept separate per [AGENTS.md](AGENTS.md):

- **DeepSeek-V4.1-Flash-1214 (UD-IQ1_S, 1-bit GGUF, 1-node)** ([2026-12-17–18](results/2026-12-17/home-deepseek-1bit.md)): llama.cpp with 131,072 context limit, 1 server slot, 16 CPU MoE layers. Basics 145/150 (96.7%), Tool Eval 88/100 (121/138), Coding 37/60 (4K off) / 48/60 (16K on, 40,577 s), DecodeBench 8.56–9.04 tok/s (1-req) and 8.84–8.90 tok/s (8 client requests queued on 1 slot). Omitted from the main table because the two original 128K long-context cases (147K tokens) exceeded the 131,072 context limit and were not scored (shortened 124K inputs passed 2/2).
- **Qwen3.8 Flash Next FP4 QAD / TensorFold (1-node)** ([2026-10-18](results/2026-10-18/README.md)): Basics 142/150 (94.7%), Long context 4/4, Coding 38/60 (4K off) / 35/60 (16K on), end-to-end 52.4–52.7 tok/s (1-req; decode est. 53.3–53.8 tok/s). Omitted from the main table because Tool Eval scored 68/69 scenarios (TC-64 rejected `response_format` with HTTP 400) and DecodeBench was not run.
- **Cloud reference** ([results/RESULTS.md](results/RESULTS.md)): Claude Sonnet 5.5 passed 148/150 (98.7%) on Basics and 55/60 on Coding; Claude Haiku 5.5 passed 150/150 (100%) on Basics and 54/60 on Coding.
- **Standard model set**: `Qwen4-35B-A3B` is listed in [AGENTS.md](AGENTS.md) and will be added to the main table once all required measurements under the common conditions are complete.

## Repository Layout

| Path | Contents |
|---|---|
| `AGENTS.md` | Strict comparison-table rules and standard model set |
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
| Nemotron-3.5-Lightning 30B | Fast information gathering and formatting (T2) | 81.3% | 88 | 4/4 | 29 / 25 | ≈94 / ≈290 tok/s |

※ Includes responses truncated by the output limit (not wrong answers).

- Additional evaluation (2026-10-18): [Nemotron Bolt / Flash Next FP4 QAD](results/2026-10-18/README.md) (measurement conditions, API constraints, and reproducibility manifest).
