"""Read-only contracts for the public website; no network checks or execution of site JS."""
import argparse
import base64
import binascii
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
import re
import subprocess
import sys
import unicodedata
from urllib.parse import unquote, urlsplit

PRODUCTS = ("chicken", "beef", "pork")
JS_TYPES = ("", "module", "text/javascript", "application/javascript")
ARIA_IDREFS = ("aria-controls", "aria-labelledby", "aria-describedby", "aria-owns")


class Site(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.elements = []
        self.scripts = []
        self.script = None
        self.stack = []
        self.heading_text = {}

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        self.elements.append((tag, a, self.getpos()[0], list(self.stack)))
        if tag == "script" and (a.get("type") or "").lower() in JS_TYPES:
            self.script = (a, self.getpos()[0], [])
        if tag not in {"area", "base", "br", "col", "embed", "hr", "img", "input",
                       "link", "meta", "param", "source", "track", "wbr"}:
            self.stack.append((tag, a))

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        self.handle_endtag(tag)

    def handle_endtag(self, tag):
        if tag == "script" and self.script is not None:
            self.scripts.append(self.script)
            self.script = None
        for i in range(len(self.stack) - 1, -1, -1):
            if self.stack[i][0] == tag:
                del self.stack[i:]
                break

    def handle_data(self, data):
        for tag, attrs in reversed(self.stack):
            if tag == "h3" and attrs.get("id", "").endswith("-flavor"):
                self.heading_text.setdefault(attrs["id"], []).append(data)
                break
        if self.script is not None:
            self.script[2].append(data)


def local_path(url, root):
    parts = urlsplit(url)
    if parts.scheme or parts.netloc:
        raise ValueError("expected a local path")
    path = (root / unquote(parts.path).lstrip("/")).resolve()
    if not path.is_relative_to(root):
        raise ValueError("path escapes the public root")
    return path


def webp(data):
    """Check RIFF sizing, chunk boundaries, and presence of coded image data."""
    if len(data) < 20 or data[:4] != b"RIFF" or data[8:12] != b"WEBP":
        return False
    if int.from_bytes(data[4:8], "little") + 8 != len(data):
        return False
    pos, has_frame = 12, False
    while pos + 8 <= len(data):
        tag = data[pos:pos + 4]
        size = int.from_bytes(data[pos + 4:pos + 8], "little")
        end = pos + 8 + size
        if end > len(data) or (size & 1 and end == len(data)):
            return False
        if tag == b"VP8 ":
            if size < 10 or data[pos + 11:pos + 14] != b"\x9d\x01\x2a":
                return False
            has_frame = True
        elif tag == b"VP8L":
            if size < 5 or data[pos + 8] != 0x2F:
                return False
            has_frame = True
        elif tag == b"ANMF":
            has_frame |= size >= 24
        pos = end + (size & 1)
    return has_frame and pos == len(data)


def check_image(payload, kind):
    if kind == "webp":
        return webp(payload)
    if kind in {"jpeg", "jpg"}:
        return payload.startswith(b"\xff\xd8\xff") and payload.endswith(b"\xff\xd9")
    if kind == "png":
        return payload.startswith(b"\x89PNG\r\n\x1a\n") and payload.endswith(b"IEND\xaeB\x60\x82")
    if kind == "gif":
        return payload.startswith((b"GIF87a", b"GIF89a")) and payload.endswith(b";")
    return False


def product_value_matches(site, chunks, errors):
    records = site.elements
    expected = Counter(PRODUCTS)

    def exact(label, actual, count=1):
        if Counter(actual) != Counter({slug: count for slug in expected}):
            errors.append(f"SKU {label}: expected {count} entry/entries per configured product")

    cards = [(a["id"].removesuffix("-flavor"), line)
             for tag, a, line, _ in records
             if tag == "h3" and a.get("id", "").endswith("-flavor")]
    exact("product card IDs", [x for x, _ in cards])
    exact("detail buttons", [a["data-dish"] for tag, a, _, _ in records
                             if tag == "button" and "data-dish" in a], 2)
    exact("scene links", [a["data-scene-pair"] for tag, a, _, _ in records
                          if tag == "a" and "data-scene-pair" in a])
    exact("banner product slides", [a["data-flavor"] for tag, a, _, _ in records
                                     if tag == "img" and "data-flavor" in a])
    exact("tabs", [a.get("id", "").removeprefix("tab-") for tag, a, _, _ in records
                   if tag == "button" and a.get("role") == "tab"])
    exact("panels", [a["id"].removeprefix("panel-") for _, a, _, _ in records
                     if "plate-panel" in (a.get("class") or "").split() and "id" in a])
    for tag, a, line, ancestors in records:
        aid = a.get("id", "")
        if tag == "button" and a.get("role") == "tab":
            if a.get("aria-controls") != "panel-" + aid.removeprefix("tab-"):
                errors.append(f"L{line} SKU tab points at a different product panel")
        for slug in PRODUCTS:
            if aid == "panel-" + slug and a.get("aria-labelledby") != "tab-" + slug:
                errors.append(f"L{line} SKU panel points at a different product tab")
        if tag == "button" and "data-dish" in a:
            panel = next((x.get("id", "") for _, x in reversed(ancestors)
                          if "plate-panel" in (x.get("class") or "").split()), "")
            if panel and panel != "panel-" + a["data-dish"]:
                errors.append(f"L{line} SKU panel detail button points at a different product")
            article = next((x for t, x in reversed(ancestors)
                            if t == "article" and "dish" in (x.get("class") or "").split()), None)
            if article is not None:
                ids = [x.get("id", "") for t, x, _, parents in records
                       if t == "h3" and any(o is article for _, o in parents)]
                if ids != [a["data-dish"] + "-flavor"]:
                    errors.append(f"L{line} SKU card detail button points at a different product")
    for attr in ("data-hero-image", "data-hero-copy"):
        ids = [a[attr] for _, a, _, _ in records if attr in a]
        if ids != [str(i) for i in range(len(PRODUCTS) + 1)]:
            errors.append(f"SKU carousel {attr}: expected one ordered cover and three slides")
    # The code-defined product catalogue is a V19 contract, not a JS execution.
    js = "\n".join(text for _, text, _ in chunks)
    catalogue = re.search(r"\b(?:const|let)\s+data\s*=\s*\{(.*?)^\s*};", js, re.M | re.S)
    if not catalogue:
        errors.append("SKU catalogue data object not found; update the validator if the contract changes")
        return
    entries = re.findall(r"^\s*([a-z][a-z0-9_-]*)\s*:\s*\{", catalogue[1], re.M)
    exact("JS catalogue keys", entries)
    names = dict(re.findall(r"""^\s*(\w+)\s*:\s*\{[^}\n]*?\bname\s*:\s*["']([^"']+)["']""",
                            catalogue[1], re.M))
    normalize = lambda s: unicodedata.normalize("NFC", s).strip()
    for slug in PRODUCTS:
        heading = normalize("".join(site.heading_text.get(slug + "-flavor", [])))
        if not heading or normalize(names.get(slug, "")) != heading:
            errors.append(f"SKU name differs between {slug} card and JS catalogue")
    indexes = dict((slug, int(i)) for slug, i in
                   re.findall(r"^\s*(\w+)\s*:\s*\{\s*idx\s*:\s*(\d+)\b", catalogue[1], re.M))
    if indexes:
        order = [sku for sku, _ in cards]
        if indexes != {sku: i for i, sku in enumerate(order)}:
            errors.append("SKU catalogue idx does not match image card order")


def validate(html, root, node="node"):
    root = root.resolve()
    site = Site()
    site.feed(html)
    site.close()
    errors, codes = [], []
    identities = Counter(a["id"] for _, a, _, _ in site.elements if a.get("id"))
    for key, count in identities.items():
        if count > 1:
            errors.append(f"Duplicate HTML id: {key}")
    images, links = 0, 0
    for tag, a, line, parents in site.elements:
        for attr in ARIA_IDREFS:
            for target in (a.get(attr) or "").split():
                if target not in identities:
                    errors.append(f"L{line} broken {attr} target: {target}")
        if tag == "a":
            target = a.get("href") or ""
            links += 1
            try:
                parts = urlsplit(target)
                if not target or target == "#" or parts.scheme.lower() not in {"", "https", "http", "mailto", "tel"}:
                    raise ValueError("empty or unsupported link")
                if target.startswith("#") and unquote(parts.fragment) not in identities:
                    raise ValueError(f"missing anchor {parts.fragment}")
                if not parts.scheme and not parts.netloc and parts.path:
                    path = local_path(target, root)
                    if path.is_dir():
                        path = path / "index.html"
                    if not path.is_file():
                        raise ValueError("missing local target")
                    if parts.fragment and path.suffix.lower() == ".html":
                        other = Site()
                        other.feed(path.read_text(encoding="utf-8-sig"))
                        if not any(attrs.get("id") == unquote(parts.fragment) for _, attrs, _, _ in other.elements):
                            raise ValueError("missing local target anchor")
                if parts.netloc and not parts.scheme:
                    raise ValueError("protocol-relative links are not allowed")
            except ValueError as exc:
                errors.append(f"L{line} invalid link: {exc}")
        if tag != "img":
            continue
        src = a.get("src")
        if not src:
            if not (a.get("id") == "dimage" or (a.get("data-hero-image") in {"1", "2", "3"}
                                                 and a.get("data-flavor") in PRODUCTS)):
                errors.append(f"L{line} image has no source and is not a known JS placeholder")
            continue
        images += 1
        try:
            if src.startswith("data:"):
                match = re.fullmatch(r"data:image/(webp|png|jpeg|gif);base64,([A-Za-z0-9+/]+={0,2})", src)
                if not match or not check_image(base64.b64decode(match[2], validate=True), match[1]):
                    raise ValueError("invalid inline image encoding, container, or MIME")
            else:
                path = local_path(src, root)
                if not path.is_file() or not check_image(path.read_bytes(), path.suffix.lower()[1:]):
                    raise ValueError("invalid local image")
        except (ValueError, binascii.Error) as exc:
            errors.append(f"L{line} image: {exc}")
    for a, line, parts in site.scripts:
        try:
            text = "".join(parts)
            if a.get("src"):
                text = local_path(a["src"], root).read_text(encoding="utf-8-sig")
            mode = "module" if a.get("type") == "module" else "commonjs"
            result = subprocess.run([node, f"--input-type={mode}", "--check"],
                                    input=text, encoding="utf-8", capture_output=True, timeout=30)
            if result.returncode:
                syntax = next((l.strip() for l in result.stderr.splitlines()
                               if l.lstrip().startswith("SyntaxError")), "Node failed")
                errors.append(f"L{line} JavaScript syntax: {syntax}")
            codes.append((a, text, line))
        except (OSError, ValueError, subprocess.SubprocessError) as exc:
            errors.append(f"L{line} could not check JavaScript: {exc}")
    if not codes:
        errors.append("No executable JavaScript found")
    product_value_matches(site, codes, errors)
    return errors, (len(codes), images, links)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--html", type=Path, default=Path(__file__).resolve().parents[1] / "index.html")
    parser.add_argument("--node", default="node")
    args = parser.parse_args()
    errors, counts = validate(args.html.read_text(encoding="utf-8-sig"), args.html.resolve().parent, args.node)
    if errors:
        print("\n".join(errors), file=sys.stderr)
        return 1
    print(f"Static contracts OK: {counts[0]} JS scripts, {counts[1]} image payloads, "
          f"{counts[2]} links, {len(PRODUCTS)} SKU keys.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
