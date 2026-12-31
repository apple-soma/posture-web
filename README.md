# Posture Check Web MVP

スマホのブラウザで姿勢を撮影・測定し、目安と比べた評価と運動の提案、再測定による変化の確認を行う Next.js + TypeScript の Web アプリです。写真は端末内で解析し、サーバーには送りません。

## ドキュメント

- [プロダクト方針](docs/product.md)：目的・MVPの範囲・技術構成・表現のルール・事業の仮説。機能ごとの設計書の一覧
- [機能ごとの設計書](docs/designs/)：撮影・測定・評価・ヒアリング・運動推薦などの今の仕様
- [コンセプトシート](docs/姿勢・体感改善アプリ_コンセプトシート.md)：アプリの目的・対象・方針の要約
- [進捗](PROGRESS.md)：実装の状況と作業順

## 開発の進め方

機能の追加や変更は、GitHubのIssueから **AI開発パイプライン** で進めます（設計 → 承認 → 実装 → レビュー）。スマホからも使えます。

1. Issueを起票し、`ai:design` ラベルを付ける → AIが機能ごとの設計書（`docs/designs/`）を更新した設計書PRを作る
2. 設計書PRを確認してマージする → 実装が始まり、実装PRが作られ、レビューされる
3. 実装PRのラベルを見て、`ai:ok` ならマージする（main へのマージで Vercel に本番デプロイされる）

- [運用ガイド](docs/operations.md)：毎日の使い方、ラベルごとの次の行動
- [セットアップ](docs/pipeline-setup.md)：GitHubの設定（Secrets・ラベル・ブランチ保護）
- [方式設計書](docs/architecture.md)：パイプラインの仕組み。判断の記録は [docs/decisions/](docs/decisions/)
- [トラブルシューティング](docs/troubleshooting.md)

PCで Claude Code と一緒に作業するときは、[CLAUDE.md](CLAUDE.md) の「PCでの対話の作業」と [PROGRESS.md](PROGRESS.md) で進めます。

## 起動

```bash
npm install
npm run dev
```

ブラウザで http://localhost:3000 を開きます。

```bash
npm test         # Vitest のテスト
npm run build    # 本番ビルド（型チェックを兼ねる）
```
カメラを使うため、本番環境では HTTPS（または localhost）が必要です。

## 注意

医療診断用ではありません。測定値は撮影条件（距離・カメラの高さ・体の向き）によって変わります。
