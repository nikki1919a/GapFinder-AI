from backend.chunker import chunk_text

sample_text = """
Artificial Intelligence is a branch of computer science.
Machine Learning is a subset of Artificial Intelligence.
Deep Learning uses neural networks to learn complex patterns.
Natural Language Processing helps computers understand human language.
"""

chunks = chunk_text(
    sample_text,
    chunk_size=100,
    overlap=20
)

print("Total chunks:", len(chunks))

for index, chunk in enumerate(chunks, start=1):
    print(f"\nChunk {index}:")
    print(chunk)