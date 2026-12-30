"""News ingestion pipeline -- multi-stage filtering and scoring.

Stages:
    A.   Trump / political keyword hard-block       (``stage_a``)
    B+C. Politics, positivity, category scoring     (``stage_bc``)
    D.   Summary generation (plain + funny)         (``stage_d``)
    *    Pipeline orchestrator                       (``runner``)
"""

from app.services.pipeline.runner import PipelineStats, run_pipeline  # noqa: F401
from app.services.pipeline.stage_a import is_hard_blocked, mark_trump_related  # noqa: F401
from app.services.pipeline.stage_bc import score_story  # noqa: F401
from app.services.pipeline.stage_d import generate_summaries  # noqa: F401
