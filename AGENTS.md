# Repository instructions

## Current model comparison tables

- Include a model row only after every required column has a measured value. Omit rows with missing, unmeasured, or pending cells.
- Within a comparison table, each column must use the same denominator and evaluation conditions for every row. Verify dataset or suite revision, seed, exact problem set and scored count, generation and thinking limits, context window, harness version, and measurement method. Keep results from different conditions, including higher-token reruns, partial reruns, and different harnesses, in `results/` or a separate table with its own conditions. Footnotes cannot make those results comparable.
- State the denominator in the column header or as `N/D` in every cell. State the shared evaluation conditions directly below the table.
- Keep the current comparison in the canonical [English README](README.md), [Japanese README](docs/README.ja.md), and [operating guidelines](docs/operations.md) synchronized.
- Place archived and retired models in a separate archive section.

### 日本語要約

現行比較には全項目を実測したモデルだけを載せる。列ごとに分母・問題セット・評価条件をそろえ、分母は列見出しまたは各セル、共通条件は表の直下に明記する。条件の異なる再計測は `results/` または別表に記録する。英語版 README を正本として日本語版と運用方針の現行表を同期し、引退モデルは別のアーカイブに置く。
