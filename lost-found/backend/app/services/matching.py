"""
Matching Engine — uses sentence-transformers for semantic similarity
combined with rule-based signals (category, location, time proximity).
"""

import numpy as np
from typing import List, Optional, Dict, Tuple
from datetime import datetime, timedelta
from sentence_transformers import SentenceTransformer
from sklearn.metrics.pairwise import cosine_similarity
import logging

from app.core.config import settings

logger = logging.getLogger(__name__)

_model: Optional[SentenceTransformer] = None


def get_model() -> SentenceTransformer:
    global _model
    if _model is None:
        logger.info(f"Loading embedding model: {settings.EMBEDDING_MODEL}")
        _model = SentenceTransformer(settings.EMBEDDING_MODEL)
    return _model


def build_device_text(category: str, brand: Optional[str], model: Optional[str],
                      color: Optional[str], description: str,
                      distinctive_features: Optional[str] = None) -> str:
    """Combine device fields into a single descriptive string for embedding."""
    parts = [category.replace("_", " ")]
    if brand:
        parts.append(brand)
    if model:
        parts.append(model)
    if color:
        parts.append(color)
    parts.append(description)
    if distinctive_features:
        parts.append(distinctive_features)
    return " ".join(parts)


def get_embedding(text: str) -> List[float]:
    model = get_model()
    embedding = model.encode(text, convert_to_numpy=True)
    return embedding.tolist()


def text_similarity(emb1: List[float], emb2: List[float]) -> float:
    a = np.array(emb1).reshape(1, -1)
    b = np.array(emb2).reshape(1, -1)
    return float(cosine_similarity(a, b)[0][0])


def category_score(cat1: str, cat2: str) -> float:
    return 1.0 if cat1 == cat2 else 0.0


def time_proximity_score(dt1: datetime, dt2: datetime) -> float:
    """
    Found item within 24h of lost → 1.0
    Within 72h → 0.6
    Within 1 week → 0.3
    Beyond → 0.0
    Also: found must be AFTER or same day as lost
    """
    if dt2 < dt1:
        diff = (dt1 - dt2).total_seconds() / 3600
        if diff > 24:
            return 0.0  # Found before lost, too far apart
    diff_hours = abs((dt2 - dt1).total_seconds()) / 3600
    if diff_hours <= 24:
        return 1.0
    elif diff_hours <= 72:
        return 0.6
    elif diff_hours <= 168:
        return 0.3
    else:
        return 0.1


def location_score(loc1: str, loc2: str) -> float:
    """Simple keyword overlap between location strings."""
    words1 = set(loc1.lower().split())
    words2 = set(loc2.lower().split())
    # Remove common stop words
    stops = {"the", "a", "an", "in", "at", "on", "near", "by", "of"}
    words1 -= stops
    words2 -= stops
    if not words1 or not words2:
        return 0.0
    overlap = words1 & words2
    return len(overlap) / max(len(words1), len(words2))


def brand_model_score(brand1: Optional[str], model1: Optional[str],
                      brand2: Optional[str], model2: Optional[str]) -> float:
    score = 0.0
    count = 0
    if brand1 and brand2:
        count += 1
        if brand1.lower().strip() == brand2.lower().strip():
            score += 1.0
        elif brand1.lower() in brand2.lower() or brand2.lower() in brand1.lower():
            score += 0.5
    if model1 and model2:
        count += 1
        if model1.lower().strip() == model2.lower().strip():
            score += 1.0
        elif model1.lower() in model2.lower() or model2.lower() in model1.lower():
            score += 0.5
    return score / count if count > 0 else 0.5  # neutral if no data


def color_score(col1: Optional[str], col2: Optional[str]) -> float:
    if not col1 or not col2:
        return 0.5  # neutral
    if col1.lower().strip() == col2.lower().strip():
        return 1.0
    # Partial match
    if col1.lower() in col2.lower() or col2.lower() in col1.lower():
        return 0.7
    return 0.0


def compute_match_score(
    lost_embedding: List[float],
    found_embedding: List[float],
    lost_category: str,
    found_category: str,
    lost_brand: Optional[str],
    found_brand: Optional[str],
    lost_model: Optional[str],
    found_model: Optional[str],
    lost_color: Optional[str],
    found_color: Optional[str],
    lost_location: str,
    found_location: str,
    lost_datetime: datetime,
    found_datetime: datetime,
) -> Tuple[float, Dict[str, float]]:
    """
    Compute weighted match score and breakdown.
    Returns (final_score, breakdown_dict)
    """
    # Individual scores
    s_text = text_similarity(lost_embedding, found_embedding)
    s_cat = category_score(lost_category, found_category)
    s_time = time_proximity_score(lost_datetime, found_datetime)
    s_loc = location_score(lost_location, found_location)
    s_brand_model = brand_model_score(lost_brand, lost_model, found_brand, found_model)
    s_color = color_score(lost_color, found_color)

    # Hard penalty: different categories → max 0.2 score
    if s_cat == 0.0:
        final = min(0.2, s_text * 0.2)
        breakdown = {
            "text_similarity": round(s_text, 3),
            "category": round(s_cat, 3),
            "time_proximity": round(s_time, 3),
            "location": round(s_loc, 3),
            "brand_model": round(s_brand_model, 3),
            "color": round(s_color, 3),
        }
        return round(final, 3), breakdown

    # Weighted combination
    weights = {
        "text_similarity": 0.35,
        "category": 0.20,
        "time_proximity": 0.15,
        "location": 0.15,
        "brand_model": 0.10,
        "color": 0.05,
    }

    scores = {
        "text_similarity": s_text,
        "category": s_cat,
        "time_proximity": s_time,
        "location": s_loc,
        "brand_model": s_brand_model,
        "color": s_color,
    }

    final = sum(scores[k] * weights[k] for k in weights)

    return round(final, 3), {k: round(v, 3) for k, v in scores.items()}
