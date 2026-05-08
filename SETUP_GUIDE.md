# Codex Image Generator セットアップガイド

このガイドでは、Codex Image Generatorをローカル環境でセットアップして実行する手順を説明します。

## 前提条件の確認

### 1. Bunのインストール確認

ターミナルで以下のコマンドを実行して、Bunがインストールされているか確認します。

```bash
bun --version
```

v1.3以上がインストールされていることを確認してください。インストールされていない場合は、[Bun公式サイト](https://bun.sh/)の手順に従ってインストールしてください。

### 2. OpenAI Codex CLIのインストール

OpenAI Codex CLIがインストールされているか確認します。

```bash
which codex
codex --version
```

インストールされていない場合は、OpenAIの公式ドキュメントに従ってインストールしてください。

## セットアップ手順

### ステップ1: プロジェクトのセットアップ

ダウンロードしたプロジェクトディレクトリに移動します。

```bash
cd codex-image-gen
```

### ステップ2: 依存関係のインストール

Bunで依存関係をインストールします。

```bash
bun install
```

このコマンドにより、Electron、React、およびその他の必要なパッケージがインストールされます。

## 実行方法

### 開発モードでの実行

アプリケーションを開発モードで実行します。

```bash
bun run dev
```

このコマンドでElectronアプリが起動し、以下の処理が自動的に実行されます。

1.  Codex App Serverが子プロセスとして起動されます。
2.  Reactアプリケーション（UI）がレンダリングされます。
3.  メインプロセスとレンダラープロセス間のIPC通信が確立されます。

起動後、アプリケーションウィンドウが表示されます。

### 画像生成の実行

1.  アプリケーションウィンドウの「Enter your prompt」フィールドにプロンプトを入力します。
    例: `A beautiful sunset over the ocean with palm trees`

2.  「Generate Image」ボタンをクリックします。

3.  Codex App Serverが処理を開始し、ステータスが「Generating...」に変わります。

4.  生成が完了すると、画像が右側のパネルに表示されます。

## トラブルシューティング

### 問題: アプリケーションが起動しない

**解決策:**
1.  Bunがインストールされているか確認してください。
2.  `bun install`を再実行してください。
3.  ターミナルのエラーメッセージを確認してください。

### 問題: Codex App Serverが起動しない

**解決策:**
1.  OpenAI Codex CLIがインストールされているか確認してください。
    ```bash
    which codex
    ```
2.  `codex`コマンドがシステムパスに設定されているか確認してください。
3.  ターミナルで直接`codex app-server`コマンドを実行して、CLIが正常に動作するか確認してください。

### 問題: 画像生成がタイムアウトする

**解決策:**
1.  インターネット接続を確認してください。
2.  OpenAIのサービスステータスを確認してください。
3.  プロンプトが適切な形式であるか確認してください。

### 問題: UIが表示されない、またはエラーが表示される

**解決策:**
1.  開発者ツール（DevTools）を開いてコンソールエラーを確認してください。
2.  `bun install`を再実行してください。
3.  プロジェクトディレクトリを削除して、再度セットアップしてください。

## ビルド（配布用パッケージの作成）

macOS用の配布可能なアプリケーションをビルドします。

```bash
bun run package
```

DMG作成ではなく、ビルド後のアプリ構成だけを確認したい場合は以下を使います。

```bash
bun run package:dir
```

ビルド完了後、`dist/`ディレクトリに以下のファイルが生成されます。

*   `Codex Image Generator.dmg` - macOS用インストーラー
*   `Codex Image Generator.zip` - ポータブル版

## 開発に関する注意事項

### メインプロセスの修正

`src/main/`または`src/preload/`を修正した場合、アプリケーションを再起動する必要があります。

```bash
bun run dev
```

### レンダラープロセス（UI）の修正

`src/renderer/`配下のUIやスタイルを修正した場合、ホットリロード機能により自動的に反映されます（開発モード時）。

### IPC通信の追加

新しいIPC通信を追加する場合は、以下のファイルを修正してください。

1.  `src/shared/types.ts` - IPCの入出力型を定義
2.  `src/main/backend/codex/` - Codex App Serverへのリクエスト・応答処理を実装
3.  `src/main/ipc/` - `ipcMain.handle()`でハンドラーを追加
4.  `src/preload/index.ts` - `contextBridge.exposeInMainWorld()`でAPIを公開
5.  `src/renderer/` - `window.electronAPI.xxx()`で呼び出し

## サポート

問題が発生した場合は、以下の情報を確認してください。

*   Node.jsのバージョン
*   OpenAI Codex CLIのバージョン
*   エラーメッセージの全文
*   ターミナルのログ出力

---

**最終更新**: 2026年5月6日
