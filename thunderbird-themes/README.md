# Tokumaru Labs Thunderbird Themes

[Compare the themes and download](https://tokumaru-labs.github.io/thunderbird-themes/) · [日本語の比較と導入方法](https://tokumaru-labs.github.io/ja/thunderbird-themes/)

Three standalone static themes for Thunderbird desktop versions 140 through 162. Each adapts a [Tokumaru VS Code theme](../vscode-themes/) for tabs, search, toolbars, folders and the message list. Both table and card layouts distinguish unread mail. The inbox palette uses [Thunderbird theme experiments](https://developer.thunderbird.net/add-ons/web-extension-themes#theme-experiments). Colors can vary by version and display preferences, including high contrast.

| Theme | Palette | Download |
| --- | --- | --- |
| Midnight Cockpit | Midnight navy, ice blue and amber | [XPI](https://tokumaru-labs.github.io/downloads/tokumaru-midnight-cockpit-1.1.0.xpi) |
| Radar Green | Deep green, amber and pale lime | [XPI](https://tokumaru-labs.github.io/downloads/tokumaru-radar-green-1.1.0.xpi) |
| Daylight | Aqua, warm ivory and coral | [XPI](https://tokumaru-labs.github.io/downloads/tokumaru-daylight-1.1.0.xpi) |

## Install or switch

Save the desired XPI. In Thunderbird, open **☰ → Add-ons and Themes**. Use the gear menu to select **Install Add-on From File…** and choose the saved file. Repeat for other colors. To switch back, enable your previous theme under **Themes**.

Each XPI includes only a manifest, the shared inbox stylesheet, one PNG icon and localized English and Japanese descriptions. The themes request no permissions, run no scripts and make no network requests. The illustrated scenes and preview controls are confined to the website. Screenshots use fictional local messages.

## Build and check

From the repository root, with Python 3.12 or later and the standard library, run

```sh
python -B thunderbird-themes/package.py
python -B -m unittest discover -s tests -p 'test_thunderbird_themes.py' -v
```

The builder writes deterministic XPI archives to `downloads/`. Use `--output PATH` for a separate build. Each icon has an editable SVG source beside the PNG. The checked-in PNG is packaged directly. Keep the add-on IDs stable across releases.

The message list uses a theme experiment. Thunderbird Add-ons requires an upper compatibility limit for these themes. Test the table and card layouts on each new major version before updating `strict_max_version` and the compatibility range on both pages.

Version 1.1.0 was tested in isolated profiles on Windows with Thunderbird 140.17 ESR, 153.9 ESR and 162.0. The tests cover installation, list and card colors, switching themes and returning to the default.

[MIT license for the themes](LICENSE) · [Report an issue](https://github.com/tokumaru-labs/tokumaru-labs.github.io/issues)

To check both languages in Chromium, WebKit and Firefox, serve the repository root on loopback with `python -m http.server 58317 --bind 127.0.0.1`. From a second shell at the repository root, run `node tests/thunderbird-themes.cjs` with Playwright and its three browsers available.
