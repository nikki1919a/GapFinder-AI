from backend.gap_analyzer import analyze_topic

student_results = [
    {
        "topic": "Introduction to AI",
        "accuracy": 40,
        "exam_frequency": 5
    },
    {
        "topic": "Machine Learning",
        "accuracy": 65,
        "exam_frequency": 3
    },
    {
        "topic": "Deep Learning",
        "accuracy": 90,
        "exam_frequency": 4
    },
    {
        "topic": "Neural Networks",
        "accuracy": 25,
        "exam_frequency": 6
    }
]

report = []

for item in student_results:

    result = analyze_topic(
        topic=item["topic"],
        accuracy=item["accuracy"],
        exam_frequency=item["exam_frequency"]
    )

    report.append(result)


# Sort topics by highest revision priority
report.sort(
    key=lambda item: item["priority_score"],
    reverse=True
)

print("\n========== GAPFINDER AI KNOWLEDGE GAP REPORT ==========\n")

for item in report:

    print("Topic:", item["topic"])
    print("Accuracy:", str(item["accuracy"]) + "%")
    print("Exam Frequency:", item["exam_frequency"])
    print("Status:", item["status"])
    print("Priority:", item["priority_score"])
    print("Recommendation:", item["recommendation"])
    print("-" * 55)