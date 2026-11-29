
import { useEffect, useState } from 'react'

const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'

function Progress({ student }) {
  const [topics, setTopics] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const fetchProgress = async () => {
      try {
        const response = await fetch(
          `${API_URL}/gap-report?user_id=${student.student_id}`
        )

        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.detail || 'Unable to load progress')
        }

        const report = Array.isArray(data)
          ? data
          : data.gap_report || data.report || data.topics || []

        setTopics(report)
      } catch (err) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }

    fetchProgress()
  }, [student.student_id])

  if (loading) {
    return <p className="p-8 text-gray-500">Loading your progress...</p>
  }

  if (error) {
    return (
      <div className="m-6 rounded-xl bg-red-50 p-5 text-red-600">
        {error}
      </div>
    )
  }

  const totalQuestions = topics.reduce(
    (sum, topic) => sum + (topic.total_questions || 0), 0
  )

  const correctAnswers = topics.reduce(
    (sum, topic) => sum + (topic.correct_answers || 0), 0
  )

  const averageAccuracy = totalQuestions > 0
    ? Math.round((correctAnswers / totalQuestions) * 100)
    : 0

  const weakTopics = topics.filter(
    topic => topic.status === 'Weak'
  ).length

  const strongTopics = topics.filter(
    topic => topic.status === 'Strong'
  ).length

  const stats = [
    {
      label: 'Topics Evaluated',
      value: topics.length,
      icon: '📚',
      color: 'bg-blue-50 text-blue-700'
    },
    {
      label: 'Questions Attempted',
      value: totalQuestions,
      icon: '📝',
      color: 'bg-purple-50 text-purple-700'
    },
    {
      label: 'Correct Answers',
      value: correctAnswers,
      icon: '✅',
      color: 'bg-green-50 text-green-700'
    },
    {
      label: 'Overall Accuracy',
      value: `${averageAccuracy}%`,
      icon: '🎯',
      color: 'bg-orange-50 text-orange-700'
    }
  ]

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">
          Learning Progress
        </h1>
        <p className="mt-2 text-gray-500">
          Track your quiz performance and understand your learning progress.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-500">{stat.label}</span>
              <span className={`rounded-xl p-3 ${stat.color}`}>
                {stat.icon}
              </span>
            </div>
            <p className="mt-4 text-3xl font-bold text-gray-900">
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
          <p className="text-sm text-gray-500">Weak Topics</p>
          <p className="mt-2 text-3xl font-bold text-red-600">
            {weakTopics}
          </p>
          <p className="mt-1 text-sm text-gray-500">
            Topics that need more revision
          </p>
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
          <p className="text-sm text-gray-500">Strong Topics</p>
          <p className="mt-2 text-3xl font-bold text-green-600">
            {strongTopics}
          </p>
          <p className="mt-1 text-sm text-gray-500">
            Topics where you performed well
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
        <h2 className="text-xl font-bold text-gray-900">
          Topic-wise Progress
        </h2>

        {topics.length === 0 ? (
          <p className="mt-5 text-gray-500">
            No quiz progress yet. Complete a Diagnostic Quiz to see your results here.
          </p>
        ) : (
          <div className="mt-5 space-y-6">
            {topics.map((topic) => (
              <div key={topic.topic_id || topic.topic}>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-gray-800">
                      {topic.topic}
                    </p>
                    <p className="text-sm text-gray-500">
                      {topic.correct_answers || 0} correct out of{' '}
                      {topic.total_questions || 0} questions
                    </p>
                  </div>

                  <span className="font-semibold text-gray-700">
                    {Math.round(topic.accuracy || 0)}%
                  </span>
                </div>

                <div className="h-3 overflow-hidden rounded-full bg-gray-100">
                  <div
                    className={`h-full rounded-full ${
                      topic.status === 'Weak'
                        ? 'bg-red-500'
                        : topic.status === 'Medium'
                        ? 'bg-yellow-500'
                        : 'bg-green-500'
                    }`}
                    style={{
                      width: `${Math.min(100, Math.max(0, topic.accuracy || 0))}%`
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default Progress
