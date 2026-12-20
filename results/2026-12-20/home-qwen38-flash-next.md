# 自宅 DGX Spark 1 台: Qwen3.8-Flash-Next (FP4)（2026-12-20 確定）

生データルートの識別子は `flashnext-results-ro-20261220/`。今回のコピーを直接集計し、過去の同名モデルの結果で補完しない。`chain.log` と `smoke.json` で TensorFold FP4 のモデル ID `qwen3.8-flash-next-fp4` を確認。

Context上限は `-`。提供記録では完全な設定値を確定できないため、長文脈の成功から推定しない。以下の出典は上記ルートからの相対パス。リポジトリには集計だけを収録する。

## 基礎・長文脈・Coding

| 評価 | 正答 / 全対象 | 読み込み行数 | 出典 |
|---|---|---:|---|
| 基礎 | 142/150 | 150 | `basics/basics-c1.jsonl` |
| 長文脈（原題） | 4/4 | 4 | `long/long-c1.jsonl` |
| Coding 4K off | 38/60 | 60 | `code/code-off-c1.jsonl` |
| Coding 16K on | 35/60 | 60 | `code/code-on-c1.jsonl` |

問題 ID ごとの最終行を採用。Coding は既存の固定 LiveCodeBench manifest の問題 ID 集合と一致することを照合し、最終行に実行基盤エラーがないことを確認した。4K off と 16K on の生成上限を保持し、別上限の再実行値を加算しない。

## Tool Eval

v2.8.0、標準シナリオ、temperature=0、max_tokens=16384、timeout=120 秒、最大 8 ターン。CLI の表示スコアと元の分母をそのまま保存する。

| 並列 | CLI /100 | 元の得点 | 主表への掲載 | 出典 |
|---:|---:|---|---|---|
| 1 | 86 | 117/136 | -（分母不整合） | `tooleval/p1.json` |
| 2 | 86 | 117/136 | -（分母不整合） | `tooleval/p2.json` |
| 4 | 86 | 117/136 | -（分母不整合） | `tooleval/p4.json` |

全並列で TC-64 が HTTP 400（structured output 非対応）となり、採点対象は 68/69、136 点満点。CLI 86 を標準 138 点満点の比較列へ転記しない。元の `tooleval/p1-report/`、`p2-report/`、`p4-report/` のレポートにも除外理由がある。

## Math / Doc Review

軸 v1.1.3、プロンプト/採点 v2。temperature=0、top_p=1、seed=1234、max_tokens=4096。思考なし timeout=300 秒、思考あり timeout=900 秒。主表は思考ありを採用。分母には打ち切りを含め、採点できた件数だけで正答率を計算しない。

| 軸 | 思考 | 正答 / 全対象 | 採点済み | 打ち切り | 欠測 | 出典 |
|---|---|---|---:|---:|---:|---|
| reasoning_math | なし | 0/24 | 24 | 0 | 0 | `axes/home-reasoning_math.jsonl` と同名 `.summary.json` |
| doc_review | なし | 13/16 | 16 | 0 | 0 | `axes/home-doc_review.jsonl` と同名 `.summary.json` |
| reasoning_math | あり | 19/24 | 19 | 5 | 0 | `axes-thinkon/home-reasoning_math.jsonl` と同名 `.summary.json` |
| doc_review | あり | 12/16 | 14 | 2 | 0 | `axes-thinkon/home-doc_review.jsonl` と同名 `.summary.json` |

思考ありは打ち切りによりランナー終了コードが非ゼロだが、全対象の試行記録は揃っている。

## Decode速度

各条件の合計 decode tok/s。主表は単並列と p4 の試行範囲を使用し、p2 は本記録に保持する。end-to-end の値で代用しない。

| 並列 | 試行 | 合計 tok/s | 失敗ストリーム |
|---:|---:|---:|---:|
| 1 | 1 | 98.09 | 0 |
| 1 | 2 | 99.62 | 0 |
| 2 | 1 | 142.25 | 0 |
| 2 | 2 | 137.54 | 0 |
| 4 | 1 | 106.67 | 0 |
| 4 | 2 | 101.66 | 0 |

提供された速度 JSONL では各ストリームの completionTokens=400、reasoningChunks=0 を確認。専用ウォームアップやハーネスのリビジョンはこのコピーだけでは未確認。EXL3 と同一手順とは断定しない。

## 出典の照合用 SHA-256

同名ファイルの再実行による差を追跡するため、採用時点のファイルを識別する。

| 相対ファイル | SHA-256 |
|---|---|
| `basics/basics-c1.jsonl` | `3e8bdffa9b1b69a9021f3cf3778ece5c815a48e127b61fdead0ca1ed8fe19863` |
| `long/long-c1.jsonl` | `61041836362326628066c106b3a330d56f4abd9a0fffddb17605e38b722b08d5` |
| `code/code-off-c1.jsonl` | `624263ab0b1ebe501dbd140d016c4025a86a262deaa66d8f2b2b89920e1a26af` |
| `code/code-on-c1.jsonl` | `4b516e489dbdc53ce1eacd96a908be3ff5dfa5d343086cfcc55d03a3ff361bf1` |
| `tooleval/p1.json` | `f73c8b0a28587a817a3b15b5281ee8d42ea8518266eb524bc1649b3bbdde41b0` |
| `tooleval/p2.json` | `2c826ff2633253a1f83ede578a84e8108743565c6a1b075e38c0bf173b41feb0` |
| `tooleval/p4.json` | `31cf7bb5c72ae58ea70c12e834bbc5eef03353659f8cfb0f8ea72eb4afdee5d5` |
| `axes/home-reasoning_math.jsonl` | `9b7cf0ea63068904087ce953661b8ce1579db307460293a8a5bdfbe0aed72d61` |
| `axes/home-reasoning_math.jsonl.summary.json` | `77d842e60be25571dc8800ee2e25682da58a12cff627f625a0014fbfcfd4bbea` |
| `axes/home-doc_review.jsonl` | `50028c9419b2630e5addace63c4273b712ed0e5d480d236eb0f915e6800734e9` |
| `axes/home-doc_review.jsonl.summary.json` | `03b86a7bc0d6d1646d28b83facedd686a2e2cf13cff0ba83c1d672455d6c78b1` |
| `axes-thinkon/home-reasoning_math.jsonl` | `67baf5fdbd3a833dd4aa6a5f78b079cdc01d14aa03570391c7f196d6b3772c4e` |
| `axes-thinkon/home-reasoning_math.jsonl.summary.json` | `83755d5a380c1d9d64928844c1deeaa49571bcfb3f1c860c75f73d8d0d31cfb6` |
| `axes-thinkon/home-doc_review.jsonl` | `4f542f4bd033070bd51bf96493665e07892ecd4f63bf9f2a9dea24fb8f9f44fc` |
| `axes-thinkon/home-doc_review.jsonl.summary.json` | `dd711c4d5176113ee0675e33463c51bcb28830441cecb2f190e91010dca75125` |
| `speed/decodebench.jsonl` | `fea7dd3a608afaab653c6e0448aff01a57d04b0c2580db8c7cf03cc3051ddd96` |
