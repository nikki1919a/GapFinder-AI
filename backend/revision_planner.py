
def generate_revision_plan(topics, available_hours, plan_days=7):
    """
    topics: list of dictionaries containing topic, accuracy,
            exam_frequency and priority_score.
    available_hours: total study hours available.
    plan_days: number of days for the plan.
    """

    if available_hours <= 0:
        raise ValueError("Available hours must be greater than zero.")

    if plan_days <= 0:
        raise ValueError("Plan days must be greater than zero.")

    if not topics:
        return []

    # Prioritize topics with higher priority scores.
    prioritized_topics = sorted(
        topics,
        key=lambda item: item["priority_score"],
        reverse=True
    )

    total_priority = sum(
        max(topic["priority_score"], 0.01)
        for topic in prioritized_topics
    )

    daily_hours = available_hours / plan_days
    plan = []

    for index, topic in enumerate(prioritized_topics):
        weight = max(topic["priority_score"], 0.01)

        allocated_hours = (
            available_hours * weight / total_priority
        )

        # Spread each topic's revision across the plan days.
        hours_per_day = allocated_hours / plan_days

        for day in range(1, plan_days + 1):
            plan.append({
                "topic": topic["topic"],
                "day": day,
                "allocated_hours": round(hours_per_day, 2),
                "priority_score": topic["priority_score"],
                "accuracy": topic["accuracy"],
                "status": "Pending"
            })

    return plan
