
import { useState } from 'react'

const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'

export default function RevisionPlan({ student }) {
  const [availableHours, setAvailableHours] = useState(3)
  const [planDays, setPlanDays] = useState(7)
  const [revisionPlan, setRevisionPlan] = useState([])
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const generatePlan = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    setLoading(true)

    try {
      const response = await fetch(
        `${API_URL}/generate-revision-plan`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            user_id: Number(student.student_id),
            available_hours: Number(availableHours),
            plan_days: Number(planDays),
          }),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || 'Unable to generate revision plan.')
      }

      setRevisionPlan(data.revision_plan || [])
      setSummary(data)
      setSuccess('Your personalized revision plan was generated successfully.')
    } catch (err) {
      setError(err.message || 'Could not connect to the backend.')
    } finally {
      setLoading(false)
    }
  }

  const groupedPlan = revisionPlan.reduce((groups, item) => {
    const day = item.day

    if (!groups[day]) {
      groups[day] = []
    }

    groups[day].push(item)
    return groups
  }, {})

  return (
    <div className="space-y-6">

      {/* HEADER */}
      <div>
        <h1 className="text-2xl font-bold text-slate-100">
          Adaptive Revision Plan
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Generate a personalized study schedule based on your diagnostic performance.
        </p>
      </div>

      {/* MESSAGES */}
      {error && (
        <div className="rounded-lg border border-red-800 bg-red-950 p-4 text-sm text-red-300">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-lg border border-green-800 bg-green-950 p-4 text-sm text-green-300">
          {success}
        </div>
      )}

      {/* INPUT FORM */}
      <form
        onSubmit={generatePlan}
        className="max-w-2xl space-y-5 rounded-2xl border border-slate-700 bg-slate-900 p-6"
      >
        <h2 className="text-lg font-semibold text-slate-100">
          Planning Preferences
        </h2>

        <div>
          <label className="mb-2 block text-sm font-medium text-slate-300">
            Available Study Hours
          </label>

          <input
            type="number"
            min="0.5"
            max="24"
            step="0.5"
            required
            value={availableHours}
            onChange={(e) => setAvailableHours(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-white outline-none focus:border-blue-500"
          />

          <p className="mt-1 text-xs text-slate-500">
            Enter your available study hours for the planning period.
          </p>
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-slate-300">
            Revision Plan Duration
          </label>

          <select
            value={planDays}
            onChange={(e) => setPlanDays(Number(e.target.value))}
            className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-white outline-none focus:border-blue-500"
          >
            <option value={1}>1 Day</option>
            <option value={3}>3 Days</option>
            <option value={7}>7 Days</option>
            <option value={14}>14 Days</option>
            <option value={21}>21 Days</option>
            <option value={30}>30 Days</option>
          </select>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? 'Generating Plan...' : 'Generate Revision Plan'}
        </button>
      </form>

      {/* SUMMARY */}
      {summary && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">

          <div className="rounded-xl border border-slate-700 bg-slate-900 p-5">
            <p className="text-sm text-slate-400">Total Topics</p>
            <p className="mt-2 text-3xl font-bold text-blue-400">
              {summary.total_topics}
            </p>
          </div>

          <div className="rounded-xl border border-slate-700 bg-slate-900 p-5">
            <p className="text-sm text-slate-400">Planning Duration</p>
            <p className="mt-2 text-3xl font-bold text-purple-400">
              {summary.plan_days} Days
            </p>
          </div>

          <div className="rounded-xl border border-slate-700 bg-slate-900 p-5">
            <p className="text-sm text-slate-400">Available Hours</p>
            <p className="mt-2 text-3xl font-bold text-green-400">
              {summary.available_hours}
            </p>
          </div>

        </div>
      )}

      {/* REVISION SCHEDULE */}
      {revisionPlan.length > 0 && (
        <div className="space-y-5">

          <h2 className="text-xl font-bold text-slate-100">
            Your Study Schedule
          </h2>

          {Object.entries(groupedPlan).map(([day, tasks]) => (
            <div
              key={day}
              className="rounded-xl border border-slate-700 bg-slate-900 p-5"
            >

              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-semibold text-blue-400">
                  Day {day}
                </h3>

                <span className="text-sm text-slate-400">
                  {tasks[0].study_date}
                </span>
              </div>

              <div className="space-y-3">
                {tasks.map((item, index) => (
                  <div
                    key={`${item.topic}-${index}`}
                    className="rounded-lg border border-slate-700 bg-slate-800 p-4"
                  >

                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h4 className="font-semibold text-slate-100">
                          {item.topic}
                        </h4>

                        <p className="mt-1 text-sm text-slate-400">
                          Accuracy: {Number(item.accuracy).toFixed(1)}%
                        </p>
                      </div>

                      <span className="rounded-full bg-blue-950 px-3 py-1 text-sm text-blue-300">
                        {Number(item.allocated_hours).toFixed(2)} Hours
                      </span>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                      <span>
                        Priority: {Number(item.priority_score).toFixed(3)}
                      </span>

                      <span className="rounded-full bg-yellow-950 px-3 py-1 text-yellow-300">
                        {item.status}
                      </span>
                    </div>

                  </div>
                ))}
              </div>

            </div>
          ))}

        </div>
      )}

      {/* EMPTY STATE */}
      {summary && revisionPlan.length === 0 && (
        <div className="rounded-xl border border-slate-700 bg-slate-900 p-6 text-center">
          <p className="text-slate-300">
            No revision tasks were generated. Check your topics and try again.
          </p>
        </div>
      )}

    </div>
  )
}
