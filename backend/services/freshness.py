"""Tazelik rengi tahmini tarihten türetilir, elle yazılmaz."""

from datetime import date, timedelta

from schemas import FreshnessStatus

# Son iki gün sarı, bugün ve gecikenler kırmızı.
_SOON_DAYS = 2


def compute_freshness(estimated_fresh_until: date, today: date | None = None) -> FreshnessStatus:
    today = today or date.today()
    remaining = (estimated_fresh_until - today).days
    if remaining <= 0:
        return FreshnessStatus.urgent
    if remaining <= _SOON_DAYS:
        return FreshnessStatus.expiring_soon
    return FreshnessStatus.fresh


def fresh_until(added_on: date, shelf_life_days: int) -> date:
    return added_on + timedelta(days=max(shelf_life_days, 0))
