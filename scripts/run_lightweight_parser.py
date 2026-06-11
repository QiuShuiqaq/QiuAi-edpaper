import json
import re
import sys
import zipfile
from pathlib import Path
from xml.etree import ElementTree


DOCX_NAMESPACE = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}


def configure_stdio() -> None:
    for stream_name in ("stdout", "stderr"):
        stream = getattr(sys, stream_name, None)
        if stream is None or not hasattr(stream, "reconfigure"):
            continue

        stream.reconfigure(encoding="utf-8", errors="replace")


def write_json(payload: dict, *, stream=None) -> None:
    target = stream or sys.stdout
    target.write(json.dumps(payload, ensure_ascii=False))
    target.write("\n")
    target.flush()


def chunk_plain_text(text: str) -> list[dict]:
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    chunks: list[dict] = []
    buffer: list[str] = []
    current_section: str | None = None

    for line in lines:
        if re.fullmatch(r"[A-Z][A-Z\s:-]{3,}", line):
            current_section = line.strip()
            continue

        if len(line) <= 80 and not line.endswith("."):
            current_section = line.strip()
            continue

        buffer.append(line)

        if len("\n".join(buffer)) >= 900:
            chunks.append(
                {
                    "text": "\n".join(buffer),
                    "pageNumber": None,
                    "sectionTitle": current_section,
                }
            )
            buffer = []

    if buffer:
        chunks.append(
            {
                "text": "\n".join(buffer),
                "pageNumber": None,
                "sectionTitle": current_section,
            }
        )

    return chunks


def extract_docx_text(input_path: str) -> str:
    with zipfile.ZipFile(input_path) as archive:
        xml = archive.read("word/document.xml")

    root = ElementTree.fromstring(xml)
    paragraphs: list[str] = []

    for paragraph in root.findall(".//w:p", DOCX_NAMESPACE):
        texts = [
            node.text
            for node in paragraph.findall(".//w:t", DOCX_NAMESPACE)
            if node.text
        ]
        combined = "".join(texts).strip()

        if combined:
            paragraphs.append(combined)

    return "\n".join(paragraphs)


def main() -> int:
    configure_stdio()

    if len(sys.argv) < 2:
        write_json({"error": "Missing input file path"}, stream=sys.stderr)
        return 1

    input_path = sys.argv[1]
    suffix = Path(input_path).suffix.lower()

    if suffix != ".docx":
        write_json(
            {"error": "Lightweight parser currently supports DOCX only."},
            stream=sys.stderr,
        )
        return 1

    try:
        text = extract_docx_text(input_path)
    except Exception as exc:
        write_json(
            {
                "error": "Lightweight parser failed.",
                "detail": str(exc).strip() or exc.__class__.__name__,
            },
            stream=sys.stderr,
        )
        return 1

    if not text.strip():
        write_json(
            {
                "error": "Lightweight parser did not extract usable text.",
            },
            stream=sys.stderr,
        )
        return 1

    payload = {
        "parserName": "lightweight-docx",
        "pageCount": None,
        "chunks": chunk_plain_text(text),
        "warnings": [
            "当前 DOCX 已切换到轻量文本提取链路，优先保证知识库构建稳定完成。"
        ],
        "parseMode": "text",
    }
    write_json(payload)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
