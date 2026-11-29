
import { useState } from 'react'

const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'

function AITutor({ student }) {
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const askQuestion = async (e) => {
    e.preventDefault()

    if (!question.trim()) {
      setError('Please enter a question.')
      return
    }

    setLoading(true)
    setError('')
    setAnswer(null)

    try {
      const response = await fetch(`${API_URL}/ask-question`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          user_id: Number(student.student_id),
          question: question.trim(),
          top_k: 5,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          typeof data.detail === 'string'
            ? data.detail
            : 'Unable to get an answer. Please try again.'
        )
      }

      if (!data.success) {
        throw new Error(data.message || 'No answer could be generated.')
      }

      setAnswer(data)
    } catch (err) {
      setError(err.message || 'Something went wrong.')
    } finally {
      setLoading(false)
    }
  }

  const citations = answer?.citations || []

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">AI Tutor</h1>
        <p className="mt-2 text-gray-500">
          Ask questions and get answers grounded in your uploaded study materials.
        </p>
      </div>

      <div className="rounded-2xl border border-indigo-100 bg-gradient-to-r from-indigo-50 to-purple-50 p-6">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-white p-3 text-2xl shadow-sm">
            ✨
          </div>
          <div>
            <h2 className="text-lg font-bold text-gray-900">
              Your Personal Study Assistant
            </h2>
            <p className="text-sm text-gray-600">
              Answers are generated using your uploaded study materials.
            </p>
          </div>
        </div>
      </div>

      <form
        onSubmit={askQuestion}
        className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm"
      >
        <label className="mb-3 block font-semibold text-gray-800">
          Enter your question
        </label>

        <textarea
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Example: What is Machine Learning? Explain its types."
          rows={4}
          className="w-full rounded-xl border border-gray-200 p-4 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
        />

        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            disabled={loading || !question.trim()}
            className="rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? 'Generating Answer...' : '✨ Ask AI Tutor'}
          </button>
        </div>
      </form>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">
          {error}
        </div>
      )}

      {loading && (
        <div className="rounded-2xl bg-white p-8 text-center shadow-sm">
          <p className="font-medium text-indigo-600">
            Your AI Tutor is studying your materials...
          </p>
          <p className="mt-2 text-sm text-gray-500">
            Please wait while your answer is generated.
          </p>
        </div>
      )}

      {answer && (
        <div className="space-y-5 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold text-gray-900">
              AI Generated Answer
            </h2>
            <span className="rounded-full bg-green-100 px-3 py-1 text-sm font-medium text-green-700">
              ✓ Answer generated
            </span>
          </div>

          <div className="whitespace-pre-wrap leading-8 text-gray-700">
            {answer.answer || 'No answer was returned.'}
          </div>

          {citations.length > 0 && (
            <div className="border-t border-gray-100 pt-5">
              <h3 className="mb-3 font-bold text-gray-900">
                📚 Sources
              </h3>
              <div className="space-y-3">
                {citations.map((citation, index) => (
                  <div
                    key={index}
                    className="rounded-xl bg-gray-50 p-4 text-sm text-gray-700"
                  >
                    {typeof citation === 'string'
                      ? citation
                      : citation.text ||
                        citation.source ||
                        JSON.stringify(citation)}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default AITutor
