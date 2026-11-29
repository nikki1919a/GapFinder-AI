
import { useState } from 'react'

const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'

function Upload({ student }) {
  const [file, setFile] = useState(null)
  const [docType, setDocType] = useState('Study Material')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)

  const handleUpload = async (e) => {
    e.preventDefault()

    if (!file) {
      setError('Please select a PDF or TXT file.')
      return
    }

    setError('')
    setResult(null)
    setLoading(true)

    const formData = new FormData()
    formData.append('file', file)

    const params = new URLSearchParams({
      user_id: String(student.student_id),
      doc_type: docType,
    })

    try {
      const response = await fetch(
        `${API_URL}/upload-document?${params.toString()}`,
        {
          method: 'POST',
          body: formData,
        }
      )

      const data = await response.json()

      if (!response.ok) {
        const errorMessage = Array.isArray(data.detail)
          ? data.detail.map((item) => item.msg).join(', ')
          : data.detail || 'Upload failed'

        throw new Error(errorMessage)
      }

      setResult(data)
      setFile(null)
      e.target.reset()

    } catch (err) {
      setError(
        err.message === 'Failed to fetch'
          ? 'Cannot connect to FastAPI. Check your backend server.'
          : err.message
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white">
          Upload Study Materials
        </h1>

        <p className="text-slate-400 mt-2">
          Upload your syllabus, textbooks, notes and past exam papers.
        </p>
      </div>

      <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 md:p-8">
        <form onSubmit={handleUpload} className="space-y-6">

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">
              Document Category
            </label>

            <select
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg p-3 text-white outline-none focus:border-blue-500"
            >
              <option value="Syllabus">Syllabus</option>
              <option value="Study Material">Study Material</option>
              <option value="Past Papers">Past Papers</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">
              Select Document
            </label>

            <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-600 hover:border-blue-500 rounded-xl p-10 cursor-pointer transition">
              <span className="text-4xl mb-3">📄</span>

              <span className="text-white font-medium">
                Click to select a document
              </span>

              <span className="text-sm text-slate-400 mt-2">
                Supported formats: PDF and TXT
              </span>

              <input
                type="file"
                accept=".pdf,.txt"
                className="hidden"
                onChange={(e) => {
                  setFile(e.target.files[0] || null)
                  setError('')
                  setResult(null)
                }}
              />
            </label>

            {file && (
              <p className="text-sm text-blue-400 mt-3">
                Selected: {file.name}
              </p>
            )}
          </div>

          {error && (
            <div className="bg-red-950 border border-red-800 text-red-300 p-3 rounded-lg text-sm">
              {error}
            </div>
          )}

          {result && (
            <div className="bg-green-950 border border-green-800 text-green-300 p-5 rounded-lg">
              <h3 className="font-semibold mb-3">
                Document uploaded successfully!
              </h3>

              <p className="text-sm">
                Filename: {result.filename}
              </p>

              <p className="text-sm">
                Category: {result.document_type}
              </p>

              <p className="text-sm">
                Total pages: {result.total_pages}
              </p>

              <p className="text-sm">
                Total chunks: {result.total_chunks}
              </p>

              <p className="text-sm">
                Stored chunks: {result.stored_chunks}
              </p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !file}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-3 rounded-lg transition"
          >
            {loading ? 'Processing Document...' : 'Upload Document'}
          </button>

        </form>
      </div>
    </div>
  )
}

export default Upload
