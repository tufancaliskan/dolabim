"""Raf ömrü gün sayısına göre renk belirleme kuralları."""

from schemas import ShelfLifeColor


def get_shelf_life_color(days_remaining: int) -> ShelfLifeColor:
    """
    - 3 gün ve daha az (<= 3): kırmızı
    - 4 - 5 gün arası: turuncu
    - 6 - 10 gün arası: sarı
    - 11 gün ve üzeri (>= 11, 20 gün ve üzeri dahil): yeşil
    """
    if days_remaining <= 3:
        return ShelfLifeColor.red
    if days_remaining <= 5:
        return ShelfLifeColor.orange
    if days_remaining <= 10:
        return ShelfLifeColor.yellow
    return ShelfLifeColor.green