"""Check the exported word slips against local copies of the linked Jishi leaves."""
import argparse
import json
import re
from pathlib import Path

from lxml import html

ROOT = Path(__file__).resolve().parents[2]
SOURCE = "https://ancient-china-books.github.io/zhuangzijishi/OEBPS/Text/"


def read_json(path):
    return json.loads(path.read_text(encoding="utf8"))


def verify(directory):
    data = ROOT / "src" / "data"
    characters = str.maketrans(read_json(data / "reading-characters.json"))
    chapters = read_json(data / "chapters" / "metadata.json")
    issues = []
    total = 0
    for chapter in chapters:
        if chapter["category"] != "内篇":
            continue
        page = ROOT / "out" / "chapters" / chapter["id"] / "text"
        payload = (page / "index.txt").read_text(encoding="utf8")
        # Use the URL actually passed to the reader, not a second chapter-to-leaf table.
        leaf, = re.findall(r'"jishi":"' + re.escape(SOURCE) + r'(\d+\.html)"', payload)
        source, = directory.glob(f"*{leaf}")
        dom = html.parse(str(source), parser=html.HTMLParser(encoding="utf8"))
        heading = dom.find(".//h1").text_content().translate(characters)
        if not heading.startswith(chapter["title"]):
            raise ValueError(f"{chapter['id']}: unexpected source {leaf}: {heading}")
        paragraphs = {}
        for node in dom.xpath("//p[@id]"):
            anchor = node.get("id")
            if anchor in paragraphs:
                raise ValueError(f"{leaf}: duplicate anchor {anchor}")
            paragraphs[anchor] = node.text_content()
        count = 0
        for pid, words in read_json(page / "slips.json")["entries"].items():
            for word in words:
                if "basis" not in word:
                    continue
                number, note = word["basis"]
                anchor = f"p{number}"
                quotes = re.findall("「([^」]+)」", note)
                if not quotes or any(q not in paragraphs.get(anchor, "") for q in quotes):
                    issues.append(f"{pid}:{word['start']} {word['raw'][1]} {leaf}#{anchor} {note}")
                count += len(quotes)
        print(f"{chapter['id']} {leaf}: {count}")
        total += count
    if issues or not total:
        raise SystemExit("Unverified references:\n" + "\n".join(issues))
    print(f"Verified {total} quotations at their cited paragraphs.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path, help="Local directory containing 5783.html through 5789.html")
    verify(parser.parse_args().directory)
