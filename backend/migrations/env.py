"""Alembic environment for AgriSmart broadcast tables.

Run via ``python -m backend.broadcast.manage migrate`` (or automatically at API
startup when AUTO_MIGRATE=true). The legacy ``recommendations`` table is managed
by HistoryStore and is excluded here so autogenerate never drops it.
"""
from alembic import context
from sqlalchemy import engine_from_config, pool

from backend.broadcast.models import Base

config = context.config
target_metadata = Base.metadata
MANAGED = set(Base.metadata.tables)


def include_name(name, type_, parent_names):
    return name in MANAGED if type_ == "table" else True


def run_offline():
    context.configure(url=config.get_main_option("sqlalchemy.url"), target_metadata=target_metadata,
                      literal_binds=True, include_name=include_name, render_as_batch=True)
    with context.begin_transaction():
        context.run_migrations()


def run_online():
    engine = engine_from_config(config.get_section(config.config_ini_section, {}), prefix="sqlalchemy.", poolclass=pool.NullPool)
    with engine.connect() as conn:
        context.configure(connection=conn, target_metadata=target_metadata, include_name=include_name,
                          render_as_batch=True)  # batch mode: SQLite-safe ALTERs
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_offline()
else:
    run_online()
