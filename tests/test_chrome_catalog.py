"""Keep the bilingual Chrome cards, store buttons and schema.org listings in sync."""

import json
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]


def read(page):
    return (ROOT / page / "index.html").read_text(encoding="utf-8")


def listings(html):
    data = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', html, re.S)[1])
    return {app["installUrl"]: app["softwareVersion"] for app in data.get("@graph", [data])}


class ChromeCatalogTests(unittest.TestCase):
    def check_listing(self, fragment, url, version):
        self.assertIn(f'href="{url}"', fragment)
        self.assertRegex(fragment, rf'v{re.escape(version)}(?![\d.])')

    def test_extension_cards_match_both_guides(self):
        for slug in ("nagamaru-capture", "transcript-sidecar", "arcade-counter-timer", "progress-sidecar"):
            for prefix in ("", "ja/"):
                with self.subTest(slug=slug, prefix=prefix):
                    guide = read(prefix + slug)
                    self.assertEqual(listings(guide), listings(read(slug)))
                    (url, version), = listings(guide).items()
                    cards = re.findall(r'<article\b.*?</article>', read(prefix), re.S)
                    card, = [c for c in cards if f'href="/{prefix}{slug}/"' in c]
                    self.check_listing(card, url, version)
                    self.check_listing(guide.split("</head>")[1], url, version)

    def test_chrome_theme_links_and_versions(self):
        expected = listings(read("chrome-themes"))
        self.assertEqual(len(expected), 2)
        for prefix in ("", "ja/"):
            gallery = read(prefix + "chrome-themes")
            self.assertEqual(listings(gallery), expected)
            for url, version in expected.items():
                with self.subTest(prefix=prefix, url=url):
                    cards = re.findall(r'<section class="pcard".*?</section>', gallery, re.S)
                    card, = [c for c in cards if f'href="{url}"' in c]
                    self.check_listing(card, url, version)
                    self.assertRegex(read(prefix), rf'href="{re.escape(url)}"[^>]*>[^<]*v{re.escape(version)}(?![\d.])')
            guide = read(prefix + "midnight-cockpit")
            (url, version), = listings(guide).items()
            self.assertEqual(expected[url], version)
            self.check_listing(guide.split("</head>")[1], url, version)
