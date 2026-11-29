
import { useCallback, useEffect, useState } from 'react'

const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'

export default function GapReport({ student }) {
  const [report, setReport] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [lastUpdated, setLastUpdated] = useState(null)

  const userId = student?.student_id

  // FETCH GAP REPORT
  const fetchReport = useCallback(async () => {
    if (!userId) {
      setError('Student information is missing. Please log in again.')
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')

    try {
      const response = await fetch(
        `${API_URL}/gap-report?user_id=${encodeURIComponent(userId)}`
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.detail || 'Unable to load gap report.'
        )
      }

      // IMPORTANT:
      // Backend returns { user_id, topics_analyzed, gap_report }
      const topics = Array.isArray(data)
        ? data
        : data.gap_report || data.report || data.topics || []

      if (!Array.isArray(topics)) {
        throw new Error('Invalid gap report response from backend.')
      }

      setReport(topics)
      setLastUpdated(new Date())

    } catch (err) {
      setError(err.message || 'Could not connect to backend.')
      setReport([])
    } finally {
      setLoading(false)
    }
  }, [userId])

  // LOAD REPORT ON PAGE OPEN
  useEffect(() => {
    fetchReport()
  }, [fetchReport])

  // STATUS STYLING
  const getStatusStyle = (status) => {
    switch (status?.toLowerCase()) {
      case 'weak':
        return 'bg-red-500/10 text-red-400 border-red-500/30'

      case 'medium':
        return 'bg-yellow-500/10 text-yellow-400 border-yellow-500/30'

      case 'strong':
        return 'bg-green-500/10 text-green-400 border-green-500/30'

      default:
        return 'bg-slate-700 text-slate-300 border-slate-600'
    }
  }

  const getProgressColor = (accuracy) => {
    if (accuracy < 50) return 'bg-red-500'
    if (accuracy < 80) return 'bg-yellow-500'
    return 'bg-green-500'
  }

  const getStatusIcon = (status) => {
    switch (status?.toLowerCase()) {
      case 'weak':
        return '🔴'
      case 'medium':
        return '🟡'
      case 'strong':
        return '🟢'
      default:
        return '⚪'
    }
  }

  // SUMMARY CALCULATIONS
  const averageAccuracy =
    report.length > 0
      ? report.reduce(
          (sum, item) => sum + Number(item.accuracy || 0),
          0
        ) / report.length
      : 0

  const weakCount = report.filter(
    item => item.status?.toLowerCase() === 'weak'
  ).length

  const mediumCount = report.filter(
    item => item.status?.toLowerCase() === 'medium'
  ).length

  const strongCount = report.filter(
    item => item.status?.toLowerCase() === 'strong'
  ).length

  const totalQuestions = report.reduce(
    (sum, item) => sum + Number(item.total_questions || 0),
    0
  )

  const totalCorrect = report.reduce(
    (sum, item) => sum + Number(item.correct_answers || 0),
    0
  )

  // SORT TOPICS BY PRIORITY
  const sortedReport = [...report].sort(
    (a, b) =>
      Number(b.priority_score || 0) -
      Number(a.priority_score || 0)
  )

  if (loading && report.length === 0) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <div className="text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-slate-600 border-t-blue-500" />
          <p className="text-slate-400">
            Analyzing your learning performance...
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 text-slate-100">

      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>
          <h1 className="text-2xl font-bold">
            Knowledge Gap Report
          </h1>

          <p className="mt-1 text-sm text-slate-400">
            Discover what you know and what you need to improve.
          </p>

          {lastUpdated && (
            <p className="mt-2 text-xs text-slate-500">
              Last updated: {lastUpdated.toLocaleTimeString()}
            </p>
          )}
        </div>

        <button
          onClick={fetchReport}
          disabled={loading}
          className="rounded-lg bg-blue-600 px-5 py-2.5 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? 'Refreshing...' : '↻ Refresh Report'}
        </button>

      </div>

      {/* ERROR */}
      {error && (
        <div className="rounded-lg border border-red-800 bg-red-950 p-4 text-sm text-red-300">
          {error}

          <button
            onClick={fetchReport}
            className="ml-3 font-semibold underline"
          >
            Try again
          </button>
        </div>
      )}

      {/* SUMMARY CARDS */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <div className="rounded-xl border border-slate-700 bg-slate-900 p-5">
          <p className="text-sm text-slate-400">
            Average Accuracy
          </p>

          <h2 className="mt-2 text-3xl font-bold text-blue-400">
            {averageAccuracy.toFixed(1)}%
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            Across analyzed topics
          </p>
        </div>

        <div className="rounded-xl border border-red-900 bg-slate-900 p-5">
          <p className="text-sm text-slate-400">
            Weak Topics
          </p>

          <h2 className="mt-2 text-3xl font-bold text-red-400">
            {weakCount}
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            Need immediate revision
          </p>
        </div>

        <div className="rounded-xl border border-yellow-900 bg-slate-900 p-5">
          <p className="text-sm text-slate-400">
            Medium Topics
          </p>

          <h2 className="mt-2 text-3xl font-bold text-yellow-400">
            {mediumCount}
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            Need more practice
          </p>
        </div>

        <div className="rounded-xl border border-green-900 bg-slate-900 p-5">
          <p className="text-sm text-slate-400">
            Strong Topics
          </p>

          <h2 className="mt-2 text-3xl font-bold text-green-400">
            {strongCount}
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            Maintain your understanding
          </p>
        </div>

      </div>

      {/* TOTAL PERFORMANCE */}
      {report.length > 0 && (
        <div className="rounded-xl border border-slate-700 bg-slate-900 p-5">

          <h2 className="text-lg font-bold">
            Overall Diagnostic Performance
          </h2>

          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">

            <div>
              <p className="text-sm text-slate-400">
                Total Questions
              </p>

              <p className="mt-1 text-2xl font-bold">
                {totalQuestions}
              </p>
            </div>

            <div>
              <p className="text-sm text-slate-400">
                Correct Answers
              </p>

              <p className="mt-1 text-2xl font-bold text-green-400">
                {totalCorrect}
              </p>
            </div>

            <div>
              <p className="text-sm text-slate-400">
                Incorrect Answers
              </p>

              <p className="mt-1 text-2xl font-bold text-red-400">
                {Math.max(0, totalQuestions - totalCorrect)}
              </p>
            </div>

          </div>

        </div>
      )}

      {/* EMPTY STATE */}
      {!error && report.length === 0 && (
        <div className="rounded-xl border border-slate-700 bg-slate-900 p-10 text-center">

          <div className="text-5xl">
            📊
          </div>

          <h2 className="mt-4 text-xl font-bold">
            No Gap Report Available
          </h2>

          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-400">
            Complete a diagnostic quiz to identify your weak,
            medium and strong topics.
          </p>

        </div>
      )}

      {/* TOPIC-WISE ANALYSIS */}
      {sortedReport.length > 0 && (
        <div className="space-y-4">

          <div>
            <h2 className="text-xl font-bold">
              Topic-wise Analysis
            </h2>

            <p className="mt-1 text-sm text-slate-400">
              Topics are ordered by revision priority.
            </p>
          </div>

          {sortedReport.map((item, index) => {

            const accuracy = Math.min(
              100,
              Math.max(0, Number(item.accuracy || 0))
            )

            return (
              <div
                key={item.topic_id || index}
                className="rounded-xl border border-slate-700 bg-slate-900 p-5"
              >

                {/* TOPIC HEADER */}
                <div className="flex flex-wrap items-start justify-between gap-3">

                  <div>
                    <div className="flex items-center gap-2">

                      <span className="text-lg">
                        {getStatusIcon(item.status)}
                      </span>

                      <h3 className="text-lg font-semibold">
                        {item.topic || 'Unnamed Topic'}
                      </h3>

                    </div>

                    <p className="mt-2 text-sm text-slate-400">
                      Questions attempted: {item.total_questions ?? 0}
                      {' | '}
                      Attempts: {item.total_attempts ?? 0}
                    </p>
                  </div>

                  <span
                    className={`rounded-full border px-3 py-1 text-sm font-semibold ${getStatusStyle(item.status)}`}
                  >
                    {item.status || 'Not classified'}
                  </span>

                </div>

                {/* ACCURACY */}
                <div className="mt-5">

                  <div className="mb-2 flex justify-between text-sm">

                    <span className="text-slate-400">
                      Topic Accuracy
                    </span>

                    <span className="font-bold">
                      {accuracy.toFixed(1)}%
                    </span>

                  </div>

                  <div className="h-3 overflow-hidden rounded-full bg-slate-700">

                    <div
                      className={`h-full rounded-full transition-all duration-500 ${getProgressColor(accuracy)}`}
                      style={{
                        width: `${accuracy}%`
                      }}
                    />

                  </div>

                </div>

                {/* STATISTICS */}
                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">

                  <div className="rounded-lg bg-slate-800 p-3">

                    <p className="text-xs text-slate-400">
                      Correct Answers
                    </p>

                    <p className="mt-1 text-lg font-bold text-green-400">
                      {item.correct_answers ?? 0}
                    </p>

                  </div>

                  <div className="rounded-lg bg-slate-800 p-3">

                    <p className="text-xs text-slate-400">
                      Exam Frequency
                    </p>

                    <p className="mt-1 text-lg font-bold">
                      {item.exam_frequency ?? 0}
                    </p>

                  </div>

                  <div className="rounded-lg bg-slate-800 p-3">

                    <p className="text-xs text-slate-400">
                      Priority Score
                    </p>

                    <p className="mt-1 text-lg font-bold text-blue-400">
                      {Number(item.priority_score || 0).toFixed(3)}
                    </p>

                  </div>

                </div>

                {/* RECOMMENDATION */}
                {item.recommendation && (
                  <div className="mt-4 rounded-lg border border-blue-900 bg-blue-950/40 p-4">

                    <p className="text-sm font-semibold text-blue-400">
                      Recommended Action
                    </p>

                    <p className="mt-2 text-sm leading-6 text-slate-300">
                      {item.recommendation}
                    </p>

                  </div>
                )}

                {/* NO ATTEMPTS */}
                {Number(item.total_attempts || 0) === 0 && (
                  <p className="mt-3 text-sm text-yellow-400">
                    This topic has not been assessed yet.
                  </p>
                )}

              </div>
            )
          })}

        </div>
      )}

    </div>
  )
}
