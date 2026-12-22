"""community disease early warning: reports and incidents

Revision ID: 0002_community
Revises: 0001_broadcast
Create Date: 2026-12-21 23:30:00
"""
from alembic import op
import sqlalchemy as sa


revision = '0002_community'
down_revision = '0001_broadcast'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table('community_reports',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('farmer_id', sa.Integer(), nullable=False),
    sa.Column('group_key', sa.String(length=300), nullable=False),
    sa.Column('state', sa.String(length=80), nullable=False),
    sa.Column('district', sa.String(length=80), nullable=False),
    sa.Column('crop', sa.String(length=40), nullable=False),
    sa.Column('suspected_disease', sa.String(length=60), nullable=False),
    sa.Column('disease_label', sa.String(length=120), nullable=False),
    sa.Column('source', sa.String(length=32), nullable=False),
    sa.Column('sample_id', sa.String(length=60), nullable=True),
    sa.Column('is_demo', sa.Boolean(), nullable=False),
    sa.Column('consent', sa.Boolean(), nullable=False),
    sa.Column('review_status', sa.String(length=16), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.ForeignKeyConstraint(['farmer_id'], ['users.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('farmer_id', 'group_key', name='uq_community_report_farmer_group')
    )
    op.create_index('ix_community_reports_farmer_id', 'community_reports', ['farmer_id'])
    op.create_index('ix_community_reports_group_key', 'community_reports', ['group_key'])
    op.create_table('community_incidents',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('group_key', sa.String(length=300), nullable=False),
    sa.Column('state', sa.String(length=80), nullable=False),
    sa.Column('district', sa.String(length=80), nullable=False),
    sa.Column('crop', sa.String(length=40), nullable=False),
    sa.Column('suspected_disease', sa.String(length=60), nullable=False),
    sa.Column('disease_label', sa.String(length=120), nullable=False),
    sa.Column('is_demo', sa.Boolean(), nullable=False),
    sa.Column('threshold', sa.Integer(), nullable=False),
    sa.Column('report_count', sa.Integer(), nullable=False),
    sa.Column('status', sa.String(length=24), nullable=False),
    sa.Column('officer_note', sa.Text(), nullable=True),
    sa.Column('reviewed_by', sa.Integer(), nullable=True),
    sa.Column('verified_at', sa.DateTime(timezone=True), nullable=True),
    sa.Column('alert_id', sa.Integer(), nullable=True),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
    sa.ForeignKeyConstraint(['reviewed_by'], ['users.id'], ondelete='SET NULL'),
    sa.ForeignKeyConstraint(['alert_id'], ['broadcast_alerts.id'], ondelete='SET NULL'),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_community_incidents_group_key', 'community_incidents', ['group_key'])
    op.create_index('ix_community_incidents_status', 'community_incidents', ['status'])


def downgrade() -> None:
    op.drop_index('ix_community_incidents_status', table_name='community_incidents')
    op.drop_index('ix_community_incidents_group_key', table_name='community_incidents')
    op.drop_table('community_incidents')
    op.drop_index('ix_community_reports_group_key', table_name='community_reports')
    op.drop_index('ix_community_reports_farmer_id', table_name='community_reports')
    op.drop_table('community_reports')
