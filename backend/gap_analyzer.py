def classify_topic(accuracy):
    """
    Classify a topic based on student accuracy.
    Accuracy is expected as a percentage from 0 to 100.
    """

    if accuracy < 0 or accuracy > 100:
        raise ValueError("Accuracy must be between 0 and 100")

    if accuracy < 50:
        return "Weak"

    elif accuracy < 80:
        return "Medium"

    else:
        return "Strong"


def calculate_priority(accuracy, exam_frequency):
    """
    Higher priority means the student should revise this topic sooner.

    accuracy: percentage from 0 to 100
    exam_frequency: number of matching past-paper questions
    """

    if exam_frequency < 0:
        raise ValueError("Exam frequency cannot be negative")

    accuracy_ratio = accuracy / 100

    priority = (
        (1 - accuracy_ratio)
        * (1 + exam_frequency * 0.2)
    )

    return round(priority, 3)


def analyze_topic(topic, accuracy, exam_frequency):
    """
    Generate a complete knowledge-gap report for one topic.
    """

    status = classify_topic(accuracy)

    priority = calculate_priority(
        accuracy,
        exam_frequency
    )

    if status == "Weak":
        recommendation = "Revise this topic and practice more questions."

    elif status == "Medium":
        recommendation = "Review important concepts and solve practice questions."

    else:
        recommendation = "Maintain your understanding with regular revision."

    return {
        "topic": topic,
        "accuracy": accuracy,
        "exam_frequency": exam_frequency,
        "status": status,
        "priority_score": priority,
        "recommendation": recommendation
    }