"""ORM model for one symptom entry."""
from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, Index, Integer, SmallInteger, String, Text
from sqlalchemy.dialects import mysql
from sqlalchemy.orm import Mapped, mapped_column

from app.database.session import Base

# Microsecond precision on MySQL, so entries saved in the same second still get distinct timestamps.
TimestampType = DateTime().with_variant(mysql.DATETIME(fsp=6), "mysql")


class SymptomLog(Base):
    __tablename__ = "symptom_logs"
    __table_args__ = (
        CheckConstraint("severity BETWEEN 1 AND 10", name="ck_symptom_logs_severity_range"),
        # Serves "all entries of one patient, ordered by time". InnoDB appends the primary key
        # to secondary indexes, so the (timestamp, id) ordering is read straight from the index.
        Index("ix_symptom_logs_patient_id_timestamp", "patient_id", "timestamp"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    patient_id: Mapped[str] = mapped_column(String(50), nullable=False)
    symptom_description: Mapped[str] = mapped_column(Text, nullable=False)
    severity: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    # Stored as naive UTC. The server sets it; clients cannot send it.
    timestamp: Mapped[datetime] = mapped_column(TimestampType, nullable=False)

    def __repr__(self) -> str:
        return f"<SymptomLog id={self.id} patient={self.patient_id} severity={self.severity}>"
