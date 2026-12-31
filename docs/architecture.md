# 方式設計書：AI開発パイプライン（姿勢改善アプリ）

- 作成日：2026-12-13（テンプレート）、2026-12-31（このリポジトリに導入）
- ステータス：ドラフト
- テンプレート：[apple-soma/ai-dev-pipeline-template](https://github.com/apple-soma/ai-dev-pipeline-template) v1.0.0。このリポジトリに合わせて変えた点は [ADR 018](decisions/018-adopt-in-posture-web.md)
- 関連ADR：[001](decisions/001-model-assignment.md) / [002](decisions/002-approval-gates.md) / [003](decisions/003-docs-separation.md) / [004](decisions/004-run-on-github-actions.md) / [005](decisions/005-pat-for-pr-creation.md) / [006](decisions/006-implement-with-claude.md) / [007](decisions/007-auto-implement-on-design-merge.md) / [008](decisions/008-review-verdict-and-fix-loop.md) / [009](decisions/009-test-first.md) / [010](decisions/010-ci-and-design-guard.md) / [011](decisions/011-rereview-on-design-change.md) / [012](decisions/012-protect-pipeline-files.md) / [013](decisions/013-design-doc-eval.md) / [014](decisions/014-design-doc-check-in-ci.md) / [015](decisions/015-feature-based-design-docs.md) / [016](decisions/016-template-contents-and-history.md) / [017](decisions/017-remove-history-folder.md) / [018](decisions/018-adopt-in-posture-web.md)

## 1. 目的

- 姿勢改善アプリの機能開発を、要望から設計、実装、レビューまで一連の流れで回し、リードタイムと手戻りを減らす。
- 作業が不定期でも、設計書（今の仕様）とレビューに沿って一定の品質で進められるようにする。
- PCがない場所（スマホ）からでも起票と承認ができるようにする。

## 2. スコープ

**対象**

- このリポジトリ（姿勢改善アプリ）の機能開発

**対象外（今は扱わない）**

- 人の承認を経ないマージ
- PCでの対話の作業（Claude Code と人が一緒に進める作業）。こちらは [CLAUDE.md](../CLAUDE.md) の「PCでの対話の作業」と [PROGRESS.md](../PROGRESS.md) で進める

**注意**：main にマージすると、Vercel に本番デプロイされる。実装PRのマージは、公開と同じ意味を持つ。

## 3. 全体フロー

```mermaid
flowchart TD
    A[人：Issueを起票<br/>スマホ可] -->|ラベル ai:design| B[Claude：関係する機能の設計書を更新<br/>今回の変更の説明を書く]
    B --> C[設計書PR<br/>ai/design-番号]
    C --> D{人：設計を承認}
    D -->|差し戻し| B
    D -->|マージ → ai:implement を自動付与| E[Claude：実装<br/>推奨は別モデル]
    E --> F[実装PR]
    F --> G[Claude：設計書PRで変わった仕様と照らしてレビュー<br/>判定ラベルを付与]
    G --> H{人：最終判断}
    H -->|ai:fix を付ける| J[Claude：指摘を修正して同じPRにpush<br/>上限3回]
    J --> G
    H -->|マージ| I[完了]
    H -->|AIでは無理| K[人が修正・判断]
    L[設計書がmainで変わる] -->|その設計書に関係する実装PRが開いている → ai:re-review| G
    L -->|設計書PRのマージで、実装PRがまだない| E
```

### 設計書と、今回の変更の説明

設計書は **機能ごとの今の仕様** で、Issueごとには作らない（[ADR 015](decisions/015-feature-based-design-docs.md)）。

| もの | 中身 | 置き場所 |
|---|---|---|
| 設計書 | その機能の今の仕様（概要、仕様、データ・API、テストケース、未決事項） | `docs/designs/<機能名>.md`。mainに残り、育てていく |
| 今回の変更の説明 | 要約、背景、変えた設計書、今回の対象外、追加・変更したテストケース、実装の見込み、未決事項 | 設計書PRの説明文（雛形：`templates/design-change.md`） |

- Issueと設計書は、設計書PR（ブランチ `ai/design-<Issue番号>`）でつながる。設計書のファイルにはIssue番号を入れない。
- 実装・レビュー・修正のAIには、承認済みの設計書PRの **説明文と差分** と、mainの設計書の全文を渡す。実装するのは変わった部分だけ。
- 1つのIssueで、複数の設計書を変えてもよい。

## 4. 役割分担

| 担当 | 役割 | 入力 | 出力 |
|---|---|---|---|
| 人 | 起票、設計の承認、最終マージ | 要望 | Issue、承認 |
| Claude | 設計書の更新、実装のレビュー | Issue、既存コード、設計書 | `docs/designs/` の設計書と変更の説明、レビューコメント |
| Claude（暫定） | 承認済みの設計書PRで変わった仕様の実装（テストを先に書く） | 設計書PRの説明文と差分、設計書 | コード、テスト、PR |
| Claude | レビュー指摘の修正（人が `ai:fix` を付けたときだけ） | レビュー、人のコメント | 同じPRへの修正コミット |

**実装とレビューは別のモデルで行うことを推奨する。** 同じモデルだと、同じ思い込みによる見落としが重なりやすいため（[ADR 001](decisions/001-model-assignment.md)）。
現在は費用の制約から実装もClaudeで行っている。弱点への対策と、別モデルに戻す条件は [ADR 006](decisions/006-implement-with-claude.md) を参照。

モデルの割り当ては固定せず、ワークフローの実装ステップを差し替えるだけで変えられるようにする。

## 5. トリガーとラベル

| ラベル | 付ける人 | 起動する処理 |
|---|---|---|
| `ai:design` | 人（Issueに付与） | 設計書の更新と設計書PRの作成。付け直すと、設計書PRへのコメントを読んで作り直す |
| `ai:implement` | 自動（設計書PRがマージされ、実装PRがまだないとき、Issueに付与。やり直すときは人が付け直す） | 実装 |
| `ai:re-review` | 自動（mainの設計書が変わり、その設計書に関係する実装PRが開いているとき、実装PRに付与） | 今の設計書での再レビュー |
| — | 自動（実装PRの作成時・追加push時） | レビュー |
| `ai:ok` | 自動（レビューの判定） | なし（マージ可の目印） |
| `ai:needs-fix` | 自動（レビューの判定） | なし（要修正の目印。直すなら人が `ai:fix` を付ける） |
| `ai:needs-human` | 自動（レビューの判定、修正の上限到達、修正の失敗） | なし（人が判断する） |
| `ai:fix` | 人（実装PRに付与） | 指摘の修正 → 再レビュー |

修正をAIに任せるかどうかは、人が `ai:fix` で決める。AIが自分の指摘で勝手に修正を始めないようにするため（[ADR 008](decisions/008-review-verdict-and-fix-loop.md)）。

## 6. 承認ゲート

人が判断するのは次の2か所。理由は [ADR 002](decisions/002-approval-gates.md)。

1. **設計の承認**（設計書PRのマージ）：実装に進む前。マージすると実装が自動で始まる（[ADR 007](decisions/007-auto-implement-on-design-merge.md)）。実装の途中で設計書が変わった場合は、その設計書に関係する開いている実装PRがもう一度レビューされ、直すかどうかを人が `ai:fix` で決める。実装PRがマージ済みなら、変更は新しいIssueで扱う。設計書PRを通さずに人が設計書だけを直した場合、実装は始めない（[ADR 011](decisions/011-rereview-on-design-change.md)・[015](decisions/015-feature-based-design-docs.md)）。ここで方向を誤ると、以降の作業がすべて無駄になるため。
2. **最終マージ**：本番ブランチに入る前。

## 7. 成果物と置き場所

| 成果物 | 置き場所 | 命名 |
|---|---|---|
| 設計書（機能ごとの今の仕様） | `docs/designs/` | `<機能名>.md`（英小文字とハイフン。例：`posture-measurement.md`） |
| 今回の変更の説明 | 設計書PRの説明文 | — |
| 設計書の雛形・記入例 | `templates/` | `design-doc.md`・`design-change.md`・`examples/` |
| 実装 | 各ソースディレクトリ | — |
| 実装PRのブランチ | — | `ai/impl-<Issue番号>` |
| 設計書PRのブランチ | — | `ai/design-<Issue番号>` |

## 8. 実行基盤

GitHub Actionsで動かす。理由は [ADR 004](decisions/004-run-on-github-actions.md)。

- 設計とレビュー：Claude（GitHub Actions用の公式アクション）
- 実装：Claude（GitHub Actions用の公式アクション）。推奨はCodexなど別モデル（ADR 006）
- Claudeの認証：サブスクリプションのOAuthトークン（`CLAUDE_CODE_OAUTH_TOKEN`）。API料金はかからず、プランの利用枠を消費する
- 手順（スキル）は `skills/` で一元管理し、実行時に各エージェントの読み込み場所（Claude：`.claude/skills/`、Codex：`.agents/skills/`）へリンクする
- エージェントにはファイルの作成・変更だけをさせ、コミット・PR作成・コメント投稿はワークフローの決まった手順で行う。AIに与える権限を最小にし、結果を予測しやすくするため
- PRは個人アクセストークンで作る。標準トークンで作ったPRでは後続のワークフローが起動しないため（[ADR 005](decisions/005-pat-for-pr-creation.md)）
- AIを使わないCI（`ci.yml`）を、PRとmainへのpushで動かす。`scripts/` のテストと、`TEST_COMMAND`（アプリのテスト `npm test` とビルド）を実行する（[ADR 010](decisions/010-ci-and-design-guard.md)）
- PRで追加・変更された設計書は、CIで形式をチェックする。人は中身の判断に集中する（[ADR 014](decisions/014-design-doc-check-in-ci.md)）
- ブランチ保護が使えないため、CIが失敗してもマージは止まらない。**CIが赤ならマージしない**運用とする

## 9. 評価指標

導入の効果と、モデルを替えたときの良し悪しを判断するために測る。

| 指標 | 測り方 |
|---|---|
| リードタイム | Issue起票から実装PRマージまでの時間 |
| 設計の差し戻し率 | 設計書PRで差し戻した回数 ÷ 件数 |
| 実装の手戻り | 実装PRでの修正依頼の回数 |
| 人の修正量 | AIのコミット後に人が変更した行数 |
| コスト | 1件あたりのAPI利用料 |

## 10. セキュリティと運用

- APIキーはリポジトリのSecretsで管理し、コードやログに出さない。
- 会社のコードは会社のキーと会社のリポジトリでのみ扱う。
- AIのブランチは `ai/` で始め、保護ブランチへの直接pushはさせない。
- 実装・修正では、AIに人が管理するファイル（`docs/`・`AGENTS.md`・`CLAUDE.md`・`skills/`・`templates/`・`.github/`）を変更させない。workflowとCIで機械的に止める（[ADR 012](decisions/012-protect-pipeline-files.md)）。レビューと修正のAIには、PR側ではなくmainの承認済みの設計書を渡す。設計書を直すのは人の設計書PRだけ（[ADR 010](decisions/010-ci-and-design-guard.md)）。

## 11. 未決事項

- [x] Codexがスキルを読み込むパスと配置方法（`.agents/skills/`。8章）
- [ ] 社内導入時のJIRA連携（既存の設計書自動生成との統合）
- [ ] 設計書プロンプトの評価の仕組み（テンプレートの `eval/`）。このリポジトリには入れていない。テンプレート側で作り直したら検討する（[ADR 018](decisions/018-adopt-in-posture-web.md)）
- [ ] 1件あたりのコスト上限

