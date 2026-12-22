"""Rebuild the reading text from pinned Chinese Wikisource revisions, not live HEAD.

Source, contributors and licence: https://zh.wikisource.org/wiki/莊子
Wikisource transcription and its adaptations: CC BY-SA 4.0.
Requires lxml, requests and opencc-python-reimplemented==0.1.7. Not part of a build.
"""
import json
import re
import time
from pathlib import Path

import requests
from lxml import html
from opencc import OpenCC

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "src" / "data"
CACHE = ROOT / ".cache" / "wikisource"
REVISIONS = [
    12969977, 11117685, 11117686, 12873855, 11117688, 11117689, 11117690,
    11117691, 11117692, 11117696, 11117697, 11117698, 11117699, 11117700,
    11117701, 11117702, 11117703, 11117704, 11117705, 11117707, 11117709,
    11117710, 11117711, 11117712, 11117713, 11117714, 11117715, 11117716,
    11117717, 11117718, 11117719, 11117720, 11117721,
]


def source(order, revision):
    path = CACHE / f"{order:02}.html"
    if not path.exists():
        time.sleep(1)
        response = requests.get(
            "https://zh.wikisource.org/w/index.php",
            params={"oldid": revision},
            headers={"User-Agent": "ZhuangziSite/1.0 (+https://zhuangzi-site.pages.dev/attributions/)"},
            timeout=35,
        )
        response.raise_for_status()
        path.write_bytes(response.content)
    page = path.read_text(encoding="utf8")
    if not re.search(fr'"wgRevisionId":{revision}\b', page):
        raise ValueError(f"{path}: unexpected revision")
    return html.fromstring(page)


def paragraphs(node):
    # The tooltip text is an editorial note, not part of the sentence.
    for child in node.xpath(".//style|.//link"):
        child.drop_tree()
    text = node.text or ""
    notes = []
    for child in node.xpath("./*"):
        assert child.get("class") == "variant-text" and len(child) == 1
        variant = re.fullmatch(r"一作「(.+)」", child[0].text_content())
        assert variant and child.text
        notes.append((len(text), child.text, variant[1]))
        text += child.text + (child.tail or "")
    text = text.rstrip()
    assert text and not re.search(r"[\s<>�]", text)
    # Never move material across a source paragraph or cut mid-sentence.
    start = 0
    for end in [m.end() for m in re.finditer(r"[。？！][」』）]*", text)] + [len(text)]:
        if end == start or (end < len(text) and (end - start < 110 or len(text) - end < 50)):
            continue
        row = {"text": text[start:end]}
        local = [[offset - start, a, b] for offset, a, b in notes if start <= offset < end]
        if local:
            row["variants"] = local
        yield row
        start = end


def main():
    CACHE.mkdir(parents=True, exist_ok=True)
    meta = json.loads((DATA / "chapters" / "metadata.json").read_text(encoding="utf8"))
    edition = []
    traditional = OpenCC("s2t")
    simplified = OpenCC("t2s")
    alphabet = set()
    for ch, revision in zip(meta, REVISIONS, strict=True):
        page = source(ch["order"], revision)
        title = re.match(r"莊子/(\S+)", page.findtext(".//title"))[1]
        assert simplified.convert(title) == ch["title"]
        body, = page.xpath('//*[@id="mw-content-text"]//div[contains(@class,"mw-parser-output")]')
        parts = (row for p in body.xpath("./p") for row in paragraphs(p))
        rows = [{"id": f"{ch['id']}-t{n}", **row} for n, row in enumerate(parts, 1)]
        assert rows and not body.xpath("./*[not(self::p)]//p")
        edition.append({"id": ch["id"], "source": title, "revision": revision, "paragraphs": rows})
        alphabet.update("".join(r["text"] for r in rows))
        alphabet.update((DATA / "chapters" / (ch["id"] + ".json")).read_text(encoding="utf8"))

    # Only the single-character readings used here, never round-trip the base text.
    alphabet.update(traditional.convert("".join(sorted(alphabet))))
    mapping = {c: simplified.convert(c) for c in sorted(alphabet) if simplified.convert(c) != c}
    assert all(len(v) == 1 for v in mapping.values())
    for name, value in [("edition", edition), ("reading-characters", mapping)]:
        out = json.dumps(value, ensure_ascii=False, indent=2) + "\n"
        (DATA / (name + ".json")).write_text(out, encoding="utf8", newline="\n")


if __name__ == "__main__":
    main()
