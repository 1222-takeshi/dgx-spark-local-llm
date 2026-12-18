# Comparison-table rules / 比較表のルール

## English

Owner policy, 2026-12-17/18. Apply these rules whenever adding or updating comparison results in this repository.

- Every row in the same comparison table must have every required case and column complete. For each comparison column, all rows must use identical denominators and evaluation conditions: method, suite/dataset version, problem set, scored count, token and thinking limits, context length, and harness version. If a column contains multiple cases (such as thinking off / thinking on), match the conditions for each corresponding case across all rows.
- Never mix exception conditions (such as 40K thinking reruns), missing values, or mismatched denominators into the same comparison column. Footnotes, caveat notes, and parenthetical annotations do not make such a mixture acceptable.
- Put exception experiments, partial runs, and results measured under different conditions in a separate section or in `results/` run records, outside the main comparison table.
- Omit any row with missing, unmeasured, or pending required cells until all required measurements are complete. Do not add pending placeholders.
- Keep `README.md` and `docs/README.ja.md` synchronized, together with `docs/operations.md` wherever it presents the current comparison.
- The standard comparison model set is shared by `dgx-spark-local-llm` and `autonomy-agent-bench` (owner decision, 2026-12-18):
  - Home Spark: DeepSeek-V4.1-Flash-1214 EXL3 1.55bpw.
  - Home Spark: DeepSeek-V4.1-Flash-1214 1-bit (UD-IQ1_S).
  - Office 2x Spark: DeepSeek-V4.1-Flash-1214.
  - Qwen4-35B-A3B.
  - Qwen3.8 Flash Next.
  - Ornith.
  - Claude Sonnet 5.5.
- Evaluate the same model set in both repositories. A model without complete measurements under the common conditions is simply omitted from the comparison table until ready; do not invent results or add pending rows.

## 日本語

オーナー方針（2026-12-17/18）。このリポジトリで比較結果を追加・更新するときは、以下を適用する。

- 同じ比較表に載せる全行は、必須の全ケース・全列が完了していなければならない。比較する同じ列では、全行の分母と評価条件（評価方法、スイート・データセットのバージョン、問題集合、採点件数、トークン上限・思考上限、コンテキスト長、ハーネスのバージョン）を一致させる。思考なし / 思考ありなど複数ケースを含む列では、対応する各ケースの条件を全行で一致させる。
- 40K 思考での再実行などの例外条件、欠測値、分母の異なる結果を、同じ比較列に混在させない。脚注・但し書き・括弧書きを付けても認めない。
- 例外実験・部分実行・条件の異なる結果は、主比較表の外にある別セクション、または `results/` の実行記録に置く。
- 必須セルに欠測・未測定・計測待ちがある行は、全測定が完了するまで比較表から除外する。計測待ちのプレースホルダーも載せない。
- `README.md` と `docs/README.ja.md` を同期し、`docs/operations.md` に現行比較を掲載する場合も同期する。
- 標準比較モデル集合は `dgx-spark-local-llm` と `autonomy-agent-bench` で共通とする（オーナー決定、2026-12-18）。
  - 自宅 Spark: DeepSeek-V4.1-Flash-1214 EXL3 1.55bpw。
  - 自宅 Spark: DeepSeek-V4.1-Flash-1214 1-bit (UD-IQ1_S)。
  - 会社 2x Spark: DeepSeek-V4.1-Flash-1214。
  - Qwen4-35B-A3B。
  - Qwen3.8 Flash Next。
  - Ornith。
  - Claude Sonnet 5.5。
- 両リポジトリで同じモデル集合を評価する。共通条件での全測定が揃っていないモデルは、揃うまで比較表に載せない。結果を捏造せず、計測待ちの行も追加しない。
