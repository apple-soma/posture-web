#!/usr/bin/env bash
# Issue <番号> の設計書PR（ブランチ ai/design-<番号>、マージ済み）から、
# 実装・レビュー・修正のAIに渡す「今回の変更」の情報を集める（docs/decisions/015-feature-based-design-docs.md）。
#
# 使い方: collect-design-context.sh <Issue番号> <出力フォルダ>
#   出力: <出力フォルダ>/change.md  … 設計書PRの説明文（今回の変更の説明）。複数あれば古い順に並べる
#         <出力フォルダ>/design.diff … 設計書PRで設計書がどう変わったか
#         <出力フォルダ>/files.txt   … 設計書PRで変わった設計書の一覧
#         <出力フォルダ>/prs.txt     … 設計書PRの番号
# 終了コード: 0（見つかった）、3（マージ済みの設計書PRがない）
# 必要な環境変数: GH_TOKEN、GH_REPO
set -euo pipefail

N="$1"
OUT="$2"
mkdir -p "$OUT"

# 同じIssueで設計をやり直すと、同じブランチ名のPRが複数マージされることがある。古い順に全部使う
gh pr list --head "ai/design-${N}" --state merged --json number,mergedAt \
  --jq 'sort_by(.mergedAt) | .[].number' > "$OUT/prs.txt"

if [ ! -s "$OUT/prs.txt" ]; then
  echo "::error::Issue #${N} のマージ済みの設計書PR（ブランチ ai/design-${N}）がありません"
  exit 3
fi

: > "$OUT/change.md"
: > "$OUT/design.diff"
: > "$OUT/files.txt.tmp"
while read -r P; do
  {
    echo "# 設計書PR #${P}：$(gh pr view "$P" --json title --jq .title)"
    echo
    gh pr view "$P" --json body --jq .body
    echo
  } >> "$OUT/change.md"
  gh pr diff "$P" >> "$OUT/design.diff"
  gh pr view "$P" --json files --jq '.files[].path' | grep '^docs/designs/' >> "$OUT/files.txt.tmp" || true
done < "$OUT/prs.txt"
sort -u "$OUT/files.txt.tmp" > "$OUT/files.txt"
rm -f "$OUT/files.txt.tmp"

echo "設計書PR：$(tr '\n' ' ' < "$OUT/prs.txt")"
echo "変わった設計書："
cat "$OUT/files.txt"
