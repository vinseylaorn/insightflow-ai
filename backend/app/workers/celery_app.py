from celery import Celery

from app.core.config import get_settings

config = get_settings()
celery_app = Celery("insightflow", broker=config.redis_url)
celery_app.conf.update(
    timezone=config.app_timezone,
    enable_utc=True,
    broker_connection_retry_on_startup=True,
    broker_pool_limit=2,
    task_ignore_result=True,
    accept_content=["json"],
    task_serializer="json",
    worker_prefetch_multiplier=1,
)
