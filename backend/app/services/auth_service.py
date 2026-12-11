from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.errors import AuthenticationError, ConflictError
from app.core.security import create_access_token, hash_password, verify_password
from app.models.user import User


class AuthService:
    def __init__(self, db: Session, settings: Settings):
        self.db, self.settings = db, settings

    def register(self, name: str, email: str, password: str) -> User:
        email = email.lower()
        role = "admin" if email in self.settings.admin_email_set else "user"
        user = User(name=name.strip(), email=email, password_hash=hash_password(password), role=role)
        self.db.add(user)
        try:
            self.db.commit()
        except IntegrityError:
            self.db.rollback()
            raise ConflictError("An account with this email already exists")
        return user

    def login(self, email: str, password: str) -> tuple[str, User]:
        user = self.db.scalar(select(User).where(User.email == email.lower()))
        if user is None or not verify_password(password, user.password_hash):
            raise AuthenticationError("Invalid email or password")
        token = create_access_token(user.id, user.role, self.settings.jwt_secret, self.settings.jwt_expire_minutes)
        return token, user
