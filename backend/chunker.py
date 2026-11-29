def chunk_text(text: str, chunk_size: int = 500, overlap: int = 100):
    """
    Split text into smaller chunks with overlap.
    chunk_size and overlap are measured in characters.
    """

    if chunk_size <= 0:
        raise ValueError("chunk_size must be greater than zero")

    if overlap < 0 or overlap >= chunk_size:
        raise ValueError("overlap must be smaller than chunk_size")

    text = " ".join(text.split())

    chunks = []
    start = 0

    while start < len(text):
        end = min(start + chunk_size, len(text))

        # Prefer ending at a word boundary
        if end < len(text):
            boundary = text.rfind(" ", start, end)
            if boundary > start:
                end = boundary

        chunk = text[start:end].strip()

        if chunk:
            chunks.append(chunk)

        if end >= len(text):
            break

        start = end - overlap

    return chunks


def chunk_pages(pages, chunk_size: int = 500, overlap: int = 100):
    """
    Chunk extracted document pages while preserving page numbers.
    """

    all_chunks = []

    for page in pages:
        page_chunks = chunk_text(
            page["text"],
            chunk_size=chunk_size,
            overlap=overlap
        )

        for index, content in enumerate(page_chunks):
            all_chunks.append({
                "page": page["page"],
                "chunk_index": index,
                "text": content
            })

    return all_chunks