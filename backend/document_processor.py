import pymupdf
from pathlib import Path


def extract_text_from_pdf(file_path: str):
    """Extract text from a PDF while preserving page numbers."""

    document = pymupdf.open(file_path)
    extracted_pages = []

    for page_number, page in enumerate(document, start=1):
        text = page.get_text("text")

        if text.strip():
            extracted_pages.append({
                "page": page_number,
                "text": text
            })

    document.close()
    return extracted_pages


def extract_text_from_txt(file_path: str):
    """Extract text from a TXT file."""

    content = Path(file_path).read_text(
        encoding="utf-8",
        errors="ignore"
    )

    return [{
        "page": 1,
        "text": content
    }]


def extract_document(file_path: str):
    """Choose the extraction method based on file extension."""

    extension = Path(file_path).suffix.lower()

    if extension == ".pdf":
        return extract_text_from_pdf(file_path)

    elif extension == ".txt":
        return extract_text_from_txt(file_path)

    else:
        raise ValueError("Only PDF and TXT files are supported.")