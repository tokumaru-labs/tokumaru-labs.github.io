"""Package the five reviewed extension files and their license."""
import argparse
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import re
import xml.etree.ElementTree as ET
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

BASE = Path(__file__).resolve().parent
SOURCE = BASE / "extension"
FILES = ("manifest.json", "mark-read.js", "icon.svg",
         "_locales/en/messages.json", "_locales/ja/messages.json")


def assemble():
    files = {}
    for name in FILES:
        target = (SOURCE / name).resolve(strict=True)
        if target != SOURCE / name:
            raise ValueError("Unexpected link")
        files[name] = target.read_bytes()
    settings = json.loads(files["manifest.json"])
    version = settings["version"]
    if not re.fullmatch(r"\d+\.\d+\.\d+", version):
        raise ValueError("Invalid version")
    if settings["permissions"] != ["messagesRead", "messagesUpdate"]:
        raise ValueError("Unexpected permissions")
    if any(k in settings for k in ("host_permissions", "optional_permissions", "experiment_apis")):
        raise ValueError("Unexpected permissions")
    if settings["background"] != {"scripts": ["mark-read.js"]}:
        raise ValueError("Unexpected background script")
    for locale in ("en", "ja"):
        strings = json.loads(files[f"_locales/{locale}/messages.json"])
        for key in re.findall(r"__MSG_(\w+?)__", json.dumps(settings)):
            if not strings[key]["message"].strip():
                raise ValueError("Empty localized string")
    for elem in ET.fromstring(files["icon.svg"]).iter():
        if elem.tag.split("}")[-1] not in ("svg", "rect", "circle", "path"):
            raise ValueError("Unexpected icon content")
    files["LICENSE.txt"] = (BASE / "LICENSE").read_text(encoding="utf-8").encode("utf-8")
    out = BytesIO()
    with ZipFile(out, "w") as archive:
        for name, content in files.items():
            info = ZipInfo(name, date_time=(2026, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, content, compress_type=ZIP_DEFLATED, compresslevel=9)
    with ZipFile(out) as check:
        if tuple(check.namelist()) != tuple(files) or any(check.read(n) != data for n, data in files.items()):
            raise ValueError("Archive verification failed")
    return f"mark-selected-read-{version}.xpi", out.getvalue()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path)
    args = parser.parse_args()
    filename, data = assemble()
    args.destination.mkdir(parents=True, exist_ok=True)
    path = args.destination / filename
    if not path.exists():
        with path.open("xb") as handle:
            handle.write(data)
    if path.read_bytes() != data:
        raise FileExistsError("Different package already present. Use a new version or directory.")
    print(path, len(data), "bytes", sha256(data).hexdigest())
