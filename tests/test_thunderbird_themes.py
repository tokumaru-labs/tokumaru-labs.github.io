"""Regression checks for the three downloadable static Thunderbird themes."""

from pathlib import Path
import json
import subprocess
import sys
import tempfile
import unittest
import zipfile

ROOT = Path(__file__).resolve().parents[1]
THEMES = ROOT / "thunderbird-themes"
VERSION = "1.1.0"
# Pin the panel, tab and inbox colors independently of the XPI sources.
COLORS = {
    "midnight-cockpit": ("dark", "#050D16", "#1B2B39", "#6AC6FA", "#090F16", "#122F49", "#C5E9FF"),
    "radar-green": ("dark", "#0B150B", "#182C19", "#FFBF6F", "#101B10", "#3B331B", "#FFD08A"),
    "daylight": ("light", "#A9D7DD", "#CDE9E4", "#BC455A", "#FCF8EE", "#D9F1EF", "#045860"),
}


def luminance(color):
    def linear(channel):
        s = int(channel, 16) / 255
        return s / 12.92 if s <= 0.04045 else ((s + 0.055) / 1.055) ** 2.4

    return sum(linear(color[i:i + 2]) * weight
               for i, weight in ((1, 0.2126), (3, 0.7152), (5, 0.0722)))


class ThunderbirdThemes(unittest.TestCase):
    def test_release_and_links(self):
        with tempfile.TemporaryDirectory() as directory:
            subprocess.run([sys.executable, "-B", str(THEMES / "package.py"),
                            "--output", directory], check=True)
            for name in COLORS:
                with self.subTest(theme=name):
                    filename = f"tokumaru-{name}-{VERSION}.xpi"
                    artifact = ROOT / "downloads" / filename
                    self.assertEqual((Path(directory) / filename).read_bytes(), artifact.read_bytes())
                    for lang, path in (("en", THEMES), ("ja", ROOT / "ja" / "thunderbird-themes")):
                        page = (path / "index.html").read_text(encoding="utf-8")
                        self.assertIn('"softwareRequirements": "Thunderbird 140–162"', page)
                        self.assertIn("THUNDERBIRD 140–162", page)
                        article = page.split(f'id="{name}"', 1)[1].split("</article>", 1)[0]
                        self.assertIn(f'href="/downloads/{filename}" download', article)
                        self.assertIn(f'/{name}-{lang}.png"', article)

    def test_static_only(self):
        for slug in COLORS:
            with self.subTest(theme=slug), zipfile.ZipFile(
                ROOT / "downloads" / f"tokumaru-{slug}-{VERSION}.xpi"
            ) as xpi:
                self.assertIsNone(xpi.testzip())
                self.assertCountEqual(xpi.namelist(), [
                    "manifest.json", "icon.png", "inbox.css", "_locales/en/messages.json",
                    "_locales/ja/messages.json",
                ])
                manifest = json.loads(xpi.read("manifest.json"))
                self.assertEqual(set(manifest), {
                    "manifest_version", "name", "version", "description", "author",
                    "default_locale", "homepage_url", "icons", "browser_specific_settings", "theme",
                    "theme_experiment",
                })
                self.assertEqual(manifest["manifest_version"], 2)
                self.assertEqual(manifest["version"], VERSION)
                experiment = manifest["theme_experiment"]
                self.assertEqual(set(experiment), {"colors", "stylesheet"})
                self.assertEqual(experiment["stylesheet"], "inbox.css")
                css = xpi.read("inbox.css").decode("utf-8")
                self.assertNotRegex(css.lower(), r"@import|url\s*\(")
                self.assertIn("(forced-colors: none)", css)
                self.assertIn("#threadPane #threadTree", css)
                self.assertIn("background-color: var(--tl-list)", css)
                self.assertIn("--tree-card-background: var(--tl-unread)", css)
                self.assertIn(") .card-container :is(.sender, .subject)", css)
                self.assertNotIn("& .card-container", css)
                self.assertIn("--unread-color: var(--tl-unread-text)", css)
                names = {k for k in manifest["theme"]["colors"] if k.startswith("tl_")}
                self.assertEqual(experiment["colors"], {k: "--" + k.replace("_", "-") for k in names})
                for variable in experiment["colors"].values():
                    self.assertIn(f"var({variable})", css)
                self.assertEqual(manifest["browser_specific_settings"], {"gecko": {
                    "id": slug + "@tokumaru-labs.github.io", "strict_min_version": "140.0",
                    "strict_max_version": "162.*",
                }})
                self.assertEqual(manifest["default_locale"], "en")
                self.assertEqual(manifest["description"], "__MSG_description__")
                for locale in ("en", "ja"):
                    data = json.loads(xpi.read(f"_locales/{locale}/messages.json"))
                    self.assertTrue(data["description"]["message"].strip())
                self.assertEqual(manifest["icons"], {"128": "icon.png"})
                self.assertTrue(xpi.read("icon.png").startswith(b"\x89PNG\r\n\x1a\n"))
                self.assertEqual(set(manifest["theme"]), {"colors", "properties"})

    def test_midnight_instrument_lights(self):
        data = json.loads((THEMES / "midnight-cockpit" / "manifest.json").read_text(encoding="utf-8"))
        colors = data["theme"]["colors"]
        self.assertEqual(colors["tl_dot"], "#58BBF6")
        self.assertEqual(colors["tl_flag"], "#F6BC60")
        for background in ("tl_list", "tl_card", "tl_unread"):
            for indicator in ("tl_dot", "tl_flag"):
                with self.subTest(background=background, indicator=indicator):
                    ratio = (luminance(colors[indicator]) + 0.05) / (luminance(colors[background]) + 0.05)
                    self.assertGreaterEqual(ratio, 3)

    def test_palette_and_contrast(self):
        for slug, (scheme, frame, sidebar, line, base, unread, emphasis) in COLORS.items():
            data = json.loads((THEMES / slug / "manifest.json").read_text(encoding="utf-8"))
            theme = data["theme"]
            colors = theme["colors"]
            self.assertEqual(theme["properties"], {"color_scheme": scheme})
            self.assertEqual((colors["frame"], colors["sidebar"], colors["tab_line"]),
                             (frame, sidebar, line))
            self.assertEqual((colors["tl_list"], colors["tl_unread"], colors["tl_unread_text"]),
                             (base, unread, emphasis))
            for value in colors.values():
                self.assertRegex(value, r"^#[0-9a-fA-F]{6}$")
            for background, foreground in (
                ("frame", "tab_background_text"), ("frame_inactive", "tab_background_text"),
                ("tab_selected", "tab_text"), ("toolbar", "toolbar_text"),
                ("toolbar_field", "toolbar_field_text"),
                ("toolbar_field_focus", "toolbar_field_text_focus"),
                ("toolbar_field_highlight", "toolbar_field_highlight_text"),
                ("popup", "popup_text"), ("popup_highlight", "popup_highlight_text"),
                ("sidebar", "sidebar_text"), ("sidebar_highlight", "sidebar_highlight_text"),
                ("tl_list", "tl_text"), ("tl_header", "tl_text"),
                ("tl_card", "tl_text"), ("tl_unread", "tl_unread_text"),
                ("tl_unread", "tl_text"), ("tl_list", "tl_unread_text"),
            ):
                with self.subTest(theme=slug, background=background):
                    pair = [luminance(colors[key]) + 0.05 for key in (foreground, background)]
                    self.assertGreaterEqual(max(pair) / min(pair), 4.5)
