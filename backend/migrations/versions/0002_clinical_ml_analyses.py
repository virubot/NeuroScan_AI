"""Add clinical_ml_analyses table

Revision ID: 0002_clinical_ml_analyses
Revises: 0001_initial_schema
Create Date: 2026-12-03 00:28:00
"""

from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "0002_clinical_ml_analyses"
down_revision: Union[str, None] = "0001_initial_schema"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "clinical_ml_analyses" in inspector.get_table_names():
        return

    op.create_table(
        "clinical_ml_analyses",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("user_id", sa.Uuid(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("scan_id", sa.Uuid(as_uuid=True), sa.ForeignKey("mri_scans.id", ondelete="SET NULL"), nullable=True),
        sa.Column("model_name", sa.String(length=64), nullable=False, server_default="untrained"),
        sa.Column("model_version", sa.String(length=64), nullable=False, server_default="untrained"),
        sa.Column("feature_mode", sa.String(length=32), nullable=False, server_default="clinical_volumetric"),
        sa.Column("dataset_source", sa.String(length=64), nullable=True),
        sa.Column("input_features", sa.JSON(), nullable=False),
        sa.Column("predicted_class", sa.String(length=64), nullable=True),
        sa.Column("confidence", sa.Float(), nullable=True),
        sa.Column("class_probabilities", sa.JSON(), nullable=True),
        sa.Column("all_model_predictions", sa.JSON(), nullable=True),
        sa.Column("inference_available", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("checkpoint_verified", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("status_note", sa.Text(), nullable=True),
        sa.Column("research_output", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("disclaimer_text", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("confidence IS NULL OR (confidence >= 0.0 AND confidence <= 1.0)", name="ck_ml_conf"),
    )
    op.create_index("ix_clinical_ml_analyses_user_id", "clinical_ml_analyses", ["user_id"])
    op.create_index("ix_clinical_ml_analyses_scan_id", "clinical_ml_analyses", ["scan_id"])
    op.create_index("ix_clinical_ml_analyses_created_at", "clinical_ml_analyses", ["created_at"])


def downgrade() -> None:
    op.drop_index("ix_clinical_ml_analyses_created_at", table_name="clinical_ml_analyses")
    op.drop_index("ix_clinical_ml_analyses_scan_id", table_name="clinical_ml_analyses")
    op.drop_index("ix_clinical_ml_analyses_user_id", table_name="clinical_ml_analyses")
    op.drop_table("clinical_ml_analyses")
