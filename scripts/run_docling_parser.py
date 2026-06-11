import gc
import json
import os
import re
import sys
from pathlib import Path
from typing import List


TEXT_PAGE_BATCH_SIZE = max(
    1, int(os.environ.get("DOCUMENT_PARSER_TEXT_PAGE_BATCH_SIZE", "8"))
)
OCR_PAGE_BATCH_SIZE = max(
    1, int(os.environ.get("DOCUMENT_PARSER_OCR_PAGE_BATCH_SIZE", "4"))
)
DOCUMENT_TIMEOUT_SECONDS = max(
    30, int(os.environ.get("DOCUMENT_PARSER_DOCUMENT_TIMEOUT_SECONDS", "180"))
)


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


def resolve_artifacts_dir() -> Path:
    configured = os.environ.get("DOCUMENT_PARSER_ARTIFACTS_DIR")
    if configured:
        return Path(configured)

    return Path.cwd() / "storage" / "docling-models"


def parse_mode_argument(argv: list[str]) -> str:
    for arg in argv[2:]:
        if arg.startswith("--mode="):
            value = arg.split("=", 1)[1].strip().lower()
            if value in {"text", "ocr"}:
                return value

    return "text"


def has_probe_argument(argv: list[str]) -> bool:
    return any(arg.strip().lower() == "--probe" for arg in argv[1:])


def get_page_batch_size(mode: str) -> int:
    return OCR_PAGE_BATCH_SIZE if mode == "ocr" else TEXT_PAGE_BATCH_SIZE


def is_pdf_input(input_path: str) -> bool:
    return Path(input_path).suffix.lower() == ".pdf"


def chunk_plain_text(
    text: str,
    page_number: int | None,
    default_section: str | None = None,
) -> tuple[list[dict], str | None]:
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    chunks: List[dict] = []
    buffer: List[str] = []
    current_section = default_section

    for line in lines:
        if line.startswith("#"):
            if buffer:
                chunks.append(
                    {
                        "text": "\n".join(buffer),
                        "pageNumber": page_number,
                        "sectionTitle": current_section,
                    }
                )
                buffer = []
            current_section = line.lstrip("#").strip() or current_section
            continue

        buffer.append(line)
        if len("\n".join(buffer)) >= 900:
            chunks.append(
                {
                    "text": "\n".join(buffer),
                    "pageNumber": page_number,
                    "sectionTitle": current_section,
                }
            )
            buffer = []

    if buffer:
        chunks.append(
            {
                "text": "\n".join(buffer),
                "pageNumber": page_number,
                "sectionTitle": current_section,
            }
        )

    return chunks, current_section


def dedupe_strings(items: list[str]) -> list[str]:
    seen: set[str] = set()
    result: list[str] = []

    for item in items:
        normalized = item.strip()
        if not normalized or normalized in seen:
            continue

        seen.add(normalized)
        result.append(normalized)

    return result


def format_page_error(error_message: str) -> str:
    page_match = re.search(r"Page\s+(\d+):\s*(.*)", error_message, re.IGNORECASE)

    if not page_match:
        return error_message.strip()

    page_number = page_match.group(1)
    detail = page_match.group(2).strip()

    if "bad_alloc" in detail.lower():
        return f"第 {page_number} 页在预处理时内存不足，已跳过该页。"

    if detail:
        return f"第 {page_number} 页解析失败，已跳过。原始错误：{detail}"

    return f"第 {page_number} 页解析失败，已跳过。"


def build_pdf_pipeline_options(mode: str, artifacts_dir: Path):
    from docling.datamodel.pipeline_options import ThreadedPdfPipelineOptions

    options = ThreadedPdfPipelineOptions(
        do_ocr=mode == "ocr",
        do_table_structure=False,
        do_code_enrichment=False,
        do_formula_enrichment=False,
        force_backend_text=mode != "ocr",
        generate_parsed_pages=False,
        ocr_batch_size=1,
        layout_batch_size=1,
        table_batch_size=1,
        queue_max_size=8,
        document_timeout=float(DOCUMENT_TIMEOUT_SECONDS),
    )
    options.artifacts_path = str(artifacts_dir)
    return options


def create_converter(input_path: str, mode: str, artifacts_dir: Path):
    from docling.datamodel.base_models import InputFormat
    from docling.document_converter import DocumentConverter, PdfFormatOption

    if not is_pdf_input(input_path):
        return DocumentConverter()

    return DocumentConverter(
        format_options={
            InputFormat.PDF: PdfFormatOption(
                pipeline_options=build_pdf_pipeline_options(mode, artifacts_dir)
            )
        }
    )


def resolve_pdf_page_count(input_path: str) -> int:
    import pypdfium2 as pdfium

    document = pdfium.PdfDocument(input_path)
    try:
        return len(document)
    finally:
        document.close()


def extract_page_text(document, page_number: int) -> str:
    try:
        markdown = document.export_to_markdown(page_no=page_number).strip()
    except Exception:
        markdown = ""

    if markdown:
        return markdown

    try:
        return document.export_to_text(page_no=page_number).strip()
    except Exception:
        return ""


def convert_range(
    input_path: str,
    mode: str,
    artifacts_dir: Path,
    start_page: int,
    end_page: int,
) -> tuple[list[tuple[int, str]], list[str]]:
    from docling.datamodel.base_models import ConversionStatus

    converter = create_converter(input_path, mode, artifacts_dir)

    try:
        result = converter.convert(
            input_path,
            raises_on_error=False,
            page_range=(start_page, end_page),
        )
    except Exception as exc:
        detail = str(exc).strip() or exc.__class__.__name__
        if start_page == end_page:
            return [], [
                format_page_error(
                    f"Page {start_page}: {detail or 'Unknown parsing failure.'}"
                )
            ]

        midpoint = (start_page + end_page) // 2
        left_pages, left_warnings = convert_range(
            input_path,
            mode,
            artifacts_dir,
            start_page,
            midpoint,
        )
        right_pages, right_warnings = convert_range(
            input_path,
            mode,
            artifacts_dir,
            midpoint + 1,
            end_page,
        )

        return left_pages + right_pages, dedupe_strings(
            [
                f"第 {start_page}-{end_page} 页整段解析失败，系统已自动缩小页范围继续恢复。",
                *left_warnings,
                *right_warnings,
            ]
        )
    finally:
        gc.collect()

    warnings: list[str] = []
    page_texts: list[tuple[int, str]] = []
    available_pages = sorted(getattr(result.document, "pages", {}).keys())

    for page_number in available_pages:
        if page_number < start_page or page_number > end_page:
            continue

        page_text = extract_page_text(result.document, page_number)
        if page_text:
            page_texts.append((page_number, page_text))

    if result.status == ConversionStatus.FAILURE:
        if start_page == end_page:
            return [], dedupe_strings(
                [
                    format_page_error(error.error_message)
                    for error in result.errors
                    if error.error_message
                ]
                or [f"第 {start_page} 页解析失败，已跳过。"]
            )

        midpoint = (start_page + end_page) // 2
        left_pages, left_warnings = convert_range(
            input_path,
            mode,
            artifacts_dir,
            start_page,
            midpoint,
        )
        right_pages, right_warnings = convert_range(
            input_path,
            mode,
            artifacts_dir,
            midpoint + 1,
            end_page,
        )

        return left_pages + right_pages, dedupe_strings(
            [
                f"第 {start_page}-{end_page} 页整段解析失败，系统已自动缩小页范围继续恢复。",
                *left_warnings,
                *right_warnings,
            ]
        )

    if result.status == ConversionStatus.PARTIAL_SUCCESS:
        warnings.append(
            f"第 {start_page}-{end_page} 页仅完成了部分解析，可用页面已保留入库，失败页面已跳过。"
        )

    warnings.extend(
        format_page_error(error.error_message)
        for error in result.errors
        if error.error_message
    )

    expected_pages = set(range(start_page, end_page + 1))
    parsed_pages = {page_number for page_number, _ in page_texts}
    missing_pages = sorted(expected_pages - parsed_pages)

    for page_number in missing_pages:
        warnings.append(f"第 {page_number} 页未能提取到可用文本，已跳过。")

    return page_texts, dedupe_strings(warnings)


def parse_pdf_document(input_path: str, mode: str, artifacts_dir: Path) -> dict:
    page_count = resolve_pdf_page_count(input_path)
    page_batch_size = get_page_batch_size(mode)
    all_page_texts: list[tuple[int, str]] = []
    warnings: list[str] = []

    for start_page in range(1, page_count + 1, page_batch_size):
        end_page = min(start_page + page_batch_size - 1, page_count)
        page_texts, batch_warnings = convert_range(
            input_path,
            mode,
            artifacts_dir,
            start_page,
            end_page,
        )
        all_page_texts.extend(page_texts)
        warnings.extend(batch_warnings)

    all_page_texts.sort(key=lambda item: item[0])

    chunks: list[dict] = []
    current_section = None

    for page_number, page_text in all_page_texts:
        page_chunks, current_section = chunk_plain_text(
            page_text,
            page_number=page_number,
            default_section=current_section,
        )
        chunks.extend(page_chunks)

    parsed_page_count = len({page_number for page_number, _ in all_page_texts})

    if parsed_page_count < page_count:
        warnings.append(
            f"共 {page_count} 页中，成功保留了 {parsed_page_count} 页的可用文本，其余页面因版面或资源限制被跳过。"
        )

    if mode == "ocr":
        warnings.append("OCR mode was used to recover text from the document.")

    return {
        "parserName": "docling",
        "pageCount": page_count,
        "chunks": chunks,
        "warnings": dedupe_strings(warnings),
        "parseMode": mode,
    }


def parse_generic_document(input_path: str, mode: str, artifacts_dir: Path) -> dict:
    converter = create_converter(input_path, mode, artifacts_dir)

    try:
        result = converter.convert(input_path)
        markdown = result.document.export_to_markdown()
        text = markdown.strip() or result.document.export_to_text().strip()
    except Exception as exc:
        detail = str(exc).strip() or exc.__class__.__name__
        payload = {
            "error": "Docling parsing failed.",
            "detail": detail,
        }
        write_json(payload, stream=sys.stderr)
        return {}
    finally:
        gc.collect()

    chunks, _ = chunk_plain_text(text, page_number=None)
    warnings: list[str] = []

    if mode == "ocr":
        warnings.append("OCR mode was used to recover text from the document.")

    return {
        "parserName": "docling",
        "pageCount": None,
        "chunks": chunks,
        "warnings": warnings,
        "parseMode": mode,
    }


def main() -> int:
    configure_stdio()
    artifacts_dir = resolve_artifacts_dir()
    os.environ.setdefault("DOCLING_ARTIFACTS_PATH", str(artifacts_dir))

    if has_probe_argument(sys.argv):
        write_json(
            {
                "status": "ready",
                "python": sys.executable,
                "artifactsPath": str(artifacts_dir),
                "artifactsPresent": artifacts_dir.exists(),
            }
        )
        return 0

    try:
        from docling.datamodel.base_models import InputFormat
        from docling.document_converter import DocumentConverter, PdfFormatOption
        from docling.datamodel.pipeline_options import ThreadedPdfPipelineOptions

        _ = (
            InputFormat,
            DocumentConverter,
            PdfFormatOption,
            ThreadedPdfPipelineOptions,
        )
    except Exception as exc:  # pragma: no cover
        write_json(
            {
                "error": (
                    "Docling is not installed or the Python environment is unavailable. "
                    f"Detail: {exc}"
                )
            },
            stream=sys.stderr,
        )
        return 1

    if not artifacts_dir.exists():
        write_json(
            {
                "error": (
                    "The local Docling artifacts directory does not exist. "
                    f"Expected: {artifacts_dir}"
                )
            },
            stream=sys.stderr,
        )
        return 1

    if len(sys.argv) < 2:
        write_json({"error": "Missing input file path"}, stream=sys.stderr)
        return 1

    input_path = sys.argv[1]
    mode = parse_mode_argument(sys.argv)

    try:
        if is_pdf_input(input_path):
            payload = parse_pdf_document(input_path, mode, artifacts_dir)
        else:
            payload = parse_generic_document(input_path, mode, artifacts_dir)
    except Exception as exc:
        detail = str(exc).strip() or exc.__class__.__name__
        hint = None

        if "bad_alloc" in detail.lower():
            hint = (
                "This PDF exhausted memory during preprocessing. "
                "Please convert it to DOCX and upload again for a more stable ingestion path."
            )

        error_payload = {
            "error": "Docling parsing failed.",
            "detail": detail,
        }

        if hint:
            error_payload["hint"] = hint

        write_json(error_payload, stream=sys.stderr)
        return 1

    if not payload:
        return 1

    write_json(payload)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
