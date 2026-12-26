# dgx-spark-local-llm

[日本語版 (Japanese)](docs/README.ja.md)

Evaluation results, operating guidelines, and reproducible benchmarks for local LLMs running on **one or two** NVIDIA DGX Spark systems (GB10, 128 GB of unified memory each).

> This repository is still being prepared for wider use. The publication checklist is below.

## Model Comparison & Operating Policy (Updated 2026-12-20)

The owner's approved model set is shown together under [AGENTS.md](AGENTS.md). Context limits are deployment settings, not measured usable lengths; differences do not exclude a model. `-` means unmeasured, unverified for this configuration, or incompatible with the column's conditions. No values are extrapolated.

| Model | Nodes | Context Limit (tokens) | Basics (/150) | Tool Eval (/100; p1 / p2 / p4) | Long (/4) | Coding 4K off (/60) | Coding 16K on (/60) | Math (/24) | Doc Review (/16) | Decode Speed (1x / multi tok/s) |
|---|---:|---:|---|---|---|---|---|---|---|---|
| DeepSeek-V4.1-Flash-1214 (EXL3) | 2 | 1,048,576 | 145/150 | 92 / - / - | 4/4 | 35/60 | 50/60 | - | - | 126.17–127.39 / 190.71–193.36 (p8) |
| DeepSeek-V4-Flash-Vision-Exp | 2 | - | 143/150 | - / 94 / 93 | 4/4 | 33/60 | 32/60 | 16/24 | 12/16 | 69.83–70.43 / 186.98–195.48 (p4) |
| DeepSeek-V4.1-Flash-1214 (EXL3 1.55bpw) | 1 | 1,048,576 | 142/150 | 91 / 90 / 91 | 4/4 | 36/60 | 49/60 | - | - | 97.06–99.71 / 169.25–170.08 (p4) |
| Qwen4-35B-A3B | 1 | 929,792 | 140/150 | 89 / 91 / 87 | 4/4 | 28/60 | 32/60 | 19/24 | 14/16 | 57.05–57.15 / 149.19–154.16 (p4) |
| Qwen3.8-Flash-Next (FP4) | 1 | - | 142/150 | - / - / - | 4/4 | 38/60 | 35/60 | 19/24 | 12/16 | 98.09–99.62 / 101.66–106.67 (p4) |
| Claude Sonnet 5.5 (Cloud) | - | - | 148/150 | - / - / - | - | 55/60 | - | - | - | - / - |

- Sources: [2-node EXL3](results/2026-12-17/README.md), [2-node Vision](results/2026-12-20/office-deepseek-vision.md), [1-node EXL3](results/2026-12-19/README.md), [Qwen4](results/2026-12-19/home-qwen4-35b-a3b.md), [Flash Next](results/2026-12-20/home-qwen38-flash-next.md), [Sonnet archive](results/RESULTS.md). Cloud node count is not applicable; its context limit and other missing axes are not recorded. Both EXL3 Math/Doc Review cells are unverified in these deployment records. Vision and Flash Next context limits are not established by the supplied raw records; a successful Long run does not establish a limit.
- Basics uses the fixed suite; Long uses the original needle-update cases. Coding uses the fixed LiveCodeBench manifest, with separate output limits and thinking modes as labeled. Sonnet's recorded result belongs to the historical 4K-off run; no 16K-on value is inferred.
- Tool Eval uses the standard suite and full scoring denominator. Entries are CLI scores for p1/p2/p4 (client concurrency). Vision p1 is excluded because its raw denominator differs; Flash Next has this issue at all three levels. Their reported scores are retained only in individual records. 2-node EXL3 p2/p4 were not recorded. Qwen4 p4 failed its safety gate; see the record.
- Math and Doc Review use thinking on, max_tokens=4096, axis v1.1.3, prompt/grader v2. Denominators include truncations: Vision Math has 8 and Doc Review 1; Flash Next has 5 and 2; Qwen4 has 2 and 1, respectively. These are completed attempts, not missing measurements. Thinking-off values are kept in the individual records.
- Decode speed is the range of recorded trials, with aggregate multi-request throughput and concurrency explicitly labeled. Concurrency differs across deployments. Qwen4 and Vision use the direct DecodeBench wave driver without a dedicated warmup; EXL3 uses a warmup. These are deployment measurements, not an identical-protocol speed ranking. Flash Next's supplied speed log does not establish its warmup procedure.
- Keep difficult orchestration in the cloud, run one model per system, and retain memory headroom. See [operating guidelines](docs/operations.md).

### Reference Results

Historical measurements and alternative quantizations remain separate from the approved primary model set. The coding pairs below are 4K off / 16K on; no extended-thinking rerun is substituted.

| Model | Basics (/150) | Tool Eval (/100) | Long | Coding (/60; off / on) | Decode (1x / multi tok/s) | Record |
|---|---|---|---|---|---|---|
| Ornith-1.5-35B-A3B | 142/150 | 93 | 4/4 | 28 / 33 | ≈97 / ≈345 (p8) | [Archive](results/RESULTS.md) |
| Qwen3.8-27B | 141/150 | 94 | 4/4 | 30 / 39 | ≈78–123 / ≈322 (p8) | [Archive](results/RESULTS.md) |
| Claude Haiku 5.5 | 150/150 | - | - | 54 / - | - / - | [Archive](results/RESULTS.md) |
| DeepSeek-V4.1-Flash-1214 (UD-IQ1_S, 1-bit GGUF) | 145/150 | 88 | - | 37 / 48 | 8.56–9.04 / 8.84–8.90 (p8 queued) | [Record](results/2026-12-17/home-deepseek-1bit.md) |

The archive's original speed protocol is not fully verified. The 1-bit deployment has a lower context limit; shortened Long inputs do not replace the original cases. The [older Flash Next run](results/2026-10-18/README.md) remains a separate historical record.

- Separate bench (not comparable with the tables above): [2026-12-16 single-Spark record](results/2026-12-16/README.md) (Japanese).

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
