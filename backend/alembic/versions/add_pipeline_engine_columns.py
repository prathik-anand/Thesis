"""Add pipeline_engine and veto_reasons columns to analysis_sessions

Revision ID: add_pipeline_engine_cols
Revises: 168e71d0ba28
Create Date: 2026-04-05

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "add_pipeline_engine_cols"
down_revision: Union[str, None] = "168e71d0ba28"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "analysis_sessions",
        sa.Column("pipeline_engine", sa.String(), server_default="langgraph"),
    )
    op.add_column(
        "analysis_sessions",
        sa.Column("veto_reasons", sa.JSON(), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("analysis_sessions", "veto_reasons")
    op.drop_column("analysis_sessions", "pipeline_engine")
