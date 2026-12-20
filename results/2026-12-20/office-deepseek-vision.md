# 会社 DGX Spark 2 台: DeepSeek-V4-Flash-Vision-Exp（2026-12-20 確定）

生データルートの識別子は `office-vision-bench-20261219/`。基礎・長文脈・Tool Eval・思考なし追加軸は `results/`、Coding 最終行・Decode・思考あり追加軸は `rerun-20261220/` を採用。初回の失敗行を成功扱いしない。

Context上限は `-`。提供記録では完全な設定値を確定できないため、長文脈の成功から推定しない。以下の出典は上記ルートからの相対パス。リポジトリには集計だけを収録する。

## 基礎・長文脈・Coding

| 評価 | 正答 / 全対象 | 読み込み行数 | 出典 |
|---|---|---:|---|
| 基礎 | 143/150 | 150 | `results/basics/basics-c1.jsonl` |
| 長文脈（原題） | 4/4 | 4 | `results/long/long-c1.jsonl` |
| Coding 4K off | 33/60 | 112 | `rerun-20261220/code/code-off-c1.jsonl` |
| Coding 16K on | 32/60 | 65 | `rerun-20261220/code/code-on-c1.jsonl` |

問題 ID ごとの最終行を採用。Coding は既存の固定 LiveCodeBench manifest の問題 ID 集合と一致することを照合し、最終行に実行基盤エラーがないことを確認した。4K off と 16K on の生成上限を保持し、別上限の再実行値を加算しない。

## Tool Eval

v2.8.0、標準シナリオ、temperature=0、max_tokens=16384、timeout=120 秒、最大 8 ターン。CLI の表示スコアと元の分母をそのまま保存する。

| 並列 | CLI /100 | 元の得点 | 主表への掲載 | 出典 |
|---:|---:|---|---|---|
| 1 | 92 | 103/112 | -（分母不整合） | `results/tooleval/p1.json` |
| 2 | 94 | 130/138 | 可 | `results/tooleval/p2.json` |
| 4 | 93 | 129/138 | 可 | `results/tooleval/p4.json` |

p1 のレポートは TC-47〜TC-59 の 13 件を採点から除外し、56/69 件相当の分母となっている。p2/p4 は 138 点満点。p1 の CLI 92 を標準列へ転記しない。

## Math / Doc Review

軸 v1.1.3、プロンプト/採点 v2。temperature=0、top_p=1、seed=1234、max_tokens=4096。思考なし timeout=300 秒、思考あり timeout=900 秒。主表は思考ありを採用。分母には打ち切りを含め、採点できた件数だけで正答率を計算しない。

| 軸 | 思考 | 正答 / 全対象 | 採点済み | 打ち切り | 欠測 | 出典 |
|---|---|---|---:|---:|---:|---|
| reasoning_math | なし | 1/24 | 24 | 0 | 0 | `results/axes/office-reasoning_math.jsonl` と同名 `.summary.json` |
| doc_review | なし | 9/16 | 16 | 0 | 0 | `results/axes/office-doc_review.jsonl` と同名 `.summary.json` |
| reasoning_math | あり | 16/24 | 16 | 8 | 0 | `rerun-20261220/axes-thinkon/office-reasoning_math.jsonl` と同名 `.summary.json` |
| doc_review | あり | 12/16 | 15 | 1 | 0 | `rerun-20261220/axes-thinkon/office-doc_review.jsonl` と同名 `.summary.json` |

思考ありのランナー終了コードは打ち切りを反映しているが、全対象の試行記録は揃っている。`dsll-axes/` と `dsll-axes-thinkon/` はハーネス実装であり、mock や他モデルの過去記録は今回の得点に混ぜない。

## Decode速度

各条件の合計 decode tok/s。主表は単並列と p4 の試行範囲を使用し、p2 は本記録に保持する。end-to-end の値で代用しない。

| 並列 | 試行 | 合計 tok/s | 失敗ストリーム |
|---:|---:|---:|---:|
| 1 | 1 | 69.83 | 0 |
| 1 | 2 | 70.43 | 0 |
| 2 | 1 | 115.18 | 0 |
| 2 | 2 | 113.5 | 0 |
| 4 | 1 | 186.98 | 0 |
| 4 | 2 | 195.48 | 0 |

`tools/decode.mjs` は sparkDash `9e3f0172` の `runConcurrencyWave()` を直接呼び、生成上限 400。専用ウォームアップなし。初回 `results/speed/decodebench.log` の失敗後、再実行の JSONL を採用した。

## 出典の照合用 SHA-256

同名ファイルの再実行による差を追跡するため、採用時点のファイルを識別する。

| 相対ファイル | SHA-256 |
|---|---|
| `results/basics/basics-c1.jsonl` | `abe1687cd3dda11dfab2d267ecf9b31fc9f087584c331f1703c78ed053f16780` |
| `results/long/long-c1.jsonl` | `d3a583f0807db0d2c8090a90d0eb225a9f81ceb94913b194c6956f076f0eb969` |
| `rerun-20261220/code/code-off-c1.jsonl` | `9637fdabb8b7ea14174c687d855dbeac83c2abd221913746e1aedc251f77ff43` |
| `rerun-20261220/code/code-on-c1.jsonl` | `0738df881049b9f0068b6990942435cb5db6bc3a512f8db60d1194eadfc0d9dd` |
| `results/tooleval/p1.json` | `0c0677bc8df6be858edd9e2c8c76e22ea1552c25f366745a4da073868223c519` |
| `results/tooleval/p2.json` | `44094f927bb1ccc997a8c5320a01ddeaa037250e01fa02af832feb98f6231569` |
| `results/tooleval/p4.json` | `c4f8024da6be2f0d091beac557382404dfab1c650a3fea9cd14ec4c5c2b03f22` |
| `results/axes/office-reasoning_math.jsonl` | `877051cdbac172a9a3969716952b7964d4fd6a145892bb0457b7b79a72e2c0da` |
| `results/axes/office-reasoning_math.jsonl.summary.json` | `4c68a80c7977e577eb159f98e6e0808a6e47d71d6e106fcbe8a83c562097a18b` |
| `results/axes/office-doc_review.jsonl` | `95a2de3264c2fa671f01de5b30c3ca4d4eac4c0e317b62df56ff6425b205de95` |
| `results/axes/office-doc_review.jsonl.summary.json` | `272ed93b4d2076365c37515a513da51baf15114e3f00cec47a9d16ad247591a8` |
| `rerun-20261220/axes-thinkon/office-reasoning_math.jsonl` | `c914b0092cbf6a3629559c4006cb87a7ab174fa891d2e2619b244a6acbcec723` |
| `rerun-20261220/axes-thinkon/office-reasoning_math.jsonl.summary.json` | `325f00bac30a33c4518566e77e97d20700bc368703fcd01b250cb8a50d1a4930` |
| `rerun-20261220/axes-thinkon/office-doc_review.jsonl` | `a9e3d6e03c67cb702c1255562261b9ffffd9b22d930970fb1bc3cba8a9bea857` |
| `rerun-20261220/axes-thinkon/office-doc_review.jsonl.summary.json` | `2c717eeef880dfff16f56988b9afd1e24709ede8fb3eab49eae5a879cf23ad66` |
| `rerun-20261220/speed/decodebench.jsonl` | `54d405e07d3c681bf91515f4681aaee0fea08c36569272c1dca62823271aa12e` |
