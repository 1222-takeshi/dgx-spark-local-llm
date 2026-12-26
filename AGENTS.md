# Comparison-table rules / 比較表のルール

## English

Owner-approved design, 2026-12-20. This supersedes the earlier complete-row exclusion policy.

- Do not put installation-location labels such as Office / Home (オフィス / 自宅 / 会社) in public benchmark results or READMEs; identify hardware by node count only (e.g. 2-node Spark / 1-node Spark, 2 台 Spark / 1 台 Spark).
- Keep the approved primary models together in one unified comparison table: 2-node Spark DeepSeek-V4.1-Flash-1214 (EXL3) and DeepSeek-V4-Flash-Vision-Exp; 1-node Spark DeepSeek-V4.1-Flash-1214 (EXL3 1.55bpw), Qwen4-35B-A3B and Qwen3.8-Flash-Next (FP4); Cloud Claude Sonnet 5.5.
- Keep Ornith-1.5-35B-A3B, Qwen3.8-27B, Claude Haiku 5.5 and DeepSeek UD-IQ1_S 1-bit GGUF in a separate reference section.
- Required columns: Model, Nodes, Context Limit, Basics (/150), Tool Eval (/100), Long (/4), Coding 4K off (/60), Coding 16K on (/60), Math (/24), Doc Review (/16), Decode Speed (single / multi tok/s).
- Show deployment context limits in their own column and explain material differences in brief notes. Different context limits or unmeasured axes do not exclude a primary model.
- Use exactly `-` for unmeasured, incomplete, unverified or inapplicable cells. Never fabricate, extrapolate, substitute another model/configuration, or infer a context limit from a successful input length.
- Numerical cells in each quality column must use the same denominator, problem set, scoring method and corresponding token/thinking conditions. A normalized /100 label does not make different raw scoring denominators comparable. For Tool Eval, use the standard full suite and /138 points; explicitly label p1/p2/p4 and put incompatible cases as `-`, with their original scores in individual records only.
- Do not substitute extended-thinking reruns, shortened Long cases or partial-run scores into standard columns. Footnotes cannot justify mismatched denominators. Keep such experiments in individual records or a separate section.
- Math and Doc Review in the current primary table use thinking on, max_tokens=4096, axis v1.1.3 and prompt/grader v2. Include completed truncations in the full denominator and record them separately from missing attempts. Retain thinking-off results in individual records.
- For decode speed, state metric, concurrency, trial aggregation and known protocol differences (including warmup). Do not present measurements with differing protocols as an identical-condition ranking. Preserve suite/harness versions and settings in source records; mark unverifiable quality results `-`.
- Verify every new numerical result directly against raw files or existing repository records, with traceable source filenames and completion checks. Keep raw third-party data and machine-specific paths out of published files.
- Keep README.md, docs/README.ja.md and any current comparison in docs/operations.md synchronized. Historical archives remain explicitly historical. Shared evaluation work with autonomy-agent-bench must not invent results to fill gaps.

## 日本語

オーナー承認（2026-12-20）。従来の「全セル完了まで行を除外する」方針を置き換える。

- 公開ベンチマーク結果や README に Office / Home（オフィス / 自宅 / 会社）などの設置場所ラベルを記載せず、ハードウェアは台数だけで識別する（例: 2-node Spark / 1-node Spark、2 台 Spark / 1 台 Spark）。
- 主比較表は統一表とし、DGX Spark 2 台の DeepSeek-V4.1-Flash-1214 (EXL3)、DeepSeek-V4-Flash-Vision-Exp、DGX Spark 1 台の DeepSeek-V4.1-Flash-1214 (EXL3 1.55bpw)、Qwen4-35B-A3B、Qwen3.8-Flash-Next (FP4)、クラウドの Claude Sonnet 5.5 を掲載する。
- Ornith-1.5-35B-A3B、Qwen3.8-27B、Claude Haiku 5.5、DeepSeek UD-IQ1_S 1-bit GGUF は参考セクションに分離する。
- 必須列: モデル、台数、Context上限、基礎 /150、Tool Eval /100、長文脈 /4、Coding 4K off /60、Coding 16K on /60、Math /24、Doc Review /16、Decode速度（1 並列 / 多並列 tok/s）。
- Context上限は専用列に明記し、条件差を短い注記で説明する。上限の差や未測定軸だけを理由に主モデルの行を除外しない。
- 未測定・未完了・未検証・非該当セルは必ず `-`。捏造、外挿、別モデル・別構成の値の転用は禁止。通過した入力長から上限を推定しない。
- 同じ品質列の数値は分母、問題集合、採点方法、対応する生成上限・思考設定を揃える。正規化した /100 表記でも元の採点分母の違いは許容しない。Tool Eval は標準全件・138 点満点とし、p1/p2/p4 を明記。不整合ケースは `-` とし、元の得点は個別記録だけに残す。
- 思考上限延長、短縮長文脈、部分実行の得点を標準列に代入しない。脚注でも分母不一致は正当化できない。別セクションまたは個別記録に保存する。
- 現行主表の Math/Doc Review は思考あり、max_tokens=4096、軸 v1.1.3、プロンプト/採点 v2。完了した打ち切りは全対象の分母に含め、欠測と区別して記録。思考なしの結果も個別記録に残す。
- Decode は指標、並列数、試行集約方法、ウォームアップ等の既知の手順差を明示し、手順の異なる値を同一条件の順位として扱わない。スイート/ハーネス版と設定を出典記録に保持し、未検証の品質値は `-`。
- 新規数値は生データまたは既存リポジトリ記録と直接照合し、出典ファイル名と完了確認を残す。第三者の生データやマシン固有パスは公開ファイルに含めない。
- README.md、docs/README.ja.md、docs/operations.md の現行比較を同期する。履歴は明示して保持。autonomy-agent-bench との共通評価でも欠測を捏造で埋めない。
