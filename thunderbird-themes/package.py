"""Rebuild each Thunderbird static theme using only the public runtime files."""

from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_STORED
import argparse
import hashlib
import json

ROOT = Path(__file__).resolve().parent
THEMES = ("midnight-cockpit", "radar-green", "daylight")
FILES = ("manifest.json", "icon.png", "inbox.css", "_locales/en/messages.json", "_locales/ja/messages.json")


def build(slug, output):
    folder = ROOT / slug
    manifest = json.loads((folder / "manifest.json").read_text(encoding="utf-8"))
    archive = output / f"tokumaru-{slug}-{manifest['version']}.xpi"
    with ZipFile(archive, "w", compression=ZIP_STORED) as xpi:
        for name in FILES:
            path = (ROOT if name == "inbox.css" else folder) / name
            if name.endswith((".json", ".css")):
                data = path.read_text(encoding="utf-8").encode("utf-8")
            else:
                data = path.read_bytes()
            entry = ZipInfo(name)
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            xpi.writestr(entry, data)
    print(hashlib.sha256(archive.read_bytes()).hexdigest(), archive.name)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT.parent / "downloads")
    args = parser.parse_args()
    args.output.mkdir(exist_ok=True, parents=True)
    for theme in THEMES:
        build(theme, args.output)
