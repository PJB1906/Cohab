from datetime import datetime

from sqlalchemy import DateTime, String
from sqlalchemy.orm import Mapped, mapped_column

from cohab.models.base import Base


class RevokedSession(Base):
    """A session that was logged out before its token expired."""

    __tablename__ = "revoked_session"

    sid: Mapped[str] = mapped_column(String, primary_key=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
