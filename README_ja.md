[![standard-libraries-now](assets/banner.svg)](https://github.com/watanabe3tipapa/standard-libraries-now)

<!-- badges -->
[![Deployment](https://img.shields.io/github/deployments/watanabe3tipapa/standard-libraries-now/github-pages)](https://github.com/watanabe3tipapa/standard-libraries-now/deployments)

[English](README.md) | [日本語](README_ja.md)

# standard-libraries-now

Node.js / Python / Rust / Go / Tauri / MoonBit / Blood / PHP / Ruby の標準ライブラリ一覧を毎日自動クロールし、静的サイトとして公開するツールです。

公開サイト: <https://watanabe3tipapa.github.io/standard-libraries-now/>

## 特徴

- **毎日自動クロール** — GitHub Actions が JST 5:00 に起動し、ライブラリデータを自動更新します
- **9言語・998モジュール**（2026年12月24日時点） — Node.js / Python / Rust / Go / Tauri / MoonBit / Blood / PHP / Ruby
- **シングルページのドリルダウンUI** — 言語 → カテゴリ → モジュールの順に展開。ネイティブHTML（`<details>` / `<summary>`）のみで実装し、JavaScriptは使用しません
- **Neo Brutalism デザイン** — フラットなカード、太い黒枠、蛍光アクセントカラー

## 対応言語・データソース

| 言語 | モジュール数 | バージョン（2026年12月24日時点） | データソース |
| --- | ---: | --- | --- |
| Blood | 66 | 0.0.21 | `anomalyco/blood` の `std/` ディレクトリ（GitHub API） |
| Go | 248 | 1.26.2 | `go list std` |
| MoonBit | 122 | 0.1.20261223 | mooncakes.io の `module_index.json`（`moonbitlang/core`） |
| Node.js | 58 | 26.15.1 | <https://nodejs.org/api/> |
| PHP | 82 | 8.6.1 | php.net マニュアル拡張一覧（Membership分類） |
| Python | 316 | 3.15.3 | <https://docs.python.org/3/py-modindex.html> |
| Ruby | 53 | 4.0.10 | <https://docs.ruby-lang.org/en/> 標準ライブラリ一覧 |
| Rust | 42 | 1.100.1 | <https://doc.rust-lang.org/std/> |
| Tauri | 11 | 2.13.0 | `@tauri-apps/api` npm パッケージ |
| **合計** | **998** | | |

## スクリーンショット

![スクリーンショット](assets/IMGSS.jpg)

## インストール

```bash
# リポジトリをクローン
git clone https://github.com/watanabe3tipapa/standard-libraries-now.git

# クローラーの依存関係をインストール
cd crawler
npm install

# サイトの依存関係をインストール
cd ../site
npm install
```

## 使い方

リポジトリルートから実行します。

```bash
# 全行程を実行（クロール → ビルド）
npm run run

# クロールのみ
npm run crawl

# ビルドのみ
npm run build
```

## コントリビューション

コントリビューションは大歓迎です！

1. リポジトリをフォーク
2. 機能ブランチを作成 (`git checkout -b feature/amazing-feature`)
3. 変更をコミット (`git commit -m 'Add amazing feature'`)
4. ブランチにプッシュ (`git push origin feature/amazing-feature`)
5. Pull Requestを作成

## ライセンス

ライセンスは未指定です。

## 連絡先

GitHub: [https://github.com/watanabe3tipapa/standard-libraries-now](https://github.com/watanabe3tipapa/standard-libraries-now)
