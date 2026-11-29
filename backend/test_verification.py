import json

from backend.rag_engine import (
    retrieve_context,
    format_citations,
    verify_answer_claims
)


# Use the existing uploaded document
user_id = 1
question = "What is Machine Learning?"

# Retrieve relevant source chunks
retrieved_chunks = retrieve_context(
    user_id=user_id,
    question=question,
    top_k=5
)

if not retrieved_chunks:
    print("No source context found. Upload the study material first.")
    raise SystemExit

# Generate citation metadata
citations = format_citations(retrieved_chunks)

# Deliberately introduce a claim not supported by the PDF
test_answer = (
    "Machine Learning was invented in 1950 by Alan Turing "
    "[Source 1: gapfinder_ai_test_notes.pdf, Page 1]."
)

# Verify the deliberately unsupported claim
verification = verify_answer_claims(
    answer=test_answer,
    retrieved_chunks=retrieved_chunks,
    citations=citations
)

print(json.dumps(verification, indent=2))