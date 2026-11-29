from backend.chunker import chunk_text
from backend.vector_store import store_chunks, search_chunks

sample_text = """
Artificial Intelligence allows computers to perform tasks
that normally require human intelligence.

Machine Learning is a branch of Artificial Intelligence
that allows computers to learn from data.

Deep Learning uses artificial neural networks
to identify complex patterns in large datasets.

Python is a popular programming language
used in Artificial Intelligence and Machine Learning.
"""

chunks = chunk_text(
    sample_text,
    chunk_size=150,
    overlap=30
)

formatted_chunks = []

for index, chunk in enumerate(chunks):
    formatted_chunks.append({
        "page": 1,
        "chunk_index": index,
        "text": chunk
    })

stored_count = store_chunks(
    user_id=1,
    document_id=999,
    filename="sample_ai_notes.txt",
    chunks=formatted_chunks
)

print("Chunks stored:", stored_count)

query = "How do computers learn from data?"

results = search_chunks(
    user_id=1,
    query=query,
    n_results=3
)

print("\nSearch results:")

for result in results:
    print("\nRelevant text:", result["text"])
    print("Source:", result["metadata"]["filename"])
    print("Page:", result["metadata"]["page"])
    print("Distance:", result["distance"])