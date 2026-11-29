
from sqlalchemy import (
    Column, Integer, String, Text,
    Float, ForeignKey, DateTime
)
from sqlalchemy.sql import func

from backend.database import Base


# 1. Student information
class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    email = Column(String(150), unique=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    created_at = Column(DateTime, server_default=func.now())


# 2. Uploaded study documents
class Document(Base):
    __tablename__ = "documents"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    filename = Column(String(255), nullable=False)
    doc_type = Column(String(50), nullable=False)
    created_at = Column(DateTime, server_default=func.now())


# 3. Syllabus topics
class Topic(Base):
    __tablename__ = "topics"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    name = Column(String(200), nullable=False)
    parent_topic_id = Column(Integer, ForeignKey("topics.id"), nullable=True)
    exam_frequency = Column(Integer, default=0)


# 4. Quiz attempts
class QuizAttempt(Base):
    __tablename__ = "quiz_attempts"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    topic_id = Column(Integer, ForeignKey("topics.id"))
    correct_answers = Column(Integer, default=0)
    total_questions = Column(Integer, default=0)
    accuracy = Column(Float, default=0.0)
    attempted_at = Column(DateTime, server_default=func.now())


# 5. Revision plans
class RevisionPlan(Base):
    __tablename__ = "revision_plans"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    topic_id = Column(Integer, ForeignKey("topics.id"))
    study_date = Column(String(30))
    allocated_hours = Column(Float, default=1.0)
    priority_score = Column(Float, default=0.0)
    status = Column(String(30), default="Pending")

# 6. Diagnostic quiz sessions
class QuizSession(Base):
    __tablename__ = "quiz_sessions"

    session_id = Column(String(36), primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    topic_id = Column(Integer, ForeignKey("topics.id"), nullable=False)
    questions_json = Column(Text, nullable=False)
    status = Column(String(20), default="Active")
    created_at = Column(DateTime, server_default=func.now())

