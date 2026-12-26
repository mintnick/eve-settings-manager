<p align="center">
  <img src="docs/icon_pack/icon-128.png" width="96" alt="EVE Settings Manager" />
</p>

<h1 align="center">EVE Settings Manager</h1>

<p align="center">
  A desktop app for managing your local EVE Online settings files —<br>
  copy layouts between characters, back up profiles, and keep notes on accounts,<br>
  all without touching the game client.
</p>

<p align="center">
  <a href="https://github.com/mintnick/eve-settings-manager/releases/latest"><strong>Download ⬇</strong></a>
</p>

<p align="center">
  <a href="docs/README.zh-CN.md">简体中文</a> · <a href="docs/README.zh-CHT.md">繁體中文</a> · <a href="docs/README.ru.md">Русский</a> · <a href="docs/README.de.md">Deutsch</a> · <a href="docs/README.fr.md">Français</a> · <a href="docs/README.es.md">Español</a> · <a href="docs/README.pt-BR.md">Português (BR)</a> · <a href="docs/README.ko.md">한국어</a> · <a href="docs/README.ja.md">日本語</a> · <a href="docs/README.pl.md">Polski</a>
</p>

- [Profiles and Groups](#profiles-and-groups)
- [Settings Folder](#selecting-the-settings-folder)
- [macOS: "Damaged"](#download)
- [Uninstall](#uninstalling)

---

![EVE Settings Manager](docs/screenshots/screenshot-macos.png)

---

## Profiles and Groups

- **Profiles** — let one character switch between different settings for different situations. These are the same profiles you see in the EVE launcher.
- **Groups** — let different characters in the same profile share the same settings. Click **+** next to the group tabs to create one. A character or account can be in several groups.
- **Copy within a group** — open a group and click the green icon on a row to copy its settings to the others in that group. Characters outside the group are not touched.
- **Back up a group** — saves only its members' files. Restoring the backup also brings the group back if you removed it.

---

## Download

Go to the [Releases](https://github.com/mintnick/eve-settings-manager/releases/latest) page and download for your platform:

- **macOS** — `.dmg` — open and drag to Applications
- **Windows** — `.exe` — run directly, no installation needed
- **Linux** — `.AppImage` — make executable and run

> **macOS note:** The app is not yet code-signed. On first launch macOS may say it is "damaged and can't be opened". The most reliable fix is to run this in Terminal, then open the app normally:
> ```bash
> xattr -cr "/Applications/EVE Settings Manager.app"
> ```
> Alternatively, macOS shows an **Open Anyway** button in System Settings → Privacy & Security for about an hour after the blocked launch. If you don't see it, use the Terminal command above.

---

## Selecting the Settings Folder

The app looks for your EVE settings folder automatically on startup. If it is not found, or you need to point it to a different location, use the **Choose Folder** button.

**Default locations:**

| Platform | Default path |
|---|---|
| macOS | `~/Library/Application Support/CCP/EVE` |
| Windows | `%LOCALAPPDATA%\CCP\EVE` |
| Linux | varies by Wine / Proton prefix |

**Why it might not be found automatically:**

- EVE was installed to a non-standard directory
- You are using a custom launcher, Wine, or Proton on Linux/macOS
- You have multiple EVE installations or regional clients (e.g. Serenity/Infinity)

**What the folder looks like:**

The folder should contain one or more server subfolders named after the server (e.g. `c_tranquility`, `_tq_tranquility`, `c_serenity`). Inside each server folder are profile folders (`settings_Default`, `settings_Custom`, etc.), which in turn contain the `.dat` settings files.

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

**Tip:** You can select either the top-level game folder (e.g. `CCP/EVE`) or navigate directly into a server subfolder (e.g. `c_tranquility`) — the app will figure out the rest.

---

## Data & Privacy

Everything is stored locally — nothing is sent to any server (ESI character name lookups use the official EVE API and contain no personal data).

| Platform | Local data |
|---|---|
| macOS | `~/Library/Application Support/eve-settings-manager/` |
| Windows | `%APPDATA%\eve-settings-manager\` |
| Linux | `~/.config/eve-settings-manager/` |

---

## Uninstalling

- **macOS:** Delete the app from Applications. The data folder is not removed automatically — delete it manually if you want a clean uninstall: `~/Library/Application Support/eve-settings-manager`
- **Windows:** Delete the `.exe`. Also delete the data folder to remove everything: `%APPDATA%\eve-settings-manager`
- **Linux:** Delete the `.AppImage`. Also delete the data folder to remove everything: `~/.config/eve-settings-manager`

---

## Building from Source

**Prerequisites:** Node.js 22.13+, pnpm

```bash
git clone https://github.com/mintnick/eve-settings-manager.git
cd eve-settings-manager
pnpm install
pnpm dev        # dev server + Electron with hot reload
pnpm build      # type-check, bundle, and package
```

---

## Disclaimer

EVE Online® and all related names, logos, and assets are the property of CCP Games.

---

## License

MIT — see [LICENSE](LICENSE)

---

## Special Thanks

<table>
  <tr>
    <td align="center"><a href="https://github.com/Bombe"><img src="https://github.com/Bombe.png?size=160" width="80" alt="Bombe" /><br /><b>@Bombe</b></a></td>
    <td>for contributions to the original version of this app.</td>
  </tr>
  <tr>
    <td align="center"><a href="https://github.com/luna-duclos"><img src="https://github.com/luna-duclos.png?size=160" width="80" alt="luna-duclos" /><br /><b>@luna-duclos</b></a></td>
    <td>for adding the Linux build.</td>
  </tr>
  <tr>
    <td align="center"><a href="https://github.com/VenomKnightS"><img src="https://github.com/VenomKnightS.png?size=160" width="80" alt="VenomKnightS" /><br /><b>@VenomKnightS</b></a></td>
    <td>for the idea of character groups, first built in <a href="https://github.com/VenomKnightS/eve-settings-manager-groups">eve-settings-manager-groups</a>.</td>
  </tr>
</table>
