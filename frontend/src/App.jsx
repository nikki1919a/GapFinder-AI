
import { useState } from 'react'

import Upload from './pages/Upload'
import Dashboard from './pages/Dashboard'
import DiagnosticQuiz from './pages/DiagnosticQuiz'
import GapReport from './pages/GapReport'
import RevisionPlan from './pages/RevisionPlan'
import Progress from './pages/Progress'
import AITutor from './pages/AITutor'

const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'

function App() {
  const [email, setEmail] = useState('student@demo.com')
  const [password, setPassword] = useState('demo123')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [page, setPage] = useState('Dashboard')

  const [student, setStudent] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('gapfinder_student')) || null
    } catch {
      return null
    }
  })

  // LOGIN
  const handleLogin = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const response = await fetch(`${API_URL}/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || 'Login failed')
      }

      localStorage.setItem(
        'gapfinder_student',
        JSON.stringify(data)
      )

      setStudent(data)
      setPage('Dashboard')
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

  // LOGOUT
  const handleLogout = () => {
    localStorage.removeItem('gapfinder_student')
    setStudent(null)
    setPassword('demo123')
    setPage('Dashboard')
    setError('')
  }

  // SIDEBAR MENU
  const menuItems = [
    { name: 'Dashboard', icon: '⌂' },
    { name: 'Upload Documents', icon: '↑' },
    { name: 'Diagnostic Quiz', icon: '✓' },
    { name: 'Gap Report', icon: '◉' },
    { name: 'Revision Plan', icon: '▦' },
    { name: 'Progress', icon: '↗' },
    { name: 'AI Tutor', icon: '✧' },
  ]

  // LOGIN SCREEN
  if (!student) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-5 text-white">
        <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl p-8 shadow-2xl">

          <div className="text-center mb-8">
            <div className="text-3xl font-bold text-blue-400 mb-2">
              GapFinder AI
            </div>

            <p className="text-slate-400">
              Your AI-powered diagnostic study assistant
            </p>
          </div>

          <h2 className="text-2xl font-semibold mb-2">
            Welcome Back
          </h2>

          <p className="text-slate-400 text-sm mb-6">
            Sign in to continue your learning journey.
          </p>

          <form onSubmit={handleLogin} className="space-y-5">

            <div>
              <label className="block text-sm mb-2 text-slate-300">
                Email Address
              </label>

              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-3 outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm mb-2 text-slate-300">
                Password
              </label>

              <div className="flex bg-slate-800 border border-slate-700 rounded-lg focus-within:border-blue-500">

                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full bg-transparent px-4 py-3 outline-none"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="px-4 text-sm text-blue-400"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>

              </div>
            </div>

            {error && (
              <div className="bg-red-950 border border-red-800 text-red-300 rounded-lg p-3 text-sm">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-lg py-3 font-semibold transition"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>

          </form>

          <div className="mt-6 bg-slate-800 rounded-lg p-4 text-sm text-slate-300">

            <p className="font-semibold text-blue-400 mb-2">
              Demo Credentials
            </p>

            <p>Email: student@demo.com</p>
            <p>Password: demo123</p>

          </div>

        </div>
      </div>
    )
  }

  // MAIN APPLICATION
  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col md:flex-row">

      {/* SIDEBAR */}
      <aside className="w-full md:w-64 shrink-0 bg-slate-900 border-b md:border-b-0 md:border-r border-slate-800 p-5">

        <h1 className="text-2xl font-bold text-blue-400 mb-2">
          GapFinder AI
        </h1>

        <p className="text-xs text-slate-500 mb-8">
          Intelligent Learning Diagnosis
        </p>

        <nav className="space-y-2">

          {menuItems.map((item) => (
            <button
              key={item.name}
              onClick={() => setPage(item.name)}
              className={`w-full flex items-center gap-3 text-left px-4 py-3 rounded-lg transition ${
                page === item.name
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <span>{item.icon}</span>
              {item.name}
            </button>
          ))}

        </nav>

        {/* STUDENT PROFILE */}
        <div className="mt-8 pt-5 border-t border-slate-800">

          <p className="text-sm font-semibold">
            {student.name}
          </p>

          <p className="text-xs text-slate-400 mt-1 break-all">
            {student.email}
          </p>

          <button
            onClick={handleLogout}
            className="w-full mt-5 bg-red-600 hover:bg-red-700 rounded-lg py-2 transition"
          >
            Logout
          </button>

        </div>

      </aside>

      {/* MAIN CONTENT */}
      <main className="flex-1 min-w-0 p-5 md:p-8 overflow-auto">

        {page === 'Dashboard' && (
          <Dashboard
            student={student}
            onNavigate={setPage}
          />
        )}

        {page === 'Upload Documents' && (
          <Upload student={student} />
        )}

        {page === 'Diagnostic Quiz' && (
          <DiagnosticQuiz student={student} />
        )}

        {page === 'Gap Report' && (
          <GapReport student={student} />
        )}

        {page === 'Revision Plan' && (
          <RevisionPlan student={student} />
        )}

        {page === 'Progress' && (
          <Progress student={student} />
        )}

        {page === 'AI Tutor' && (
          <AITutor student={student} />
        )}

        {/* OTHER MODULES - TEMPORARY PLACEHOLDERS */}
        {![
          'Dashboard',
          'Upload Documents',
          'Diagnostic Quiz',
          'Gap Report',
          'Revision Plan',
          'Progress',
          'AI Tutor',
        ].includes(page) && (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-8">

            <h2 className="text-2xl font-bold">
              {page}
            </h2>

            <p className="text-slate-400 mt-3">
              This module will be implemented in the upcoming steps.
            </p>

          </div>
        )}

      </main>

    </div>
  )
}

export default App
