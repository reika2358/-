# Success Mind ── 成功者脳サポートシステム

「成功者脳」を毎日育てるための、シンプルでモダンな Web アプリです。

目標管理・習慣トラッキング・ジャーナリング・アファメーション・偉人の知恵を一元化します。

## 2つの動作モード（ハイブリッド構成）

| モード | 条件 | 動作 |
| --- | --- | --- |
| **ローカルモード** | `.env` に API キー未設定 | 内蔵テンプレート（アファメ100種・偉人名言18件等）で応答。**完全無料・即動く** |
| **AIモード** | `.env` に `ANTHROPIC_API_KEY` を設定 | Claude が、あなたの目標・状況に合わせてパーソナライズされた応答を生成 |

サイドバー左下の **モードバッジ** で現在のモードを確認できます。
切り替えは `.env` の有無＋サーバー再起動だけ。コードは触らなくてOK。

## 機能

| 機能 | 内容 |
| --- | --- |
| ダッシュボード | 今日のアファメーション・習慣・ゴールを一画面で |
| 目標管理 | WHY と期限つきでゴール設定、進捗バー |
| 習慣トラッキング | 毎日のチェック・連続記録（ストリーク） |
| ジャーナル | 日記を書く＋ AI が振り返りをサポート |
| アファメーション | Claude が今日のあなた専用の宣言を3つ生成 |
| 成功者の知恵 | テーマを入力すると、偉人の名言と実践法を提示 |
| AI コーチ | いつでもチャットで相談、目標を踏まえた応答 |

データはすべてブラウザの `localStorage` に保存されます（外部送信はしません）。
Claude API には「生成リクエスト時」のみ、必要最小限の情報が送信されます。

## セットアップ

### 1. Node.js をインストール
[Node.js 18+ 公式サイト](https://nodejs.org/) からインストール。

### 2. 依存パッケージをインストール

```bash
npm install
```

### 3. 起動（最短ルート）

```bash
npm start
```

ブラウザで [http://localhost:3000](http://localhost:3000) を開けば、**ローカルモードで即座に使えます**。

### 4. （任意）AIモードにする

Claude による高品質な応答にしたい場合のみ、[Anthropic Console](https://console.anthropic.com/) で API キーを発行して `.env` を作成。

```bash
cp .env.example .env
```

`.env` を編集して、自分のキーを貼り付け。

```
ANTHROPIC_API_KEY=sk-ant-xxxxxxxxxxxxxxxxxxxxxx
PORT=3000
```

サーバーを再起動すれば、自動的に AI モードに切り替わります。

## ファイル構成

```
.
├── server.js            # Express サーバー + Claude/ローカル自動切替
├── local-ai.js          # ローカルAI（テンプレート集 + 振り返りロジック）
├── package.json
├── .env.example
├── public/
│   ├── index.html       # 画面構造（タブ式UI）
│   ├── styles.css       # スタイル（ダーク／ライト対応）
│   └── app.js           # 全機能のフロントエンドロジック
└── README.md
```

## ローカルモードのカスタマイズ

`local-ai.js` を編集すれば、応答内容を自由に増やせます。

- `AFFIRMATIONS` ── テーマ別のアファメーション集（テーマ名を追加すれば自動でマッチ）
- `WISDOM` ── 偉人の名言データベース（`themes` がトピックとマッチします）
- `EMPATHY_PHRASES` / `INSIGHT_PHRASES` / `ACTION_PHRASES` / `COACH_QUESTIONS` ── コーチ応答の素材
- `REFLECTION_QUESTIONS` / `NEXT_STEP_TEMPLATES` ── ジャーナル振り返りの素材

追加してサーバーを再起動するだけで反映されます。

## カスタマイズのヒント

- **キャラクターを変えたい**: `server.js` の `COACH_SYSTEM_PROMPT` を編集
- **モデルを変えたい**: `server.js` の `MODEL` 定数を変更（例: `claude-3-5-haiku-20241022`）
- **色を変えたい**: `public/styles.css` の `:root` の CSS 変数を編集
- **新しいタブを追加したい**: `index.html` に `nav-item` と `<section class="tab">` を追加、`app.js` にロジックを書く

## トラブルシューティング

- **`ANTHROPIC_API_KEY が設定されていません`** → `.env` を作って API キーを入れて、`npm start` を再起動
- **AI のリクエストでエラー** → API キーが正しいか、Anthropic のクレジットが残っているかを確認
- **データを消したい** → ブラウザの開発者ツールで `localStorage.clear()` を実行

## ライセンス

MIT
