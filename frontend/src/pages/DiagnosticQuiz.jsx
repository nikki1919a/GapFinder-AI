
import { useEffect, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

export default function DiagnosticQuiz({ student }) {
  const userId = student?.student_id ?? student?.id;

  // Topics extracted from uploaded documents.
  const [topics, setTopics] = useState([]);
  const [selectedTopic, setSelectedTopic] = useState("");
  const [topicsLoading, setTopicsLoading] = useState(true);
  const [topicsError, setTopicsError] = useState("");

  const [examFrequency, setExamFrequency] = useState(1);
  const [questionCount, setQuestionCount] = useState(5);

  const [sessionId, setSessionId] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // =====================================================
  // READ API RESPONSE
  // =====================================================

  async function readResponse(response) {
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data.detail ||
        data.message ||
        `Request failed (${response.status})`
      );
    }

    return data;
  }

  // =====================================================
  // LOAD TOPICS FROM UPLOADED DOCUMENTS
  // =====================================================

  async function loadTopics() {
    if (!userId) {
      setTopicsError("Student ID is missing. Please log in again.");
      setTopicsLoading(false);
      return;
    }

    setTopicsLoading(true);
    setTopicsError("");

    try {
      const response = await fetch(
        `${API_URL}/suggest-topics?user_id=${userId}`
      );

      const data = await readResponse(response);

      if (!Array.isArray(data.topics)) {
        throw new Error("Invalid topics response from server.");
      }

      // The backend returns objects containing name, description,
      // and sources. Keep the full topic objects.
      const validTopics = data.topics.filter(
        (topic) =>
          topic &&
          typeof topic.name === "string" &&
          topic.name.trim()
      );

      setTopics(validTopics);

      setSelectedTopic((previous) => {
        const stillExists = validTopics.some(
          (topic) => topic.name === previous
        );

        return stillExists
          ? previous
          : validTopics[0]?.name ?? "";
      });

      if (validTopics.length === 0) {
        setTopicsError(
          "No topics were found in your uploaded documents."
        );
      }
    } catch (err) {
      setTopics([]);
      setSelectedTopic("");
      setTopicsError(
        err.message || "Unable to load topics from uploaded documents."
      );
    } finally {
      setTopicsLoading(false);
    }
  }

  useEffect(() => {
    loadTopics();
  }, [userId]);

  // =====================================================
  // GENERATE DIAGNOSTIC QUIZ
  // =====================================================

  async function startQuiz(event) {
    event.preventDefault();

    setError("");
    setResult(null);

    if (!userId) {
      setError("Student ID is missing. Please log in again.");
      return;
    }

    if (!selectedTopic) {
      setError("Please select a topic.");
      return;
    }

    setLoading(true);

    try {
      // Create or update selected topic.
      const topicResponse = await fetch(`${API_URL}/topics`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          user_id: userId,
          name: selectedTopic,
          exam_frequency: Number(examFrequency),
        }),
      });

      const topicData = await readResponse(topicResponse);

      const topicId =
        topicData.topic_id ??
        topicData.id ??
        topicData.topic?.id ??
        topicData.topic?.topic_id;

      if (!topicId) {
        throw new Error("The topic API did not return a topic ID.");
      }

      // Generate quiz from uploaded documents.
      const quizResponse = await fetch(
        `${API_URL}/generate-diagnostic-quiz`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            user_id: userId,
            topic_id: topicId,
            question_count: Number(questionCount),
          }),
        }
      );

      const quizData = await readResponse(quizResponse);

      if (
        !quizData.session_id ||
        !Array.isArray(quizData.questions)
      ) {
        throw new Error("The server returned an invalid quiz response.");
      }

      if (quizData.questions.length === 0) {
        throw new Error(
          "No questions could be generated from your uploaded material."
        );
      }

      setSessionId(quizData.session_id);
      setQuestions(quizData.questions);
      setAnswers({});
      setResult(null);
    } catch (err) {
      setError(
        err.message || "Unable to generate the diagnostic quiz."
      );
    } finally {
      setLoading(false);
    }
  }

  // =====================================================
  // SELECT ANSWER
  // =====================================================

  function selectAnswer(questionId, optionIndex) {
    setAnswers((previous) => ({
      ...previous,
      [questionId]: optionIndex,
    }));
  }

  // =====================================================
  // SUBMIT QUIZ
  // =====================================================

  async function submitQuiz() {
    setError("");

    if (!sessionId || !userId) {
      setError("Quiz session is missing. Please start a new quiz.");
      return;
    }

    if (Object.keys(answers).length !== questions.length) {
      setError("Please answer every question before submitting.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(
        `${API_URL}/submit-diagnostic-quiz`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            user_id: userId,
            session_id: sessionId,
            answers,
          }),
        }
      );

      const data = await readResponse(response);

      setResult(data);
    } catch (err) {
      setError(
        err.message || "Unable to submit your answers."
      );
    } finally {
      setLoading(false);
    }
  }

  // =====================================================
  // START ANOTHER QUIZ
  // =====================================================

  function startNewQuiz() {
    setSessionId(null);
    setQuestions([]);
    setAnswers({});
    setResult(null);
    setError("");
  }

  // =====================================================
  // HELPER FUNCTIONS
  // =====================================================

  function getQuestionId(question, index) {
    return String(question.question_id ?? question.id ?? index);
  }

  function getOptionLabel(option) {
    if (typeof option === "string") {
      return option;
    }

    return option?.label ?? option?.text ?? String(option ?? "");
  }

  function getCitationText(citation) {
    if (typeof citation === "string") {
      return citation;
    }

    const filename =
      citation?.filename ??
      citation?.source ??
      citation?.document ??
      "Uploaded document";

    const page = citation?.page;

    return page ? `${filename}, Page ${page}` : filename;
  }

  function getReviewForQuestion(question, index) {
    const review = result?.answer_review;

    if (!Array.isArray(review)) {
      return null;
    }

    const questionId = getQuestionId(question, index);

    return (
      review.find(
        (item) =>
          String(item.question_id ?? item.id ?? "") === questionId
      ) ?? review[index]
    );
  }

  function getCorrectAnswer(review) {
    if (!review) {
      return null;
    }

    const value =
      review.correct_option ??
      review.correct_answer_index;

    if (typeof value === "number") {
      return value;
    }

    if (typeof value === "string" && /^\d+$/.test(value)) {
      return Number(value);
    }

    return null;
  }

  // =====================================================
  // STYLES
  // =====================================================

  const pageStyle = {
    backgroundColor: "var(--quiz-page-bg, #f1f5f9)",
    color: "var(--quiz-text, #111827)",
    minHeight: "100%",
    colorScheme: "light",
  };

  const cardStyle = {
    backgroundColor: "#ffffff",
    color: "#111827",
    borderColor: "#d1d5db",
  };

  const questionStyle = {
    color: "#111827",
    fontWeight: 600,
  };

  const optionStyle = {
    color: "#1f2937",
    backgroundColor: "#ffffff",
    borderColor: "#d1d5db",
  };

  const inputStyle = {
    color: "#111827",
    backgroundColor: "#ffffff",
    borderColor: "#9ca3af",
  };

  const buttonTextStyle = {
    color: "#ffffff",
  };

  // =====================================================
  // RESULTS SCREEN
  // =====================================================

  if (result) {
    const accuracy = Number(result.accuracy ?? 0);

    return (
      <div className="max-w-4xl mx-auto p-6" style={pageStyle}>
        <div
          className="rounded-xl shadow-lg border p-6"
          style={cardStyle}
        >
          <h1
            className="text-2xl font-bold mb-2"
            style={questionStyle}
          >
            Diagnostic Results
          </h1>

          <p className="mb-6" style={{ color: "#4b5563" }}>
            Your answers have been evaluated using the backend.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
            <div className="rounded-lg p-4 bg-blue-50">
              <p className="text-sm text-gray-700">
                Correct answers
              </p>
              <p className="text-2xl font-bold text-blue-800">
                {result.correct_answers ?? 0}
              </p>
            </div>

            <div className="rounded-lg p-4 bg-purple-50">
              <p className="text-sm text-gray-700">
                Total questions
              </p>
              <p className="text-2xl font-bold text-purple-800">
                {result.total_questions ?? questions.length}
              </p>
            </div>

            <div className="rounded-lg p-4 bg-green-50">
              <p className="text-sm text-gray-700">
                Accuracy
              </p>
              <p className="text-2xl font-bold text-green-800">
                {accuracy.toFixed(1)}%
              </p>
            </div>
          </div>

          <h2
            className="text-xl font-semibold mb-4"
            style={questionStyle}
          >
            Answer Review
          </h2>

          <div className="space-y-5">
            {questions.map((question, index) => {
              const review = getReviewForQuestion(question, index);
              const correctAnswer = getCorrectAnswer(review);

              const selectedAnswer =
                review?.selected_option ??
                answers[getQuestionId(question, index)];

              const options = question.options ?? [];

              return (
                <div
                  key={getQuestionId(question, index)}
                  className="border rounded-lg p-4"
                  style={cardStyle}
                >
                  <h3
                    className="mb-3"
                    style={questionStyle}
                  >
                    {index + 1}. {question.question}
                  </h3>

                  <div className="space-y-2">
                    {options.map((option, optionIndex) => {
                      const isCorrect =
                        correctAnswer !== null &&
                        correctAnswer === optionIndex;

                      const isSelected =
                        Number(selectedAnswer) === optionIndex;

                      return (
                        <div
                          key={optionIndex}
                          className={`p-3 rounded border ${
                            isCorrect
                              ? "bg-green-50 border-green-400"
                              : isSelected
                              ? "bg-red-50 border-red-400"
                              : "bg-gray-50 border-gray-200"
                          }`}
                          style={{ color: "#1f2937" }}
                        >
                          {getOptionLabel(option)}

                          {isCorrect && (
                            <span className="ml-2 text-green-800 font-semibold">
                              Correct answer
                            </span>
                          )}

                          {isSelected && !isCorrect && (
                            <span className="ml-2 text-red-800 font-semibold">
                              Your answer
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {review?.explanation && (
                    <div className="mt-3 bg-blue-50 border border-blue-200 p-3 rounded">
                      <p className="font-semibold text-sm text-blue-900">
                        Explanation
                      </p>

                      <p className="text-sm mt-1 text-gray-800">
                        {review.explanation}
                      </p>
                    </div>
                  )}

                  {Array.isArray(review?.citations) &&
                    review.citations.length > 0 && (
                      <div className="mt-3 text-sm text-gray-700">
                        <p className="font-semibold">Source</p>

                        {review.citations.map(
                          (citation, citationIndex) => (
                            <p key={citationIndex}>
                              {getCitationText(citation)}
                            </p>
                          )
                        )}
                      </div>
                    )}
                </div>
              );
            })}
          </div>

          <button
            onClick={startNewQuiz}
            className="mt-8 bg-blue-600 hover:bg-blue-700 px-6 py-3 rounded-lg font-semibold"
            style={buttonTextStyle}
          >
            Start Another Diagnostic Quiz
          </button>
        </div>
      </div>
    );
  }

  // =====================================================
  // QUIZ CONFIGURATION AND QUESTIONS
  // =====================================================

  return (
    <div className="max-w-4xl mx-auto p-6" style={pageStyle}>
      <div
        className="rounded-xl shadow-lg border p-6"
        style={cardStyle}
      >
        <h1
          className="text-2xl font-bold mb-2"
          style={questionStyle}
        >
          Diagnostic Quiz
        </h1>

        <p className="mb-6" style={{ color: "#4b5563" }}>
          Generate randomized questions based on your uploaded study materials.
        </p>

        {error && (
          <div className="bg-red-50 border border-red-300 text-red-800 p-3 rounded-lg mb-5">
            {error}
          </div>
        )}

        {questions.length === 0 ? (
          <form onSubmit={startQuiz} className="space-y-5">

            {/* TOPIC DROPDOWN */}

            <div>
              <div className="flex items-center justify-between mb-2">
                <label
                  className="block font-semibold"
                  style={questionStyle}
                >
                  Select Topic
                </label>

                <button
                  type="button"
                  onClick={loadTopics}
                  disabled={topicsLoading || loading}
                  className="text-sm text-blue-700 hover:underline disabled:opacity-50"
                >
                  {topicsLoading ? "Loading..." : "Refresh topics"}
                </button>
              </div>

              <select
                value={selectedTopic}
                onChange={(event) =>
                  setSelectedTopic(event.target.value)
                }
                className="w-full border rounded-lg p-3"
                style={inputStyle}
                disabled={topicsLoading || topics.length === 0}
                required
              >
                <option value="">
                  {topicsLoading
                    ? "Extracting topics from documents..."
                    : topics.length === 0
                    ? "No topics available"
                    : "Select a topic"}
                </option>

                {topics.map((topic, index) => (
                  <option
                    key={`${topic.name}-${index}`}
                    value={topic.name}
                  >
                    {topic.name}
                  </option>
                ))}
              </select>

              {topicsError && (
                <p className="text-sm text-red-700 mt-2">
                  {topicsError}
                </p>
              )}

              {!topicsLoading && topics.length > 0 && (
                <p className="text-sm text-gray-600 mt-2">
                  {topics.length} topics extracted from your uploaded documents.
                </p>
              )}

              {selectedTopic && (
                <div className="mt-3 p-3 bg-blue-50 rounded-lg">
                  <p className="text-sm font-semibold text-blue-900">
                    Topic description
                  </p>

                  <p className="text-sm text-blue-800 mt-1">
                    {topics.find(
                      (topic) => topic.name === selectedTopic
                    )?.description || "No description available."}
                  </p>

                  {Array.isArray(
                    topics.find(
                      (topic) => topic.name === selectedTopic
                    )?.sources
                  ) && (
                    <div className="mt-2 text-xs text-blue-800">
                      {topics
                        .find(
                          (topic) => topic.name === selectedTopic
                        )
                        ?.sources.map((source, index) => (
                          <p key={index}>
                            Source: {source.filename}, Page {source.page}
                          </p>
                        ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* EXAM IMPORTANCE */}

            <div>
              <label
                className="block font-semibold mb-2"
                style={questionStyle}
              >
                Exam importance
              </label>

              <select
                value={examFrequency}
                onChange={(event) =>
                  setExamFrequency(event.target.value)
                }
                className="w-full border rounded-lg p-3"
                style={inputStyle}
              >
                <option value="1">Low</option>
                <option value="2">Medium</option>
                <option value="3">High</option>
                <option value="4">Very High</option>
                <option value="5">Critical</option>
              </select>
            </div>

            {/* QUESTION COUNT */}

            <div>
              <label
                className="block font-semibold mb-2"
                style={questionStyle}
              >
                Number of questions
              </label>

              <select
                value={questionCount}
                onChange={(event) =>
                  setQuestionCount(event.target.value)
                }
                className="w-full border rounded-lg p-3"
                style={inputStyle}
              >
                <option value="3">3 Questions</option>
                <option value="5">5 Questions</option>
                <option value="7">7 Questions</option>
                <option value="10">10 Questions</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={
                loading ||
                topicsLoading ||
                topics.length === 0 ||
                !selectedTopic
              }
              className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 px-6 py-3 rounded-lg font-semibold"
              style={buttonTextStyle}
            >
              {loading
                ? "Generating Questions..."
                : "Generate Diagnostic Quiz"}
            </button>
          </form>
        ) : (
          <div>
            <div className="flex justify-between items-center mb-5 gap-3">
              <h2
                className="text-xl font-semibold"
                style={questionStyle}
              >
                {selectedTopic}
              </h2>

              <span className="text-sm text-gray-700">
                {Object.keys(answers).length} / {questions.length} answered
              </span>
            </div>

            <div className="space-y-6">
              {questions.map((question, index) => {
                const questionId = getQuestionId(question, index);

                return (
                  <div
                    key={questionId}
                    className="border rounded-lg p-5"
                    style={cardStyle}
                  >
                    <div className="flex justify-between gap-3 mb-3">
                      <h3
                        className="font-semibold"
                        style={questionStyle}
                      >
                        {index + 1}. {question.question}
                      </h3>

                      {question.difficulty && (
                        <span className="text-xs bg-blue-100 text-blue-900 px-2 py-1 rounded h-fit whitespace-nowrap">
                          {question.difficulty}
                        </span>
                      )}
                    </div>

                    <div className="space-y-3">
                      {(question.options ?? []).map(
                        (option, optionIndex) => {
                          const selected =
                            answers[questionId] === optionIndex;

                          return (
                            <label
                              key={optionIndex}
                              className={`flex items-center gap-3 p-3 border rounded-lg cursor-pointer transition-colors ${
                                selected
                                  ? "border-blue-500 bg-blue-50"
                                  : "hover:bg-gray-50"
                              }`}
                              style={{
                                ...optionStyle,
                                borderColor: selected
                                  ? "#3b82f6"
                                  : "#d1d5db",
                                backgroundColor: selected
                                  ? "#eff6ff"
                                  : "#ffffff",
                              }}
                            >
                              <input
                                type="radio"
                                name={`question-${questionId}`}
                                checked={selected}
                                onChange={() =>
                                  selectAnswer(questionId, optionIndex)
                                }
                                className="accent-blue-600"
                              />

                              <span style={{ color: "#1f2937" }}>
                                {getOptionLabel(option)}
                              </span>
                            </label>
                          );
                        }
                      )}
                    </div>

                    {Array.isArray(question.citations) &&
                      question.citations.length > 0 && (
                        <div className="mt-3 text-sm text-gray-600">
                          <span className="font-semibold">
                            Reference:{" "}
                          </span>

                          {question.citations
                            .map(getCitationText)
                            .join("; ")}
                        </div>
                      )}
                  </div>
                );
              })}
            </div>

            <button
              onClick={submitQuiz}
              disabled={
                loading ||
                Object.keys(answers).length !== questions.length
              }
              className="mt-6 bg-green-600 hover:bg-green-700 disabled:opacity-50 px-6 py-3 rounded-lg font-semibold"
              style={buttonTextStyle}
            >
              {loading ? "Evaluating..." : "Submit Diagnostic Quiz"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
