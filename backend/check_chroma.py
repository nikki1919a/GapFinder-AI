
from backend.vector_store import collection

print("\nTotal ChromaDB chunks:", collection.count())

records = collection.get(
    limit=20,
    include=["documents", "metadatas"]
)

print("\nStored records:\n")

for i, metadata in enumerate(records["metadatas"]):
    print(f"\nRecord {i + 1}")
    print("Metadata:", metadata)
    print("Text:", records["documents"][i][:150])
