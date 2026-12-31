# AI開発パイプラインのセットアップ

このリポジトリでパイプラインを動かすための、GitHubの設定です。仕組みは [方式設計書](architecture.md)、毎日の使い方は [運用ガイド](operations.md)。

## 1. Secrets（Settings → Secrets and variables → Actions → Secrets）

| 名前 | 内容 |
|---|---|
| `CLAUDE_CODE_OAUTH_TOKEN` | Claudeのサブスクリプション（Pro以上）の認証トークン |
| `PAT_TOKEN` | PR作成用の個人アクセストークン |

`CLAUDE_CODE_OAUTH_TOKEN` は、PCで `claude setup-token` を実行して発行する。

- Claudeの有料プランの利用枠を使うので、API料金はかからない。ただしチャットやPCでの対話の作業と同じ枠を消費する

`PAT_TOKEN` は Fine-grained personal access token で作る。

- 対象リポジトリ：このリポジトリ（テンプレートのリポジトリと同じトークンを使う場合は、対象に追加する）
- 権限：Contents（Read and write）、Pull requests（Read and write）、Issues（Read and write）
- 理由：GitHub標準の `GITHUB_TOKEN` で作ったPRでは、レビューのworkflowが起動しないため（[ADR 005](decisions/005-pat-for-pr-creation.md)）

## 2. Variables（同じ画面の Variables タブ）

| 名前 | 値 |
|---|---|
| `TEST_COMMAND` | `npm ci && npm test && npm run build` |

実装・修正のAIと、CI（`ci.yml`）が使う。`npm test` は Vitest のテスト、`npm run build` は型チェックを兼ねる。

## 3. ラベル

`ai:design` / `ai:implement` を作る。ほかのラベル（`ai:ok` / `ai:needs-fix` / `ai:needs-human` / `ai:fix` / `ai:re-review`）は、workflowが自動で作る。意味は [運用ガイド](operations.md)。

## 4. Actionsの権限

Settings → Actions → General → Workflow permissions で「Read and write permissions」を選ぶ（レビューコメントとラベル付けに必要）。

## 5. ブランチ保護（main）

このリポジトリは公開リポジトリなので、無料でブランチ保護を使える（[ADR 018](decisions/018-adopt-in-posture-web.md)）。

Settings → Branches → Add branch protection rule（または Rules → Rulesets）で、`main` に次を設定する。

- **Require a pull request before merging**：オン。**Require approvals はオフ**（PRはAIも自分の PAT で作るので、自分では承認できないため）
- **Require status checks to pass**：オン。必須にするチェックは `test`
- **Do not allow bypassing the above settings**：任意（オンにすると、自分も直接pushできなくなる）

## スキルの読み込み場所

正本は `skills/`。ワークフローが実行時に、各エージェントの読み込み場所へリンクを作る。

- Claude Code：`.claude/skills/`
- Codex：`.agents/skills/`
