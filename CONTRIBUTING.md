# 開発方針

## 役割

DGX Spark でローカル LLM を運用するための**正本（single source of truth）**。次の 3 層を持つ。

| 層 | 中身 |
|---|---|
| 方針 | 運用ルール（[dev-rules.md](dev-rules.md)）、`docs/operations.md`、`docs/local-llm-policy.md`（作業者への委任）、モデルの階層（T0/T1/T2）、同時 Agent 数の決め方 |
| 再現手段 | Spark の起動スクリプト、評価ハーネス、[新しい PC の導入手順](docs/setup-new-pc.md) |
| 記録 | 評価結果の集計（`results/`）、日付付きの調査メモ（`docs/survey/`） |

## 使う場所

| 場所 | 用途 |
|---|---|
| Spark | モデルの起動・切替（`scripts/spark/`）。Spark 上の Claude Code にもルールを配る |
| Mac・他の PC・WSL | Claude Code を動かす。トンネル経由で Spark を呼び、評価ハーネスを回す |
| GitHub-hosted runner | 小さな検査だけ（下記「CI」）。モデルは動かさない |

## 置くもの / 置かないもの

置く: 方針、スクリプト、ハーネス、集計結果、小さな設定・manifest。

置かない:
- 生データ（`*.jsonl`）、第三者データ（問題文・テストケース）、大きな生成物
- 秘密情報（トークン・鍵）。ホスト名・ユーザー名・絶対パスは `<spark-host>` `<spark-user>` `$HOME` などのプレースホルダーにする
- 個人の収集物（X のいいね等）、nvidia-api-proxy（別管理）

## 数字の扱い

- 速度表・階層・上限などの数字は、**測定に紐づける**。日付・モデル・構成・測定条件を `results/` に残す。根拠のない数字は書かない。
- 比較は同じ入力・同じ採点で行う。`results/` のベンチマーク記録には、思考の有無、トークン上限、呼び出し経路など、条件に違いがあれば明記する。
- 現行モデル比較表は [AGENTS.md の掲載ルール](AGENTS.md#current-model-comparison-tables) に従い、列ごとに分母と評価条件を統一する。
- 結果は不変。採点を後から黙って変えない。やり直すときは別ファイルにして理由を書く。
- 満点付近で飽和する指標は優劣の根拠にしない。

### クラウドモデルの結果

次をすべて満たしたものだけ `results/` の比較表に入れる。満たさないものは「未検証」として別枠に出所つきで書く。
- 同じサンプル（seed・件数）と同じ採点コードで測っている。
- 基準値（ローカルモデルの既知の結果）と突き合わせて、ハーネスの差がないことを確認している。
- 実行した日付・モデル ID・呼び出し経路（API かプロキシか）を記録している。

## 運用ルールの配布

- 正本はこのリポジトリ。`~/.claude/CLAUDE.md` は配布物なので、直接編集しない。
- 反映はリポジトリを直してから、ハッシュ確認つきのスクリプトで各 PC に行う（スクリプトは追加予定: #5。それまでは手動）。

## 変更手順

Issue → ブランチ → 実装 → 検査 → レビュー → PR → squash merge。`main` に直接コミットしない。

- PR は 300 行程度を目安にする。ルール変更・スクリプト変更・結果の追加は PR を分ける。
- レビューは read-only のレビュアーに任せる。公開・履歴の書き換え・削除は事前にユーザーへ確認する。
- コミットメッセージと PR タイトルは英語、PR の説明は日本語（tests と validation を書く）。

## CI（GitHub Actions）

public にする目的は、GitHub-hosted runner を使うこと。以下は方針で、実装は [.github/workflows/ci.yml](.github/workflows/ci.yml)。

- 実行は **GitHub-hosted runner のみ**。self-hosted runner を指定しない。`pull_request_target` は使わない。
- `permissions: contents: read` を既定にする。リポジトリの secrets を使うジョブは作らない。
- 第三者の action はコミット SHA で固定する。
- fork からの PR は、ワークフローの実行を承認制にする（リポジトリ設定: Settings → Actions → Fork pull request workflows）。
- 検査の対象: ハーネスの自己テスト（`harness/code/selftest.mjs`）、シェルの lint、秘密情報の検査、禁止文字列（実ホスト名・メールアドレス）の検査、リンク切れ。履歴のメールアドレス（noreply）は CI では見られないので、公開前に手で確認する。

## 公開の前提

README の「公開前チェックリスト」をすべて満たす。公開の直前に、ユーザーへ再確認する。
