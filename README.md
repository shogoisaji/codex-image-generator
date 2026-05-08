# Codex Image Generator

Electronベースのデスクトップアプリケーションで、OpenAI Codex App Serverと`image-gen`ツールを利用して画像を生成します。

## 特徴

*   **統合されたデスクトップアプリ**: Electronにより、Codex App Serverがアプリ内部で自動的に起動・管理されます。
*   **モダンなUI**: Reactで構築された直感的なユーザーインターフェース。
*   **リアルタイム生成**: プロンプトを入力するだけで、AIが画像を生成します。
*   **クロスプラットフォーム対応**: macOS、Windows、Linuxで動作可能（ビルド設定により）。

## 前提条件

*   **Bun**: v1.3以上
*   **Node.js**: Electron実行環境として利用
*   **OpenAI Codex CLI**: `codex`コマンドがシステムパスに設定されていること
*   **macOS** (開発・テスト環境)

## インストール

1.  プロジェクトをクローンまたはダウンロードします。
    ```bash
    cd codex-image-gen
    ```

2.  依存関係をインストールします。
    ```bash
    bun install
    ```

## 開発モードでの実行

開発環境でアプリケーションを実行します。

```bash
bun run dev
```

このコマンドでElectronアプリが起動し、Codex App Serverが自動的に初期化されます。

## ビルド

macOS用のアプリケーションをビルドします。

```bash
bun run build
```

配布用パッケージを作成する場合は、`bun run package`を実行します。
DMGではなくunpacked appだけを作る場合は、`bun run package:dir`を使います。

## プロジェクト構造

```
codex-image-gen/
├── src/
│   ├── main/             # Electronメインプロセス
│   │   ├── backend/
│   │   │   └── codex/    # Codex App Serverへのリクエスト・応答処理
│   │   ├── ipc/          # rendererから呼ばれるIPCハンドラー
│   │   ├── platform/     # 実行環境・ログなどのOS寄り処理
│   │   ├── window/       # BrowserWindow生成
│   │   └── index.ts
│   ├── preload/          # contextBridgeによる安全なAPI公開
│   │   └── index.ts
│   ├── renderer/         # React UI
│   │   ├── App.tsx
│   │   ├── electron-api.ts
│   │   ├── index.tsx
│   │   ├── storage/
│   │   │   └── history.ts
│   │   └── styles/
│   │       ├── App.css
│   │       └── index.css
│   └── shared/           # main/preload/rendererで共有する型
│       └── types.ts
├── index.html            # HTMLテンプレート
├── package.json          # 依存関係とスクリプト
└── README.md             # このファイル
```

## 使用方法

1.  アプリケーションを起動します。
2.  「Enter your prompt」フィールドに画像生成のプロンプトを入力します。
    例: `A serene landscape with mountains and a lake at sunset`
3.  「Generate Image」ボタンをクリックします。
4.  Codex App Serverが画像を生成し、結果が表示されます。

## トラブルシューティング

### Codex App Serverが起動しない
*   `codex`コマンドがシステムパスに設定されているか確認してください。
    ```bash
    which codex
    ```
*   OpenAI Codex CLIが正しくインストールされているか確認してください。

### 画像生成がタイムアウトする
*   ネットワーク接続を確認してください。
*   OpenAIのサービスステータスを確認してください。

### UIが表示されない
*   開発者ツール（DevTools）でコンソールエラーを確認してください。
*   `bun install`を再実行してみてください。

## プライバシーとローカルデータ

*   OpenAI APIキーやアクセストークンはアプリケーション内に保存しません。
*   このアプリはローカルの`codex app-server`を起動し、認証はユーザーのCodex CLI環境に依存します。
*   生成履歴はブラウザの`localStorage`に保存されます。公開用のスクリーンショットや履歴データには個人情報を含めないでください。
*   packaged appではトラブルシューティング用にホームディレクトリ配下へ`.codex-image-gen-debug.log`を書き出すことがあります。このログにはプロンプトやローカルパスが含まれる可能性があります。

## ライセンス

ISC

## 注意事項

*   このアプリケーションはOpenAI Codex App Serverに依存しており、`image-gen`ツールの利用には対応するOpenAIアカウントと適切な権限が必要です。
*   画像生成にはOpenAIの利用規約が適用されます。
