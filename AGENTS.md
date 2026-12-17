# Repository instructions

## Current model comparison tables

- Use one current comparison table for all node counts. Put the number of hardware nodes in a dedicated `Nodes` column immediately after `Role`.
- Include a model row only after every required column has a measured value. Omit rows with missing, unmeasured, or pending cells.
- Use identical denominators and evaluation conditions across every row in each benchmark column. Verify the measurement method, dataset or suite version, seed, exact problem set, scored count, generation and thinking token limits, context length, and harness version. Measure decode speed with DecodeBench.
- Use only results from runs under the stated common conditions for each column. For example, list `30 / 39` for Qwen3.8-27B coding (thinking off / 16K thinking). Record higher-limit reruns such as the 40K rerun only in `results/`.
- Keep caveats about unverified or differing conditions out of the comparison table and its footnotes. Re-measure values that lack matching conditions before listing them, or keep those results in `results/`.
- State denominators in the column headers. Put only a short statement of shared evaluation conditions and source links directly below the table.
- Keep the current comparison in the canonical [English README](README.md), [Japanese README](docs/README.ja.md), and [operating guidelines](docs/operations.md) synchronized.
- Place archived and retired models in a separate archive section.

### 現行モデル比較表

- ハードウェアの台数にかかわらず、現行比較は一つの表にまとめる。`役割` の直後に専用の `台数` 列を置く。
- 必須列のすべてに実測値がそろったモデルだけを掲載する。値が欠けているセル、未測定のセル、測定待ちのセルがある行は掲載しない。
- 各評価列は全行で分母と評価条件を統一する。測定方法、データセットまたは評価スイートのバージョン、シード、実際に出題した全問題、採点件数、生成と思考のトークン上限、コンテキスト長、ハーネスのバージョンが一致することを確認する。デコード速度は DecodeBench で測る。
- 各列には、明記した共通条件で実行した測定の結果だけを使う。例えば Qwen3.8-27B のコーディングは、思考なしと 16K 思考ありの結果 `30 / 39` を掲載する。40K など、上限を引き上げた再測定の結果は `results/` にのみ記録する。
- 未検証の条件や条件の違いに関する注記は、現行比較表やその脚注に載せない。条件を満たさない値は同一条件で再計測してから掲載するか、`results/` に記録する。
- 分母は列見出しに明記する。表の直下には、共通の評価条件の短い説明と出典へのリンクだけを置く。
- 正本の [英語版 README](README.md)、[日本語版 README](docs/README.ja.md)、[運用方針](docs/operations.md) の現行比較表を同期する。
- アーカイブ済みモデルと引退したモデルは、独立したアーカイブ節に置く。
