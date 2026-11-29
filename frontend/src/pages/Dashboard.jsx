
function Dashboard({ student, onNavigate }) {
  const modules = [
    {
      title: 'Upload Documents',
      description: 'Upload your syllabus, textbooks, notes and past papers.',
      icon: '📚',
      color: 'blue',
    },
    {
      title: 'Diagnostic Quiz',
      description: 'Test your knowledge and identify learning gaps.',
      icon: '📝',
      color: 'purple',
    },
    {
      title: 'Gap Report',
      description: 'Understand your weak, medium and strong topics.',
      icon: '📊',
      color: 'orange',
    },
    {
      title: 'Revision Plan',
      description: 'Follow your personalized study schedule.',
      icon: '📅',
      color: 'green',
    },
    {
      title: 'Progress',
      description: 'Track your learning and improvement over time.',
      icon: '📈',
      color: 'cyan',
    },
    {
      title: 'AI Tutor',
      description: 'Ask questions and learn from your study materials.',
      icon: '🤖',
      color: 'pink',
    },
  ]

  const colorStyles = {
    blue: 'border-blue-500/30 hover:border-blue-400',
    purple: 'border-purple-500/30 hover:border-purple-400',
    orange: 'border-orange-500/30 hover:border-orange-400',
    green: 'border-green-500/30 hover:border-green-400',
    cyan: 'border-cyan-500/30 hover:border-cyan-400',
    pink: 'border-pink-500/30 hover:border-pink-400',
  }

  return (
    <div className="max-w-7xl mx-auto">
      <div className="mb-8">
        <p className="text-blue-400 font-medium mb-2">
          STUDENT WORKSPACE
        </p>

        <h2 className="text-3xl md:text-4xl font-bold">
          Welcome back, {student.name}!
        </h2>

        <p className="text-slate-400 mt-3">
          Your personalized AI-powered learning and diagnostic workspace.
        </p>
      </div>

      <div className="bg-gradient-to-r from-blue-900/60 to-indigo-900/40 border border-blue-800/50 rounded-2xl p-6 md:p-8 mb-8">
        <div className="max-w-2xl">
          <p className="text-blue-300 text-sm font-semibold mb-3">
            INTELLIGENT LEARNING DIAGNOSIS
          </p>

          <h3 className="text-2xl md:text-3xl font-bold">
            Study smarter. Identify gaps. Improve faster.
          </h3>

          <p className="text-slate-300 mt-3 mb-6">
            Upload your study materials, assess your understanding,
            discover knowledge gaps and receive a personalized revision plan.
          </p>

          <button
            onClick={() => onNavigate('Upload Documents')}
            className="bg-blue-600 hover:bg-blue-500 px-6 py-3 rounded-lg font-semibold transition"
          >
            Get Started →
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between mb-5">
        <div>
          <h3 className="text-xl font-bold">Learning Modules</h3>
          <p className="text-sm text-slate-400 mt-1">
            Choose a module to continue.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
        {modules.map((module) => (
          <button
            key={module.title}
            onClick={() => onNavigate(module.title)}
            className={`text-left bg-slate-900 border ${colorStyles[module.color]} rounded-xl p-6 hover:bg-slate-800/80 transition duration-200 hover:-translate-y-1`}
          >
            <div className="text-3xl mb-5">
              {module.icon}
            </div>

            <h4 className="text-lg font-semibold">
              {module.title}
            </h4>

            <p className="text-sm text-slate-400 mt-2 leading-6">
              {module.description}
            </p>

            <div className="text-blue-400 text-sm font-medium mt-5">
              Open module →
            </div>
          </button>
        ))}
      </div>

      <div className="mt-8 bg-slate-900 border border-slate-800 rounded-xl p-5">
        <h3 className="font-semibold">Your Account</h3>
        <p className="text-sm text-slate-400 mt-2">
          Logged in as {student.email}
        </p>
      </div>
    </div>
  )
}

export default Dashboard
