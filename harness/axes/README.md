# 基礎能力の追加評価軸（Issue #35・第1波）

外部データを使わず、この評価用に作成した小規模な固定問題集。会社・製品・仕様は架空。
既存結果やトップREADMEの比較表への反映は行わない。依存追加なし、Node 22以上のESM。

- `reasoning_math`：24問。順序制約、整数制約、多段階計算、単位変換、資源配分、反例探索など。
- `doc_review`：16問（日本語・英語各8問、正常文書各2問）。矛盾、欠落、境界条件、数値不整合、曖昧さを検出。
- 軸バージョンは `1.1.3`。問題・gold・スキーマを含むSHA-256を全行とsummaryに記録する。

## 実行

リポジトリルートから実行。出力先はGit管理外の `.tmp/` を使う。実モデル実行は別途行う。必須の非機密deploymentラベルを末尾引数または `AXES_LABEL` で指定する（英数字・ハイフン・下線、1〜64文字）。

```bash
node harness/axes/selftest.mjs
node harness/axes/runner.mjs mock perfect .tmp/axes-v11/math.jsonl reasoning_math mock-control --dry-run
node harness/axes/runner.mjs mock perfect .tmp/axes-v11/review.jsonl doc_review mock-control --dry-run
node harness/axes/runner.mjs mock perfect .tmp/axes-v11/math.jsonl reasoning_math mock-control
node harness/axes/runner.mjs mock perfect .tmp/axes-v11/review.jsonl doc_review mock-control
node harness/axes/compare.mjs .tmp/axes-v11/math.jsonl.summary.json .tmp/axes-v11/review.jsonl.summary.json

BASE_URL=http://localhost:8888/v1 AXES_LABEL=spark-2node-deepseek node harness/axes/runner.mjs openai '<model-id>' .tmp/axes-v11/spark-2node-math.jsonl reasoning_math
BASE_URL=http://localhost:8888/v1 AXES_LABEL=spark-2node-deepseek node harness/axes/runner.mjs openai '<model-id>' .tmp/axes-v11/spark-2node-review.jsonl doc_review
AXES_LABEL=claude-sonnet node harness/axes/runner.mjs claude '<model-id>' .tmp/axes-v11/claude-math.jsonl reasoning_math
AXES_LABEL=claude-sonnet node harness/axes/runner.mjs claude '<model-id>' .tmp/axes-v11/claude-review.jsonl doc_review
node harness/axes/compare.mjs .tmp/axes-v11/spark-2node-math.jsonl.summary.json .tmp/axes-v11/spark-2node-review.jsonl.summary.json .tmp/axes-v11/claude-math.jsonl.summary.json .tmp/axes-v11/claude-review.jsonl.summary.json
```

`BASE_URL` は `/v1` 有無の両方を受理。`API_KEY` は環境変数で渡し、出力には残さない。
`--dry-run` は認証不要で問題検査・実行計画を表示する。ファイル作成やCLI起動、通信は行わない。
`mock` のモデル引数は `perfect` / `partial` / `malformed`。goldを使うのはmockだけ。
各項目は順次1回実行。`TIMEOUT_MS` は正の整数、既定300000。

## プロンプト・比較目標条件・送信設定

`conditions.requested` は比較の目標条件（target conditions）であり、実際の送信値を意味しない。比較キーには目標条件と送信設定（`conditions.submitted` の思考・サンプリング・生成上限）の両方を使う。そのためClaude Sonnet 5.5（claude CLI、CLI既定）とDeepSeek（OpenAI互換API）は別の表になる。
`conditions.submitted` は実際に渡す設定を記録する。Claudeは `env.CLAUDE_CODE_MAX_OUTPUT_TOKENS="4096"` のみを指定し、temperature/top_p/seed/thinkingは `not sent (CLI default)` と記録する。OpenAIはリクエスト本文のtemperature/top_p/seed/max_tokens/stream/stream_options/chat_template_kwargsをそのまま記録する。modelとmessagesは既存のモデル名・プロンプト記録で特定する。mockは経路とモードのみ記録する。
表のBackend routeとEffective settingsは短いテキストで表示する。Effective settingsは送信設定またはCLI既定を表し、サーバー内部の実効値の観測ではない。グループ見出しには軸バージョンと各軸の問題数を表示する。

全バックエンドで同一のsystem/userプロンプトと採点器を使用。goldは実モデルへ送らない。
OpenAI互換APIはSSE、temperature=0、top_p=1、seed=1234、max_tokens=4096、思考なしのテンプレート指定。
`reasoning_content` は回答として使わず文字数だけ記録する。

Claudeは既存basics同様の `claude -p --model` を使い、tools・設定ソース・slash commands・session persistenceを無効化、strict MCPを指定。
出力上限は環境変数 `CLAUDE_CODE_MAX_OUTPUT_TOKENS=4096` を渡す。
CLIではtemperature/top_p/seed/思考設定をAPIと同じ値に固定できないため、CLI既定として明記する。
CLI出力トークン数が4096以上なら保守的に打切りとする。実際の終了理由が得られないCLI版では短い打切りを検出できない場合がある。
**両経路の実効条件は異なる**。送信設定が異なるため両経路は別の表にし、情報列に経路と実効設定を表示する。temperature/top_p/seed/thinkingを制御できないClaude CLIは `CLI default` と表示する。
モデル側がリクエスト設定を尊重したかはハーネスだけでは検証できない。

## 採点規則

JSON文字列の外にある `<think>...</think>` のみを除去（閉じていなければ以降をすべて除去）。文字列内のエスケープ・括弧を考慮して、最後の完全なトップレベルJSONオブジェクトまたは配列を抽出する。地の文の閉じていない引用符で抽出できない場合は、コンテナ外の引用符を無視して走査し直す。
フェンスや前後説明は許容。抽出後は各軸の厳密なスキーマを検査する。外側コンテナが未完なら、内側の完全な断片も採用しない。後続に不完全なJSONがあっても、それ以前の最後の完全なトップレベルJSONを採用する。括弧の対応が壊れた場合はその位置で走査を止め、それ以前の完全な候補のみを使う。JSON文字列内のthinkタグは保存する。

計算・推論は問題ごとの固定キー・型に従うJSONオブジェクト。余分なキー、数値文字列は不許可。
文字列はNFKC、前後空白除去、連続Unicode空白を半角空白1個へ変換。配列順序・大文字小文字は保持。
オブジェクトのキー順序のみ無視。全問が整数または文字列の厳密一致で、数値許容誤差は使わない。
全フィールド一致で1点、他は0点。accuracyの分母は常に全24問。

レビュー回答は `{"issues":[{"location":"S2","category":"numeric","reason":"理由"}]}`。
カテゴリは `contradiction` / `omission` / `boundary` / `numeric` / `ambiguity` の固定集合。
locationは節IDのみ（引用文は受け付けない）。gold issueごとに `acceptLocations` と `acceptCategories` を明示列挙し、正規化した節IDとカテゴリがそれぞれの許容集合に入れば候補となる。矛盾では相互に矛盾する全節を許容する。プロンプトは「欠陥が述べられている、または明らかになる節」を中立的に指定する。最大二部マッチングで候補から1対1対応を選び、回答順に依存せずTPを最大化する。
理由は空白以外の文字が必要だが意味の妥当性は機械採点しない。節単位なので理由の取り違えを測れない制限がある。
各正解は1回だけマッチ可能。重複指摘、未知の節、カテゴリ違い、正常文書への指摘はFP。未検出正解はFN。
不正カテゴリや必須項目不足は項目全体をschema_errorとする。

各問題および全体で `P=TP/(TP+FP)`、`R=TP/(TP+FN)`、`F1=2PR/(P+R)`。
全体はmicro集計でFPを減点する。exact-issue recallは列挙した節ID集合とカテゴリ集合に適合したRと同じ。
予測0・正解ありのPは0、正解0のRは1、正常文書で予測0ならP/R/F1はすべて1。
正常文書に誤指摘した場合はP/F1=0。
エラーや未実施項目の正解も全体のrecall分母に含める。エラー項目のP/R/F1は未定義なので行には付けない。
レビューの `passed` はFP=FN=0の完全一致文書数、accuracy分母は全16文書。

## 記録・再開・比較

`<output>.summary.json` と `<output>.summary.md` をJSONLに併設する。
各行にモデル、経路、条件、軸バージョン、問題ハッシュ、所要時間、回答、試行番号、判定を保存。
summaryは完了・採点済み・完全一致数、全問題数、未実施数、エラー種別、レビューのTP/FP/FN・予測数・正解数・P/R/F1を記録する。
`transport_error` / `truncated` / `parse_error` / `schema_error` を誤答 `wrong` と区別する。
未完了またはエラーありは終了コード2、引数・ファイル不正は1。

再開時は同一実行キー（deploymentラベル・モデル・経路・軸・問題ハッシュ・条件）の完了行をスキップ。
`--retry-errors` を付けるとエラー行だけを追記で再実行する。誤答は再実行しない。
同一IDは最新行だけ集計するため二重計上しない。条件が異なるファイルへの追記は拒否する。
JSONLの壊れた行・改行のない末尾は自動修復せず拒否し、元ファイルを保持して別出力先を指定する。
同じ出力への複数runner同時起動は非対応。

比較スクリプトはdeploymentラベルを行として、両軸を1枚の表にまとめる。同じモデルIDでも `spark-2node-deepseek` / `spark-1node-deepseek` のように別ラベルを使う。ラベル違いの出力再利用は実行キーで拒否する。BASE_URLとAPI_KEYは保存しない。

各軸に対応する軸バージョン・問題数・問題ハッシュ・prompt hash・system hash・prompt/grader version・全要求設定（maxTokensを含む）と送信設定（temperature/top_p/seed/生成上限/思考）が一致するdeploymentだけ同じ表にする。目標条件か送信設定が違えば別表にする。経路、通信形式（stream）、mockのモード、timeoutはグループキーに含めない。送信設定の記録がないsummaryはエラーにする。同一deploymentの両軸ではsystem hash・prompt/grader version・要求設定・送信設定を揃え、異なる場合は診断欄へ除外する。問題とuser promptのhashは軸固有である。各軸の目標条件と送信設定の組を表のグループキーとする。

両軸とも `missing=0`、エラーなし、`graded=problemCount` のdeploymentのみ最終表に掲載する。片軸欠落、不完全測定、重複summary、軸間でモデルやbackendが異なるラベルは表外の診断一覧に理由を表示する。partial mockの通常誤答は採点済みなので掲載可能。

**送信設定の一致と実効パラメータの一致は別である。** PR #49（`docs/agents-md-strict-table`）の厳密な比較表ルールは、対応列の評価条件・分母を一致させ、注記で条件差を許容しない。このハーネスは送信設定が一致する実行だけを同じ表にするが、サーバー内部の実効値（CLI既定を含む）は検証できない。トップREADMEや既存比較結果には反映しない。

## オフライン検証

```bash
node --test --test-timeout=20000 "clients/**/*.test.mjs" "harness/**/*.test.mjs" "scripts/**/*.test.mjs"
node scripts/ci/check-public.mjs
node scripts/ci/check-links.mjs
```

selftestは一意ID、件数、スキーマ、goldの自己検証、レビューgoldの既存節参照を確認し、全40問の3種mockを採点する。
単体テストは抽出、照合、FP、エラー、全goldを対象にした独立した総当たり・列挙、再開・再試行、条件別比較、模擬SSEを検証する。
この小規模セットは第1波の動作確認用であり、問題数の少ない差からモデルの一般的優劣は断定できない。
