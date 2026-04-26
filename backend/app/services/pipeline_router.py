"""Pipeline router: selects analysis pipeline based on feature flag.

The PIPELINE_ENGINE setting controls which orchestration backend
handles analysis requests. This enables instant rollback by
changing an environment variable.
"""

from app.core.config import get_settings

VALID_ENGINES = ("langgraph", "crewai")


def get_pipeline_runner() -> str:
    """Return the pipeline engine identifier based on config.

    Returns:
        "langgraph" or "crewai" string identifier.

    Raises:
        ValueError: If PIPELINE_ENGINE is not a valid value.
    """
    engine = get_settings().PIPELINE_ENGINE
    if engine not in VALID_ENGINES:
        raise ValueError(
            f"Unknown pipeline engine: '{engine}'. "
            f"Valid values: {VALID_ENGINES}"
        )
    return engine
