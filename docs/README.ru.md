# EVE Settings Manager

**EVE Online Settings Manager** — десктопное приложение для управления локальными файлами настроек EVE Online: копируйте раскладки интерфейса между персонажами, создавайте резервные копии и восстанавливайте профили, добавляйте заметки к аккаунтам — без запуска игрового клиента.

**Языки:**
[English](../README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-CHT.md) · [Deutsch](README.de.md) · [Français](README.fr.md) · [Español](README.es.md) · [Português (BR)](README.pt-BR.md) · [한국어](README.ko.md) · [日本語](README.ja.md) · [Polski](README.pl.md)

- [Профили и группы](#профили-и-группы)
- [Папка настроек](#выбор-папки-настроек)
- [macOS: «Повреждён»](#начало-работы)
- [Удаление](#удаление)

---

![EVE Settings Manager](screenshots/screenshot-macos.png)

---

## Профили и группы

- **Профили** — позволяют одному персонажу переключаться между разными настройками в разных ситуациях. Это те же профили, что и в лаунчере EVE.
- **Группы** — позволяют разным персонажам внутри одного профиля использовать одни и те же настройки. Чтобы создать группу, нажмите **+** рядом со вкладками групп. Персонаж или аккаунт может входить в несколько групп.
- **Копирование внутри группы** — откройте группу и нажмите зелёный значок в строке, чтобы скопировать её настройки остальным участникам. Персонажи вне группы не затрагиваются.
- **Резервная копия группы** — сохраняет только файлы её участников. Если группа была расформирована, при восстановлении она тоже вернётся.

---

## Начало работы

1. Перейдите на страницу [Releases](https://github.com/mintnick/eve-settings-manager/releases/latest).
2. Загрузите файл для вашей платформы:
   - **macOS:** `.dmg` — откройте и перетащите приложение в папку Applications
   - **Windows:** `.exe` — запустите напрямую, установка не требуется
   - **Linux:** `.AppImage` — сделайте исполняемым и запустите

> **Примечание для macOS:** Приложение ещё не подписано кодом. При первом запуске macOS может сообщить, что оно «повреждено и не может быть открыто». Наиболее надёжный способ исправить это — выполнить следующую команду в Терминале, а затем открыть приложение обычным способом:
> ```bash
> xattr -cr "/Applications/EVE Settings Manager.app"
> ```
> Также в течение примерно 1 часа после заблокированного запуска в разделе Системные настройки → Конфиденциальность и безопасность появится кнопка **Всё равно открыть**. Если кнопка не отображается, используйте команду Терминала выше.

---

## Выбор папки настроек

При запуске приложение автоматически ищет папку настроек EVE. Если она не найдена или требуется указать другое расположение, нажмите кнопку **Выбрать папку**.

**Расположение по умолчанию:**

| Платформа | Путь по умолчанию |
|---|---|
| macOS | `~/Library/Application Support/CCP/EVE` |
| Windows | `%LOCALAPPDATA%\CCP\EVE` |
| Linux | зависит от префикса Wine / Proton |

**Причины, по которым папка может не быть найдена автоматически:**

- EVE установлена в нестандартную директорию
- Используется сторонний лаунчер, Wine или Proton на Linux/macOS
- Установлено несколько клиентов EVE или региональных клиентов (например, Serenity / Infinity)

**Структура папки:**

Папка должна содержать один или несколько подкаталогов с именами серверов (например, `c_tranquility`, `_tq_tranquility`, `c_serenity`). Внутри каждого серверного каталога находятся папки профилей (`settings_Default`, `settings_Custom` и т. д.), в которых хранятся файлы настроек `.dat`.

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

**Совет:** Можно выбрать корневую папку игры (например, `CCP/EVE`) или сразу перейти в подпапку сервера (например, `c_tranquility`) — приложение определит всё автоматически.

---

## Хранение данных

Все постоянные данные хранятся локально — ничто не отправляется на внешние серверы.

| Платформа | Локальные данные |
|---|---|
| macOS | `~/Library/Application Support/eve-settings-manager/` |
| Windows | `%APPDATA%\eve-settings-manager\` |
| Linux | `~/.config/eve-settings-manager/` |

---

## Удаление

- **macOS:** Удалите приложение из папки Applications. Локальная папка с данными **не удаляется автоматически** — при необходимости удалите её вручную: `~/Library/Application Support/eve-settings-manager`
- **Windows:** Удалите файл `.exe`. Для полного удаления также удалите папку с данными: `%APPDATA%\eve-settings-manager`
- **Linux:** Удалите файл `.AppImage`. Для полного удаления также удалите папку с данными: `~/.config/eve-settings-manager`

---

## Сборка из исходного кода

**Требования:** Node.js 22.13+, pnpm

```bash
git clone https://github.com/mintnick/eve-settings-manager.git
cd eve-settings-manager
pnpm install
pnpm dev        # запуск dev-сервера + Electron (горячая перезагрузка)
pnpm build      # проверка типов, сборка и упаковка через electron-builder
```

---

## Отказ от ответственности

EVE Online® и все связанные названия, логотипы и ресурсы являются собственностью CCP Games.

---

## Лицензия

MIT — см. [LICENSE](../LICENSE).

---

## Благодарности

<table>
  <tr>
    <td align="center"><a href="https://github.com/Bombe"><img src="https://github.com/Bombe.png?size=160" width="80" alt="Bombe" /><br /><b>@Bombe</b></a></td>
    <td>за вклад в первую версию приложения.</td>
  </tr>
  <tr>
    <td align="center"><a href="https://github.com/luna-duclos"><img src="https://github.com/luna-duclos.png?size=160" width="80" alt="luna-duclos" /><br /><b>@luna-duclos</b></a></td>
    <td>за добавление сборки для Linux.</td>
  </tr>
  <tr>
    <td align="center"><a href="https://github.com/VenomKnightS"><img src="https://github.com/VenomKnightS.png?size=160" width="80" alt="VenomKnightS" /><br /><b>@VenomKnightS</b></a></td>
    <td>за идею групп персонажей, впервые реализованную в <a href="https://github.com/VenomKnightS/eve-settings-manager-groups">eve-settings-manager-groups</a>.</td>
  </tr>
</table>
