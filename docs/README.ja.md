# EVE 設定マネージャー

**EVE Online 設定マネージャー**は、ローカルの EVE Online 設定ファイルを管理するデスクトップアプリです。ゲームクライアントを起動せずに、キャラクター間で UI レイアウトをコピーしたり、プロファイルのバックアップ・復元を行ったり、各アカウントにメモを付けたりできます。

**言語:**
[English](../README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-CHT.md) · [Русский](README.ru.md) · [Deutsch](README.de.md) · [Français](README.fr.md) · [Español](README.es.md) · [Português (BR)](README.pt-BR.md) · [한국어](README.ko.md) · [Polski](README.pl.md)

- [プロファイルとグループ](#プロファイルとグループ)
- [設定フォルダーの選択](#設定フォルダーの選択)
- [macOS：「壊れている」](#はじめに)
- [アンインストール](#アンインストール)

---

![EVE Settings Manager](screenshots/screenshot-macos.png)

---

## プロファイルとグループ

- **プロファイル**：同じキャラクターで、状況に応じて設定を切り替えられます。EVE ランチャーに表示されるプロファイルと同じものです。
- **グループ**：同じプロファイル内の複数のキャラクターで、同じ設定を使えます。グループタブの横の **+** をクリックして作成します。1 つのキャラクターやアカウントを複数のグループに入れることもできます。
- **グループ内でコピー**：グループを開き、行の緑色のアイコンをクリックすると、その設定がグループの他のメンバーにコピーされます。グループ外のキャラクターは変更されません。
- **グループをバックアップ**：メンバーのファイルだけを保存します。グループを解散していても、復元するとグループも元に戻ります。

---

## はじめに

1. [Releases](https://github.com/mintnick/eve-settings-manager/releases/latest) ページを開きます。
2. お使いの環境に合ったファイルをダウンロードします：
   - **macOS：** `.dmg` — 開いてアプリを Applications フォルダにドラッグ
   - **Windows：** `.exe` — そのまま実行するだけ、インストール不要
   - **Linux：** `.AppImage` — 実行権限を付与して起動

> **macOS に関する注意：** アプリはまだコード署名されていません。初回起動時に macOS が「壊れているため開けません」と表示することがあります。最も確実な対処法は、ターミナルで以下のコマンドを実行した後、通常通りアプリを開くことです：
> ```bash
> xattr -cr "/Applications/EVE Settings Manager.app"
> ```
> また、起動がブロックされてから約 1 時間以内であれば、macOS の「システム設定 → プライバシーとセキュリティ」に**このまま開く**ボタンが表示されます。ボタンが表示されない場合は、上記のターミナルコマンドをご利用ください。

---

## 設定フォルダーの選択

起動時、アプリは EVE の設定フォルダーを自動的に検索します。見つからない場合や別の場所を指定したい場合は、**フォルダーを選択**ボタンをクリックしてください。

**デフォルトの場所：**

| プラットフォーム | デフォルトパス |
|---|---|
| macOS | `~/Library/Application Support/CCP/EVE` |
| Windows | `%LOCALAPPDATA%\CCP\EVE` |
| Linux | Wine / Proton のプレフィックスによって異なります |

**自動検索できない主な原因：**

- EVE が標準以外のディレクトリにインストールされている
- Linux/macOS でカスタムランチャー、Wine、または Proton を使用している
- 複数の EVE インストールや地域クライアント（セレニティ / インフィニティ）が存在する

**フォルダーの構造：**

フォルダーにはサーバー名のサブフォルダー（例：`c_tranquility`、`_tq_tranquility`、`c_serenity`）が 1 つ以上含まれている必要があります。各サーバーフォルダー内にはプロファイルフォルダー（`settings_Default`、`settings_Custom` など）があり、そこに `.dat` 設定ファイルが格納されています。

```
CCP/EVE/
├── c_tranquility/
│   ├── settings_Default/
│   │   ├── core_char_12345678.dat
│   │   └── core_user_12345678.dat
│   └── settings_Custom/
└── c_serenity/
    └── settings_Default/
```

**ヒント：** 最上位のゲームフォルダー（例：`CCP/EVE`）を選択するか、サーバーのサブフォルダー（例：`c_tranquility`）を直接指定しても構いません — アプリが自動的に判別します。

---

## データの保存場所

すべての永続データはローカルに保存され、外部サーバーには一切送信されません。

| プラットフォーム | ローカルデータ |
|---|---|
| macOS | `~/Library/Application Support/eve-settings-manager/` |
| Windows | `%APPDATA%\eve-settings-manager\` |
| Linux | `~/.config/eve-settings-manager/` |

---

## アンインストール

- **macOS：** Applications フォルダからアプリを削除します。ローカルデータフォルダは**自動的に削除されません** — 必要に応じて手動で削除してください：`~/Library/Application Support/eve-settings-manager`
- **Windows：** `.exe` ファイルを削除します。完全に削除するにはデータフォルダも削除してください：`%APPDATA%\eve-settings-manager`
- **Linux：** `.AppImage` ファイルを削除します。完全に削除するにはデータフォルダも削除してください：`~/.config/eve-settings-manager`

---

## ソースからビルド

**必要環境：** Node.js 22.13+、pnpm

```bash
git clone https://github.com/mintnick/eve-settings-manager.git
cd eve-settings-manager
pnpm install
pnpm dev        # 開発サーバー + Electron を起動（ホットリロード）
pnpm build      # 型チェック・バンドル・electron-builder によるパッケージ化
```

---

## 免責事項

EVE Online® および関連するすべての名称、ロゴ、アセットは CCP Games の財産です。

---

## ライセンス

MIT — 詳細は [LICENSE](../LICENSE) を参照してください。

---

## 謝辞

<table>
  <tr>
    <td align="center"><a href="https://github.com/Bombe"><img src="https://github.com/Bombe.png?size=160" width="80" alt="Bombe" /><br /><b>@Bombe</b></a></td>
    <td>このアプリの初期バージョンに貢献していただきました。</td>
  </tr>
  <tr>
    <td align="center"><a href="https://github.com/luna-duclos"><img src="https://github.com/luna-duclos.png?size=160" width="80" alt="luna-duclos" /><br /><b>@luna-duclos</b></a></td>
    <td>Linux 版のビルドを追加していただきました。</td>
  </tr>
  <tr>
    <td align="center"><a href="https://github.com/VenomKnightS"><img src="https://github.com/VenomKnightS.png?size=160" width="80" alt="VenomKnightS" /><br /><b>@VenomKnightS</b></a></td>
    <td>キャラクターグループのアイデアを提案し、<a href="https://github.com/VenomKnightS/eve-settings-manager-groups">eve-settings-manager-groups</a> で最初に実装していただきました。</td>
  </tr>
</table>
