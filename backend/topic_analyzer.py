import re
from backend.vector_store import embedding_function

def extract_topics(text: str):
    topics = []

    lines = text.splitlines()

    patterns = [
        # UNIT 1: Introduction to AI
        r"^(?:unit|chapter|module)\s*\d+\s*[:\-\.]?\s*(.+)$",

        # 1. Introduction to AI
        # 1.1 History of AI
        # 2.3.1 Neural Networks
        r"^\d+(?:\.\d+)*[\.\)]\s*(.+)$"
    ]

    for line in lines:
        cleaned = line.strip()

        if not cleaned:
            continue

        for pattern in patterns:
            match = re.match(pattern, cleaned, re.IGNORECASE)

            if match:
                topic = match.group(1).strip()
                # Remove numbering accidentally captured from headings
                topic = re.sub(r"^\d+(?:\.\d+)*[\.\)]?\s*", "", topic)

                if len(topic) > 2:
                    topics.append(topic)

                break

    return list(dict.fromkeys(topics))


def calculate_topic_frequency(topics, questions, threshold=0.45):
    """
    Match questions with topics using embedding similarity.
    Higher similarity means stronger semantic relevance.
    """

    if not topics or not questions:
        return {topic: 0 for topic in topics}

    topic_embeddings = embedding_function(topics)
    question_embeddings = embedding_function(questions)

    frequency = {topic: 0 for topic in topics}

    for question_embedding in question_embeddings:

        for index, topic_embedding in enumerate(topic_embeddings):

            dot_product = sum(
                a * b for a, b in zip(question_embedding, topic_embedding)
            )

            topic_norm = sum(a * a for a in topic_embedding) ** 0.5
            question_norm = sum(a * a for a in question_embedding) ** 0.5

            if topic_norm == 0 or question_norm == 0:
                continue

            similarity = dot_product / (topic_norm * question_norm)

            if similarity >= threshold:
                frequency[topics[index]] += 1

    return frequency