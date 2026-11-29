
from backend.database import Base, engine, SessionLocal
from backend.models import User
from backend.security import hash_password

# Create all database tables
Base.metadata.create_all(bind=engine)

db = SessionLocal()

try:
    demo_email = "student@demo.com"

    existing_user = db.query(User).filter(
        User.email == demo_email
    ).first()

    if not existing_user:
        student = User(
            name="Demo Student",
            email=demo_email,
            password_hash=hash_password("demo123")
        )

        db.add(student)
        db.commit()

        print("Demo student created successfully!")

    else:
        print("Demo student already exists!")

finally:
    db.close()
