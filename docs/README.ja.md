# dgx-spark-local-llm

[English](../README.md)

NVIDIA DGX Spark（GB10・128GB 統合メモリ）**1 台**または **2 台構成**で動かすローカル LLM の、評価結果・運用方針・再現用ハーネスをまとめるリポジトリ。

> 公開・整備中。公開前チェックリストは下記。

## モデル比較と運用方針 (26/12/19 更新)

比較表の掲載ルールは [AGENTS.md](../AGENTS.md) に従う。以下の全行は列ごとに同一分母・同一条件で揃えている（基礎 = 150 問、Tool Eval = v2.8.0 標準 69 シナリオ・1 並列、長文脈 = 原題 32K/128K 計 4 件、コーディング = LiveCodeBench 固定 60 問・4K 思考なし / 16K 思考あり、デコード速度 = 同時 1 リクエストの decode tok/s）。

| モデル | 台数 | 役割 | 基礎（/150） | Tool Eval（/100） | 長文脈（/4） | コーディング（/60、4K思考なし / 16K思考） | デコード速度（1本） | 記録 |
|---|---:|---|---|---|---|---|---|---|
| Ornith-1.5-35B-A3B | 1 | **常駐の既定**（T1） | 94.7%（142/150） | 93 | 4/4 | 28 / 33 | ≈97 tok/s | [2026-10](../results/RESULTS.md) |
| Qwen3.8-27B | 1 | コーディング重視の T1 | 94.0%（141/150） | 94 | 4/4 | 30 / 39 | ≈78–123 tok/s | [2026-10](../results/RESULTS.md) |
| DeepSeek-V4.1-Flash-1214 (Mia EXL3) | 2 | 長文脈・コーディング | 96.7%（145/150） | 92 | 4/4 | 35 / 50 | 126.2–127.4 tok/s | [2026-12-17](../results/2026-12-17/README.md) |
| DeepSeek-V4.1-Flash-1214 (Mia EXL3 1.55bpw) | 1 | 1 台構成 DeepSeek | 94.7%（142/150） | 91 | 4/4 | 36 / 49 | 97.1–99.7 tok/s | [2026-12-19](../results/2026-12-19/README.md) |
| DeepSeek-V4.1-Flash-1214 (UD-IQ1_S, 1-bit) | 1 | 1-bit GGUF 比較 | 96.7%（145/150） | 88 | 2/4 | 37 / 48 | 8.6–9.0 tok/s | [2026-12-17〜18](../results/2026-12-17/home-deepseek-1bit.md) |

- **1-bit 量子化の要点（DGX Spark 1 台）**: Mia EXL3 1.55bpw は UD-IQ1_S 1-bit GGUF と比べて 1 本デコード速度が **約 11 倍**（97.1–99.7 vs 8.6–9.0 tok/s）と速く、1M コンテキストで原題 128K も 4/4 通過（UD-IQ1_S は 2/4）しつつ、コーディング・Tool Eval の品質を維持している。
- **ローカルに T0（難問の司令塔）は置かない。** 難しい設計・難問はクラウドへ回す。
- 1 台に載せるのは 1 モデルだけ（メモリ）。空きメモリは総量の 15% 以上を残す。
- 詳細: [results/RESULTS.md](../results/RESULTS.md)、運用方針: [docs/operations.md](operations.md)

### 並列デコードスループット

サーバー並列数条件を揃えるため、8 並列測定組と 1/2/4 並列測定組を別表に分けている。

**8 本合計デコード**（8 並列で測定したモデル）:

| モデル | 台数 | 1 本 | 8 本合計 | 記録 |
|---|---:|---|---|---|
| Ornith-1.5-35B-A3B | 1 | ≈97 tok/s | ≈345 tok/s | [2026-10](../results/RESULTS.md) |
| Qwen3.8-27B | 1 | ≈78–123 tok/s | ≈322 tok/s | [2026-10](../results/RESULTS.md) |
| DeepSeek-V4.1-Flash-1214 (Mia EXL3) | 2 | 126.2–127.4 tok/s | 190.7–193.4 tok/s | [2026-12-17](../results/2026-12-17/README.md) |
| DeepSeek-V4.1-Flash-1214 (UD-IQ1_S, 1-bit, 1 スロット) | 1 | 8.6–9.0 tok/s | 8.8–8.9 tok/s | [2026-12-17〜18](../results/2026-12-17/home-deepseek-1bit.md) |

**1 / 2 / 4 本スケーリング**（1 台 `--parallel 4` 構成）:

| モデル | 台数 | 1 本 | 2 本合計 | 4 本合計 | 記録 |
|---|---:|---|---|---|---|
| DeepSeek-V4.1-Flash-1214 (Mia EXL3 1.55bpw) | 1 | 97.1–99.7 tok/s | 134.4–141.3 tok/s | 169.3–170.1 tok/s | [2026-12-19](../results/2026-12-19/README.md) |

### 参考モデル（条件が異なる測定・一部スイートのみ）

- **クラウド参考**（[results/RESULTS.md](../results/RESULTS.md)）: Claude Sonnet 5.5 は基礎 148/150（98.7%）・コーディング 55/60、Claude Haiku 5.5 は基礎 150/150（100%）・コーディング 54/60。
- **Qwen3.8 Flash Next FP4 QAD / TensorFold**（1 台、[results/2026-10-18/README.md](../results/2026-10-18/README.md)）: 基礎 142/150（94.7%）、長文脈 4/4、コーディング 38/60（4K 思考なし）/ 35/60（16K 思考あり）、end-to-end 52.4–52.7 tok/s（1 本、decode 推定 53.3–53.8 tok/s）。Tool Eval が 68/69 件採点（TC-64 で `response_format` が HTTP 400）かつ DecodeBench 未測定のため主比較表からは除外。
- **標準モデル集合**: `Qwen4-35B-A3B` は [AGENTS.md](../AGENTS.md) の標準比較集合に含まれており、共通条件での全測定が揃い次第、主比較表に追加する。

## 構成

| パス | 内容 |
|---|---|
| `AGENTS.md` | 比較表の厳格ルールと標準比較モデル集合 |
| `results/` | 集計表（生データは含めない） |
| `docs/operations.md` | 同時 Agent 数の式、メモリ基準、モデル別の使い分け、落とし穴 |
| `docs/survey/` | 日付付きのサーベイ（出典リンクと確度つき） |
| `harness/` | 基礎（`basics/`）とコーディング（`code/`）の評価ハーネス |
| `scripts/spark/` | Spark 上のモデル起動スクリプト（イメージは digest 固定） |
| `CONTRIBUTING.md` | 役割・置くもの/置かないもの・変更手順・CI の方針 |

## 再現するときの注意

- 基礎ハーネス（`harness/basics/runner.mjs`）は、sparkDash の `server/collectors/qualitySuite.js`（問題生成と採点）に依存する。**このリポジトリには含めない**。自分の sparkDash を用意して `./server/collectors/` に置く。
- コーディングのデータ（LiveCodeBench の問題文・テスト）は含めない。`harness/code/prepare.py` と `manifest.json`（データセットのリビジョンとシード）から取得する。
- 評価はストリーミングで行う。非ストリーミングで 300 秒を超えると Node の fetch が切れる。

## 公開前チェックリスト

- [x] ホスト名・ユーザー名・絶対パスが残っていない（`<spark-host>` などのプレースホルダー）。`scripts/ci/check-public.mjs` と全履歴の検索で確認
- [x] 秘密情報の検査が通る（`check-public` の鍵・トークン規則と全履歴の検索。見つかったのはテスト用の偽トークンだけ）
- [x] 第三者データ（問題文・テストケース・生データ jsonl）を含めていない
- [x] コード・文書のライセンスは [Apache-2.0](../LICENSE)
- [x] 未検証の外部情報に出所と「未検証」を明記している
- [ ] 履歴のメールアドレスは noreply（2026-10-20 以前の一部のコミットは noreply でない。オーナーの判断でそのまま公開する。以後は noreply）

## アーカイブ済みモデル

2026-12-17 に Gemma と Nemotron を現行比較から外し、ここに移しました。

| モデル | 役割 | 基礎 | Tool Eval | 長文脈 | コーディング（思考なし / 16K思考） | デコード速度（1本 / 8本合計） |
|---|---|---|---|---|---|---|
| Gemma-4-26B-A4B | 思考なしの下書き（T2） | 52.7%※ | 93 | 32K・64K で各 1/2 | 37 / 24 | ≈30 / ≈195 tok/s |
| Nemotron-3.5-Lightning 30B | 速い収集・整形（T2） | 81.3% | 88 | 4/4 | 29 / 25 | ≈94 / ≈290 tok/s |

※ 出力が上限で打ち切られた分を含む（誤答ではない）。

- 追加評価（2026-10-18）: [Nemotron Bolt / Flash Next FP4 QAD](../results/2026-10-18/README.md)（実測条件・API制約・再現manifest）。
