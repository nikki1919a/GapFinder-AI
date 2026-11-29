from pathlib import Path

import chromadb
from chromadb.utils.embedding_functions import DefaultEmbeddingFunction

# Ensure ChromaDB directory exists
CHROMA_DIR = Path("storage/chroma_db")
CHROMA_DIR.mkdir(parents=True, exist_ok=True)

client = chromadb.PersistentClient(path=str(CHROMA_DIR))


embedding_function = DefaultEmbeddingFunction()

collection = client.get_or_create_collection(
    name="gapfinder_documents",
    embedding_function=embedding_function,
    metadata={"hnsw:space": "cosine"}
)


def store_chunks(user_id, document_id, filename, chunks, doc_type="Study Material"):
    ids = []
    documents = []
    metadatas = []

    for chunk in chunks:
        chunk_id = (
            f"doc-{document_id}-page-{chunk['page']}"
            f"-chunk-{chunk['chunk_index']}"
        )

        ids.append(chunk_id)
        documents.append(chunk["text"])

        metadatas.append({
            "user_id": user_id,
            "document_id": document_id,
            "filename": filename,
            "doc_type": doc_type,
            "page": chunk["page"],
            "chunk_index": chunk["chunk_index"]
        })

    if documents:
        collection.upsert(
            ids=ids,
            documents=documents,
            metadatas=metadatas
        )

    return len(documents)


def search_chunks(user_id, query, n_results=3, doc_type="Study Material"):
    total_chunks = collection.count()

    if total_chunks == 0:
        return []

    results = collection.query(
        query_texts=[query],
        n_results=min(n_results, total_chunks),
        where={
            "$and": [
                {"user_id": user_id},
                {"doc_type": doc_type}
            ]
        }
    )

    matches = []

    if not results["documents"] or not results["documents"][0]:
        return []

    for index, document in enumerate(results["documents"][0]):
        matches.append({
            "text": document,
            "metadata": results["metadatas"][0][index],
            "distance": results["distances"][0][index]
        })

    return matches

def get_user_document_chunks(user_id):
    results = collection.get(
        where={"user_id": user_id},
        include=["documents", "metadatas"]
    )

    chunks = []

    documents = results.get("documents") or []
    metadatas = results.get("metadatas") or []

    for index, document in enumerate(documents):
        metadata = metadatas[index] if index < len(metadatas) else {}

        if metadata.get("doc_type") not in [
            "Syllabus",
            "Study Material"
        ]:
            continue

        if not document or not document.strip():
            continue

        chunks.append({
            "text": document,
            "metadata": metadata
        })

    return chunks