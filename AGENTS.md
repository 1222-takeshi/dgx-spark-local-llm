# Repository instructions

## Current model comparison tables

- Use one current comparison table for all node counts. Put the number of hardware nodes in a dedicated `Nodes` column immediately after `Role`.
- Include a model row only after every required column has a measured value. Omit rows with missing, unmeasured, or pending cells.
- Use identical denominators and evaluation conditions across every row in each benchmark column. Verify the measurement method, dataset or suite version, seed, exact problem set, scored count, generation and thinking token limits, context length, and harness version. Measure decode speed with DecodeBench.
- Keep caveats about unverified or differing conditions out of the comparison table and its footnotes. Re-measure values that lack matching conditions before listing them, or keep those results in `results/`.
- State denominators in the column headers. Put only a short statement of shared evaluation conditions and source links directly below the table.
- Keep the current comparison in the canonical [English README](README.md), [Japanese README](docs/README.ja.md), and [operating guidelines](docs/operations.md) synchronized.
- Place archived and retired models in a separate archive section.

### 日本語要約

- ハードウェアの台数にかかわらず、現行比較は一つの表にまとめる。`役割` の直後に専用の `台数` 列を置く。
- 必須項目をすべて実測したモデルだけを掲載する。
- 各評価列は全行で分母と評価条件を統一する。測定方法、データセットまたは評価スイートのバージョン、シード、問題セット、採点件数、生成と推論のトークン上限、コンテキスト長、ハーネスのバージョンを確認する。デコード速度は DecodeBench で測る。
- 未検証や条件の違いを表や脚注で補足しない。条件を満たさない値は同一条件で再計測してから掲載するか、`results/` に記録する。
- 分母は列見出しに明記する。表の直下には共通の評価条件を簡潔に記し、出典へのリンクを添える。
- 英語版 README を正本として日本語版と運用方針の現行表を同期し、引退モデルは別のアーカイブに置く。
