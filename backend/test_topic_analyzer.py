from backend.topic_analyzer import (
    extract_topics,
    calculate_topic_frequency
)

syllabus = """
UNIT 1: Introduction to Artificial Intelligence
1.1 History of AI
1.2 Applications of AI

UNIT 2: Machine Learning
2.1 Supervised Learning
2.2 Unsupervised Learning

UNIT 3: Deep Learning
3.1 Neural Networks
"""

topics = extract_topics(syllabus)

print("Extracted Topics:")

for topic in topics:
    print("-", topic)

questions = [
    "Explain the applications of Artificial Intelligence.",
    "What is supervised learning?",
    "Explain neural networks.",
    "Describe the history of Artificial Intelligence."
]

frequency = calculate_topic_frequency(topics, questions)

print("\nTopic Frequency:")

for topic, count in frequency.items():
    print(topic, ":", count)