
import json
import os
import random
import re
import shutil
import uuid

from pathlib import Path
from datetime import date, timedelta

from fastapi import (
    FastAPI,
    Depends,
    HTTPException,
    UploadFile,
    File
)
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from backend.database import Base, engine, get_db
from backend.models import (
    User,
    Document,
    Topic,
    QuizAttempt,
    RevisionPlan,
    QuizSession
)
from backend.security import verify_password
from backend.document_processor import extract_document
from backend.chunker import chunk_pages
from backend.vector_store import (
    store_chunks,
    search_chunks,
    get_user_document_chunks
)
from backend.gap_analyzer import analyze_topic
from backend.revision_planner import generate_revision_plan
from backend.rag_engine import prepare_rag_request
from backend.ai_generator import generate_answer


# =====================================================
# DATABASE INITIALIZATION
# =====================================================

Base.metadata.create_all(bind=engine)


# =====================================================
# FASTAPI APPLICATION
# =====================================================

app = FastAPI(
    title="GapFinder AI",
    description="AI-powered Student Knowledge Gap Detection System",
    version="2.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:5500",
        "http://127.0.0.1:5500",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        *[
            origin.strip()
            for origin in os.getenv("FRONTEND_URL", "").split(",")
            if origin.strip()
        ]
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# =====================================================
# CONFIGURATION
# =====================================================

UPLOAD_DIR = Path("storage/uploads")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

MAX_DISTANCE = 0.70


# =====================================================
# REQUEST MODELS
# =====================================================

class LoginRequest(BaseModel):
    email: str
    password: str


class TopicRequest(BaseModel):
    user_id: int
    name: str = Field(min_length=1, max_length=200)
    exam_frequency: int = Field(default=0, ge=0)


class QuizAttemptRequest(BaseModel):
    user_id: int
    topic_id: int
    correct_answers: int = Field(ge=0)
    total_questions: int = Field(gt=0)


class RevisionPlanRequest(BaseModel):
    user_id: int
    available_hours: float = Field(
        gt=0,
        le=24,
        description="Total study hours available"
    )
    plan_days: int = Field(
        default=7,
        ge=1,
        le=30,
        description="Number of days for the revision plan"
    )


class AskQuestionRequest(BaseModel):
    user_id: int
    question: str = Field(min_length=1)
    top_k: int = Field(default=5, ge=1, le=10)


class DiagnosticQuizRequest(BaseModel):
    user_id: int
    topic_id: int
    question_count: int = Field(default=5, ge=3, le=10)


class DiagnosticQuizSubmitRequest(BaseModel):
    user_id: int
    session_id: str
    answers: dict[str, int]


# =====================================================
# HELPER: VALIDATE STUDENT
# =====================================================

def get_student_or_404(user_id: int, db: Session):
    student = db.query(User).filter(
        User.id == user_id
    ).first()

    if not student:
        raise HTTPException(
            status_code=404,
            detail="Student not found"
        )

    return student


# =====================================================
# HELPER: EXTRACT JSON FROM AI RESPONSE
# =====================================================

def extract_json_from_ai_response(response: str):
    if not response:
        raise ValueError("AI returned an empty response.")

    cleaned = response.strip()

    cleaned = re.sub(
        r"^```(?:json)?\s*",
        "",
        cleaned,
        flags=re.IGNORECASE
    )

    cleaned = re.sub(
        r"\s*```$",
        "",
        cleaned
    )

    start = cleaned.find("{")
    end = cleaned.rfind("}")

    if start == -1 or end == -1 or end <= start:
        raise ValueError("AI did not return valid JSON.")

    json_text = cleaned[start:end + 1]

    try:
        return json.loads(json_text)
    except json.JSONDecodeError as error:
        raise ValueError(
            "AI returned malformed JSON."
        ) from error


# =====================================================
# HELPER: GENERATE DOCUMENT-BASED QUESTIONS
# =====================================================

def generate_questions_from_material(
    topic_name: str,
    retrieved_chunks: list,
    question_count: int
):
    citation_map = {}
    context_parts = []

    for chunk in retrieved_chunks:
        metadata = chunk.get("metadata", {})

        filename = metadata.get("filename", "Unknown file")
        page = metadata.get("page", "Unknown")

        citation_key = (filename, page)

        citation_map[citation_key] = {
            "filename": filename,
            "page": page
        }

        context_parts.append(
            f"""
SOURCE FILE: {filename}
PAGE: {page}

CONTENT:
{chunk.get("text", "")}
""".strip()
        )

    context = "\n\n".join(context_parts)

    prompt = f"""
You are GapFinder AI, an educational diagnostic assessment generator.

Generate up to {question_count} multiple-choice questions about:

{topic_name}

STRICT SOURCE RESTRICTIONS:

1. Use ONLY the uploaded study material below.
2. Every question must be directly answerable from the material.
3. Never introduce concepts that are not present in the material.
4. Do not use outside knowledge.
5. Do not ask whether something is mentioned or not mentioned.
6. Do not create questions about missing information.
7. Do not use "not covered in the notes" as an answer option.
8. Do not make unsupported claims about frequency or importance.
9. Do not invent examples, definitions, or facts.
10. Avoid duplicate questions.
11. Questions should test understanding of the actual content.
12. Use application questions only when the material supports them.

QUESTION QUALITY:

- Exactly four options per question.
- Only one correct option.
- All three distractors must be meaningful and plausible.
- Do not use duplicate options.
- Do not use vague options such as "All of the above".
- Provide an explanation supported by the supplied material.
- Every question must have a source citation.
- Use only filenames and page numbers supplied below.

QUESTION COUNT:

Try to generate {question_count} questions.
If the material does not support that many good questions,
return fewer questions instead of inventing content.
At least three valid questions are required.

OUTPUT:

Return only valid JSON:

{{
  "questions": [
    {{
      "question": "Question text",
      "options": [
        "Option A",
        "Option B",
        "Option C",
        "Option D"
      ],
      "correct_answer": 0,
      "explanation": "Explanation supported by the material.",
      "citations": [
        {{
          "filename": "uploaded_file.pdf",
          "page": 1
        }}
      ],
      "difficulty": "Easy"
    }}
  ]
}}

correct_answer must be an integer from 0 to 3.
difficulty must be Easy, Medium, or Hard.
Do not include Markdown fences.
Do not include text outside JSON.

UPLOADED STUDY MATERIAL:

{context}
"""

    ai_response = generate_answer(prompt)
    parsed = extract_json_from_ai_response(ai_response)

    questions = parsed.get("questions")

    if not isinstance(questions, list):
        raise ValueError(
            "AI response does not contain a questions list."
        )

    validated_questions = []

    for item in questions:
        if not isinstance(item, dict):
            continue

        question_text = item.get("question")
        options = item.get("options")
        correct_answer = item.get("correct_answer")
        explanation = item.get("explanation")
        difficulty = item.get("difficulty", "Medium")
        question_citations = item.get("citations", [])

        if not isinstance(question_text, str) or not question_text.strip():
            continue

        if not isinstance(options, list) or len(options) != 4:
            continue

        if not all(
            isinstance(option, str) and option.strip()
            for option in options
        ):
            continue

        if len(set(option.strip().casefold() for option in options)) != 4:
            continue

        if (
            not isinstance(correct_answer, int)
            or isinstance(correct_answer, bool)
            or correct_answer < 0
            or correct_answer > 3
        ):
            continue

        if not isinstance(explanation, str) or not explanation.strip():
            continue

        verified_citations = []

        if isinstance(question_citations, list):
            for citation in question_citations:
                if not isinstance(citation, dict):
                    continue

                filename = citation.get("filename")
                page = citation.get("page")

                if (filename, page) in citation_map:
                    verified_citations.append(
                        citation_map[(filename, page)]
                    )

        if not verified_citations:
            continue

        option_pairs = list(enumerate(options))
        random.shuffle(option_pairs)

        shuffled_options = [
            option for original_index, option in option_pairs
        ]

        shuffled_correct_answer = next(
            new_index
            for new_index, (original_index, option)
            in enumerate(option_pairs)
            if original_index == correct_answer
        )

        validated_questions.append({
            "question_id": str(uuid.uuid4()),
            "question": question_text.strip(),
            "options": shuffled_options,
            "correct_answer": shuffled_correct_answer,
            "explanation": explanation.strip(),
            "citations": verified_citations,
            "difficulty": (
                difficulty
                if difficulty in ["Easy", "Medium", "Hard"]
                else "Medium"
            )
        })

    if len(validated_questions) < 3:
        raise ValueError(
            "The AI could not generate at least 3 valid questions "
            "grounded in your uploaded material. Upload more relevant "
            "study material or select another topic."
        )

    random.shuffle(validated_questions)

    return validated_questions[:question_count]


# =====================================================
# HOME AND HEALTH APIs
# =====================================================

@app.get("/")
def home():
    return {
        "message": "Welcome to GapFinder AI",
        "status": "Running"
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "application": "GapFinder AI"
    }


# =====================================================
# LOGIN API
# =====================================================

@app.post("/login")
def login(
    request: LoginRequest,
    db: Session = Depends(get_db)
):
    student = db.query(User).filter(
        User.email == request.email
    ).first()

    if not student:
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )

    if not verify_password(
        request.password,
        student.password_hash
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )

    return {
        "message": "Login successful",
        "student_id": student.id,
        "name": student.name,
        "email": student.email
    }


# =====================================================
# DOCUMENT UPLOAD API
# =====================================================

@app.post("/upload-document")
def upload_document(
    user_id: int,
    doc_type: str,
    file: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    get_student_or_404(user_id, db)

    if not file.filename:
        raise HTTPException(
            status_code=400,
            detail="Filename is required"
        )

    allowed_extensions = [".pdf", ".txt"]
    extension = Path(file.filename).suffix.lower()

    if extension not in allowed_extensions:
        raise HTTPException(
            status_code=400,
            detail="Only PDF and TXT files are allowed"
        )

    if doc_type not in [
        "Syllabus",
        "Study Material",
        "Past Papers"
    ]:
        raise HTTPException(
            status_code=400,
            detail="Invalid document category."
        )

    safe_filename = f"{uuid.uuid4().hex}{extension}"
    file_path = UPLOAD_DIR / safe_filename

    try:
        with file_path.open("wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        pages = extract_document(str(file_path))

        if not pages:
            raise HTTPException(
                status_code=400,
                detail="No readable text found in this document"
            )

        chunks = chunk_pages(
            pages,
            chunk_size=500,
            overlap=100
        )

        if not chunks:
            raise HTTPException(
                status_code=400,
                detail="No text chunks could be generated"
            )

        document_record = Document(
            user_id=user_id,
            filename=file.filename,
            doc_type=doc_type
        )

        db.add(document_record)
        db.commit()
        db.refresh(document_record)

        stored_count = store_chunks(
            user_id=user_id,
            document_id=document_record.id,
            filename=file.filename,
            chunks=chunks,
            doc_type=doc_type
        )

        return {
            "message": "Document uploaded successfully",
            "document_id": document_record.id,
            "filename": file.filename,
            "document_type": doc_type,
            "total_pages": len(pages),
            "total_chunks": len(chunks),
            "stored_chunks": stored_count,
            "extracted_text_preview": pages[0]["text"][:500]
        }

    except HTTPException:
        db.rollback()

        if file_path.exists():
            file_path.unlink()

        raise

    except Exception as error:
        db.rollback()

        if file_path.exists():
            file_path.unlink()

        raise HTTPException(
            status_code=500,
            detail=f"Document processing failed: {str(error)}"
        )

    finally:
        file.file.close()


# =====================================================
# DOCUMENT SEMANTIC SEARCH API
# =====================================================

@app.get("/search-documents")
def search_documents(
    user_id: int,
    query: str,
    db: Session = Depends(get_db)
):
    get_student_or_404(user_id, db)

    results = search_chunks(
        user_id=user_id,
        query=query,
        n_results=5
    )

    return {
        "query": query,
        "total_results": len(results),
        "results": results
    }


# =====================================================
# EXTRACT TOPICS FROM UPLOADED DOCUMENTS
# =====================================================

@app.get("/suggest-topics")
def suggest_topics(
    user_id: int,
    db: Session = Depends(get_db)
):
    get_student_or_404(user_id, db)

    chunks = get_user_document_chunks(user_id)

    if not chunks:
        raise HTTPException(
            status_code=404,
            detail="No uploaded documents found. Upload a PDF or TXT file first."
        )

    relevant_chunks = [
        chunk for chunk in chunks
        if chunk["metadata"].get("doc_type") in [
            "Syllabus",
            "Study Material"
        ]
    ]

    if not relevant_chunks:
        raise HTTPException(
            status_code=400,
            detail="Upload a Syllabus or Study Material document to extract topics."
        )

    # Limit context size for the AI request.
    relevant_chunks = relevant_chunks[:60]

    context_parts = []
    valid_sources = set()

    for chunk in relevant_chunks:
        metadata = chunk["metadata"]

        filename = metadata.get("filename", "Unknown document")
        page = metadata.get("page", 0)
        doc_type = metadata.get("doc_type", "")

        valid_sources.add((filename, page))

        context_parts.append(
            f"""
DOCUMENT: {filename}
DOCUMENT TYPE: {doc_type}
PAGE: {page}

CONTENT:
{chunk["text"][:1500]}
"""
        )

    context = "\n\n".join(context_parts)

    prompt = f"""
You are an academic syllabus analyzer.

Identify actual topics and subtopics present in the uploaded
documents.

STRICT RULES:

1. Extract only topics supported by the supplied document text.
2. Do not invent chapters, topics, or subtopics.
3. Prefer chapter headings, section headings, and named concepts.
4. Include meaningful subtopics when present.
5. Avoid duplicates.
6. Avoid generic headings unless they are meaningful topics.
7. Every topic must have at least one source citation.
8. Use exact source filenames and page numbers.
9. Topic names must be suitable for diagnostic quiz selection.
10. Return valid JSON only.

Return this structure:

{{
  "topics": [
    {{
      "name": "Topic name",
      "description": "Short description based on the document",
      "sources": [
        {{
          "filename": "document.pdf",
          "page": 1
        }}
      ]
    }}
  ]
}}

UPLOADED DOCUMENT CONTENT:

{context}
"""

    try:
        ai_response = generate_answer(prompt)
        parsed = extract_json_from_ai_response(ai_response)

        extracted_topics = parsed.get("topics", [])

        if not isinstance(extracted_topics, list):
            raise ValueError(
                "AI response does not contain a topics list."
            )

        final_topics = []
        seen_names = set()

        for item in extracted_topics:
            if not isinstance(item, dict):
                continue

            name = item.get("name")
            description = item.get("description", "")
            sources = item.get("sources", [])

            if not isinstance(name, str) or not name.strip():
                continue

            clean_name = name.strip()
            normalized_name = clean_name.casefold()

            if normalized_name in seen_names:
                continue

            verified_sources = []

            if isinstance(sources, list):
                for source in sources:
                    if not isinstance(source, dict):
                        continue

                    filename = source.get("filename")
                    page = source.get("page")

                    if (
                        isinstance(filename, str)
                        and isinstance(page, int)
                        and not isinstance(page, bool)
                        and (filename, page) in valid_sources
                    ):
                        verified_sources.append({
                            "filename": filename,
                            "page": page
                        })

            if not verified_sources:
                continue

            seen_names.add(normalized_name)

            final_topics.append({
                "name": clean_name,
                "description": (
                    description.strip()
                    if isinstance(description, str)
                    else ""
                ),
                "sources": verified_sources
            })

        if not final_topics:
            raise HTTPException(
                status_code=422,
                detail=(
                    "No verifiable topics could be extracted. "
                    "Try uploading a clearer syllabus or study material PDF."
                )
            )

        return {
            "user_id": user_id,
            "total_topics": len(final_topics),
            "topics": final_topics
        }

    except HTTPException:
        raise

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Topic extraction failed: {str(error)}"
        )


# =====================================================
# CREATE OR UPDATE SYLLABUS TOPIC API
# =====================================================

@app.post("/topics")
def create_topic(
    request: TopicRequest,
    db: Session = Depends(get_db)
):
    get_student_or_404(request.user_id, db)

    existing_topic = db.query(Topic).filter(
        Topic.user_id == request.user_id,
        Topic.name == request.name.strip()
    ).first()

    if existing_topic:
        existing_topic.exam_frequency = request.exam_frequency

        db.commit()
        db.refresh(existing_topic)

        return {
            "message": "Topic updated successfully",
            "topic_id": existing_topic.id,
            "topic": existing_topic.name
        }

    topic = Topic(
        user_id=request.user_id,
        name=request.name.strip(),
        exam_frequency=request.exam_frequency
    )

    db.add(topic)
    db.commit()
    db.refresh(topic)

    return {
        "message": "Topic created successfully",
        "topic_id": topic.id,
        "topic": topic.name
    }


# =====================================================
# GENERATE DOCUMENT-BASED DIAGNOSTIC QUIZ
# =====================================================

@app.post("/generate-diagnostic-quiz")
def generate_diagnostic_quiz(
    request: DiagnosticQuizRequest,
    db: Session = Depends(get_db)
):
    get_student_or_404(request.user_id, db)

    topic = db.query(Topic).filter(
        Topic.id == request.topic_id,
        Topic.user_id == request.user_id
    ).first()

    if not topic:
        raise HTTPException(
            status_code=404,
            detail="Topic not found for this student"
        )

    try:
        retrieved_chunks = search_chunks(
            user_id=request.user_id,
            query=topic.name,
            n_results=10,
            doc_type="Study Material"
        )

        retrieved_chunks = [
            chunk for chunk in retrieved_chunks
            if chunk.get("distance") is not None
            and chunk["distance"] <= MAX_DISTANCE
        ]

        if not retrieved_chunks:
            raise HTTPException(
                status_code=404,
                detail=(
                    "No relevant Study Material was found for this topic. "
                    "Upload the relevant PDF or TXT under the "
                    "'Study Material' category and try again."
                )
            )

        questions = generate_questions_from_material(
            topic_name=topic.name,
            retrieved_chunks=retrieved_chunks,
            question_count=request.question_count
        )

        session_id = str(uuid.uuid4())

        session = QuizSession(
            session_id=session_id,
            user_id=request.user_id,
            topic_id=topic.id,
            questions_json=json.dumps(questions),
            status="Active"
        )

        db.add(session)
        db.commit()

        public_questions = []

        for question in questions:
            public_questions.append({
                "question_id": question["question_id"],
                "question": question["question"],
                "options": question["options"],
                "difficulty": question["difficulty"],
                "citations": question["citations"]
            })

        return {
            "success": True,
            "message": "Diagnostic quiz generated successfully",
            "session_id": session_id,
            "topic_id": topic.id,
            "topic": topic.name,
            "total_questions": len(public_questions),
            "questions": public_questions
        }

    except HTTPException:
        raise

    except ValueError as error:
        db.rollback()
        raise HTTPException(
            status_code=422,
            detail=str(error)
        )

    except RuntimeError:
        db.rollback()
        raise HTTPException(
            status_code=502,
            detail="AI service failed while generating the quiz. Try again."
        )

    except Exception as error:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Could not generate diagnostic quiz: {str(error)}"
        )


# =====================================================
# SUBMIT AND EVALUATE DIAGNOSTIC QUIZ
# =====================================================

@app.post("/submit-diagnostic-quiz")
def submit_diagnostic_quiz(
    request: DiagnosticQuizSubmitRequest,
    db: Session = Depends(get_db)
):
    session = db.query(QuizSession).filter(
        QuizSession.session_id == request.session_id,
        QuizSession.user_id == request.user_id
    ).first()

    if not session:
        raise HTTPException(
            status_code=404,
            detail="Quiz session not found"
        )

    if session.status != "Active":
        raise HTTPException(
            status_code=400,
            detail="This quiz session has already been submitted."
        )

    questions = json.loads(session.questions_json)

    question_map = {
        question["question_id"]: question
        for question in questions
    }

    if len(request.answers) != len(questions):
        raise HTTPException(
            status_code=400,
            detail="Please answer every question before submitting."
        )

    correct_answers = 0
    answer_review = []

    for question_id, selected_option in request.answers.items():

        question = question_map.get(question_id)

        if not question:
            raise HTTPException(
                status_code=400,
                detail="Invalid question ID in submitted answers."
            )

        if (
            not isinstance(selected_option, int)
            or isinstance(selected_option, bool)
            or selected_option < 0
            or selected_option >= len(question["options"])
        ):
            raise HTTPException(
                status_code=400,
                detail="Invalid answer option."
            )

        correct_option = question["correct_answer"]
        is_correct = selected_option == correct_option

        if is_correct:
            correct_answers += 1

        answer_review.append({
            "question_id": question_id,
            "question": question["question"],
            "options": question["options"],
            "selected_option": selected_option,
            "selected_answer": question["options"][selected_option],
            "correct_option": correct_option,
            "correct_answer": question["options"][correct_option],
            "is_correct": is_correct,
            "explanation": question["explanation"],
            "difficulty": question["difficulty"],
            "citations": question["citations"]
        })

    total_questions = len(questions)

    accuracy = (
        correct_answers / total_questions
    ) * 100

    topic = db.query(Topic).filter(
        Topic.id == session.topic_id,
        Topic.user_id == request.user_id
    ).first()

    if not topic:
        raise HTTPException(
            status_code=404,
            detail="Associated topic not found."
        )

    try:
        attempt = QuizAttempt(
            user_id=request.user_id,
            topic_id=session.topic_id,
            correct_answers=correct_answers,
            total_questions=total_questions,
            accuracy=accuracy
        )

        db.add(attempt)

        session.status = "Completed"

        db.commit()
        db.refresh(attempt)

        return {
            "success": True,
            "message": "Diagnostic quiz submitted successfully",
            "session_id": session.session_id,
            "attempt_id": attempt.id,
            "topic": topic.name,
            "correct_answers": correct_answers,
            "total_questions": total_questions,
            "incorrect_answers": total_questions - correct_answers,
            "accuracy": round(accuracy, 2),
            "answer_review": answer_review
        }

    except Exception as error:
        db.rollback()

        raise HTTPException(
            status_code=500,
            detail=f"Could not save quiz result: {str(error)}"
        )


# =====================================================
# LEGACY QUIZ ATTEMPT API
# =====================================================

@app.post("/quiz-attempts")
def save_quiz_attempt(
    request: QuizAttemptRequest,
    db: Session = Depends(get_db)
):
    topic = db.query(Topic).filter(
        Topic.id == request.topic_id,
        Topic.user_id == request.user_id
    ).first()

    if not topic:
        raise HTTPException(
            status_code=404,
            detail="Topic not found for this student"
        )

    if request.correct_answers > request.total_questions:
        raise HTTPException(
            status_code=400,
            detail="Correct answers cannot exceed total questions"
        )

    accuracy = (
        request.correct_answers / request.total_questions
    ) * 100

    attempt = QuizAttempt(
        user_id=request.user_id,
        topic_id=request.topic_id,
        correct_answers=request.correct_answers,
        total_questions=request.total_questions,
        accuracy=accuracy
    )

    db.add(attempt)
    db.commit()
    db.refresh(attempt)

    return {
        "message": "Quiz attempt saved successfully",
        "attempt_id": attempt.id,
        "topic": topic.name,
        "accuracy": round(accuracy, 2)
    }


# =====================================================
# KNOWLEDGE GAP REPORT API
# =====================================================

@app.get("/gap-report")
def get_gap_report(
    user_id: int,
    db: Session = Depends(get_db)
):
    get_student_or_404(user_id, db)

    topics = db.query(Topic).filter(
        Topic.user_id == user_id
    ).all()

    if not topics:
        return {
            "user_id": user_id,
            "topics_analyzed": 0,
            "gap_report": []
        }

    report = []

    for topic in topics:

        attempts = db.query(QuizAttempt).filter(
            QuizAttempt.user_id == user_id,
            QuizAttempt.topic_id == topic.id
        ).all()

        total_questions = sum(
            attempt.total_questions for attempt in attempts
        )

        correct_answers = sum(
            attempt.correct_answers for attempt in attempts
        )

        accuracy = (
            (correct_answers / total_questions) * 100
            if total_questions > 0 else 0
        )

        result = analyze_topic(
            topic=topic.name,
            accuracy=accuracy,
            exam_frequency=topic.exam_frequency
        )

        result["topic_id"] = topic.id
        result["total_attempts"] = len(attempts)
        result["total_questions"] = total_questions
        result["correct_answers"] = correct_answers
        result["incorrect_answers"] = (
            total_questions - correct_answers
        )

        if not attempts:
            result["message"] = "No quiz attempts yet"

        report.append(result)

    report.sort(
        key=lambda item: item["priority_score"],
        reverse=True
    )

    return {
        "user_id": user_id,
        "topics_analyzed": len(report),
        "gap_report": report
    }


# =====================================================
# GENERATE PERSONALIZED REVISION PLAN API
# =====================================================

@app.post("/generate-revision-plan")
def create_revision_plan(
    request: RevisionPlanRequest,
    db: Session = Depends(get_db)
):
    get_student_or_404(request.user_id, db)

    topics = db.query(Topic).filter(
        Topic.user_id == request.user_id
    ).all()

    if not topics:
        raise HTTPException(
            status_code=400,
            detail="Create topics before generating a revision plan."
        )

    topic_data = []

    for topic in topics:

        attempts = db.query(QuizAttempt).filter(
            QuizAttempt.user_id == request.user_id,
            QuizAttempt.topic_id == topic.id
        ).all()

        total_questions = sum(
            attempt.total_questions for attempt in attempts
        )

        correct_answers = sum(
            attempt.correct_answers for attempt in attempts
        )

        accuracy = (
            (correct_answers / total_questions) * 100
            if total_questions > 0 else 0
        )

        result = analyze_topic(
            topic.name,
            accuracy,
            topic.exam_frequency
        )

        topic_data.append({
            "topic": topic.name,
            "accuracy": accuracy,
            "exam_frequency": topic.exam_frequency,
            "priority_score": result["priority_score"]
        })

    generated_plan = generate_revision_plan(
        topic_data,
        request.available_hours,
        request.plan_days
    )

    today = date.today()
    saved_plan = []

    try:
        db.query(RevisionPlan).filter(
            RevisionPlan.user_id == request.user_id
        ).delete(synchronize_session=False)

        topic_ids = {
            topic.name: topic.id
            for topic in topics
        }

        for item in generated_plan:

            study_date = today + timedelta(
                days=item["day"] - 1
            )

            record = RevisionPlan(
                user_id=request.user_id,
                topic_id=topic_ids[item["topic"]],
                study_date=study_date.isoformat(),
                allocated_hours=item["allocated_hours"],
                priority_score=item["priority_score"],
                status="Pending"
            )

            db.add(record)

            saved_plan.append({
                "topic": item["topic"],
                "day": item["day"],
                "study_date": study_date.isoformat(),
                "allocated_hours": item["allocated_hours"],
                "accuracy": round(item["accuracy"], 2),
                "priority_score": item["priority_score"],
                "status": "Pending"
            })

        db.commit()

    except Exception as error:
        db.rollback()

        raise HTTPException(
            status_code=500,
            detail=f"Could not save revision plan: {str(error)}"
        )

    return {
        "message": "Revision plan generated successfully",
        "user_id": request.user_id,
        "total_topics": len(topics),
        "available_hours": request.available_hours,
        "plan_days": request.plan_days,
        "revision_plan": saved_plan
    }


# =====================================================
# STUDENT PROGRESS DASHBOARD API
# =====================================================

@app.get("/progress")
def get_student_progress(
    user_id: int,
    db: Session = Depends(get_db)
):
    # Validate student
    get_student_or_404(user_id, db)

    # Fetch student topics
    topics = db.query(Topic).filter(
        Topic.user_id == user_id
    ).order_by(Topic.name.asc()).all()

    # Fetch quiz attempts in chronological order
    attempts = db.query(QuizAttempt).filter(
        QuizAttempt.user_id == user_id
    ).order_by(
        QuizAttempt.attempted_at.asc(),
        QuizAttempt.id.asc()
    ).all()

    # Fetch revision tasks
    revision_tasks = db.query(RevisionPlan).filter(
        RevisionPlan.user_id == user_id
    ).order_by(
        RevisionPlan.study_date.asc()
    ).all()

    topic_map = {
        topic.id: topic.name
        for topic in topics
    }

    # -------------------------------------------------
    # OVERALL QUIZ STATISTICS
    # -------------------------------------------------

    total_quizzes = len(attempts)

    total_questions = sum(
        attempt.total_questions or 0
        for attempt in attempts
    )

    correct_answers = sum(
        attempt.correct_answers or 0
        for attempt in attempts
    )

    incorrect_answers = total_questions - correct_answers

    overall_accuracy = (
        round(
            (correct_answers / total_questions) * 100,
            2
        )
        if total_questions > 0 else 0
    )

    # -------------------------------------------------
    # TOPIC-WISE PERFORMANCE
    # -------------------------------------------------

    topic_progress = []

    for topic in topics:

        topic_attempts = [
            attempt
            for attempt in attempts
            if attempt.topic_id == topic.id
        ]

        topic_total = sum(
            attempt.total_questions or 0
            for attempt in topic_attempts
        )

        topic_correct = sum(
            attempt.correct_answers or 0
            for attempt in topic_attempts
        )

        topic_incorrect = topic_total - topic_correct

        accuracy = (
            round(
                (topic_correct / topic_total) * 100,
                2
            )
            if topic_total > 0 else 0
        )

        if not topic_attempts:
            status = "Not Attempted"
        elif accuracy >= 80:
            status = "Strong"
        elif accuracy >= 50:
            status = "Medium"
        else:
            status = "Weak"

        topic_progress.append({
            "topic_id": topic.id,
            "topic": topic.name,
            "total_attempts": len(topic_attempts),
            "total_questions": topic_total,
            "correct_answers": topic_correct,
            "incorrect_answers": topic_incorrect,
            "accuracy": accuracy,
            "status": status
        })

    # -------------------------------------------------
    # QUIZ HISTORY
    # -------------------------------------------------

    quiz_history = []

    for attempt in reversed(attempts[-20:]):

        quiz_history.append({
            "attempt_id": attempt.id,
            "topic": topic_map.get(
                attempt.topic_id,
                "Unknown Topic"
            ),
            "correct_answers": attempt.correct_answers or 0,
            "total_questions": attempt.total_questions or 0,
            "accuracy": round(
                attempt.accuracy or 0,
                2
            ),
            "attempted_at": (
                attempt.attempted_at.isoformat()
                if attempt.attempted_at
                else None
            )
        })

    # -------------------------------------------------
    # PERFORMANCE TREND
    # -------------------------------------------------

    performance_trend = []

    for attempt in attempts[-30:]:

        performance_trend.append({
            "attempt_id": attempt.id,
            "topic": topic_map.get(
                attempt.topic_id,
                "Unknown Topic"
            ),
            "accuracy": round(
                attempt.accuracy or 0,
                2
            ),
            "attempted_at": (
                attempt.attempted_at.isoformat()
                if attempt.attempted_at
                else None
            )
        })

    # -------------------------------------------------
    # REVISION PLAN STATISTICS
    # -------------------------------------------------

    total_revision_tasks = len(revision_tasks)

    completed_tasks = sum(
        1
        for task in revision_tasks
        if (task.status or "").strip().lower() == "completed"
    )

    pending_tasks = sum(
        1
        for task in revision_tasks
        if (task.status or "").strip().lower() == "pending"
    )

    other_tasks = (
        total_revision_tasks
        - completed_tasks
        - pending_tasks
    )

    revision_completion = (
        round(
            (completed_tasks / total_revision_tasks) * 100,
            2
        )
        if total_revision_tasks > 0 else 0
    )

    revision_history = []

    for task in revision_tasks:

        revision_history.append({
            "topic": topic_map.get(
                task.topic_id,
                "Unknown Topic"
            ),
            "study_date": task.study_date,
            "allocated_hours": task.allocated_hours or 0,
            "priority_score": task.priority_score or 0,
            "status": task.status or "Pending"
        })

    # -------------------------------------------------
    # FINAL RESPONSE
    # -------------------------------------------------

    return {
        "user_id": user_id,

        "overview": {
            "total_topics": len(topics),
            "total_quizzes": total_quizzes,
            "total_questions": total_questions,
            "correct_answers": correct_answers,
            "incorrect_answers": incorrect_answers,
            "overall_accuracy": overall_accuracy,

            "weak_topics": sum(
                1
                for topic in topic_progress
                if topic["status"] == "Weak"
            ),

            "medium_topics": sum(
                1
                for topic in topic_progress
                if topic["status"] == "Medium"
            ),

            "strong_topics": sum(
                1
                for topic in topic_progress
                if topic["status"] == "Strong"
            ),

            "not_attempted_topics": sum(
                1
                for topic in topic_progress
                if topic["status"] == "Not Attempted"
            )
        },

        "topic_progress": topic_progress,

        "quiz_history": quiz_history,

        "performance_trend": performance_trend,

        "revision_progress": {
            "total_tasks": total_revision_tasks,
            "completed_tasks": completed_tasks,
            "pending_tasks": pending_tasks,
            "other_tasks": other_tasks,
            "completion_percentage": revision_completion,
            "tasks": revision_history
        }
    }

# =====================================================
# AI TUTOR / RAG QUESTION API
# =====================================================

@app.post("/ask-question")
def ask_question(
    request: AskQuestionRequest,
    db: Session = Depends(get_db)
):
    get_student_or_404(request.user_id, db)

    try:
        result = prepare_rag_request(
            user_id=request.user_id,
            question=request.question,
            top_k=request.top_k
        )

        return result

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except RuntimeError:
        raise HTTPException(
            status_code=502,
            detail="AI service failed. Please try again."
        )
