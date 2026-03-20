"""
Matching Engine v2
- sentence-transformers for semantic embeddings
- top-K candidate retrieval (replaces brute-force O(N) scan)
- 6-factor weighted scoring
- adaptive reranker when enough outcome data exists
"""

import numpy as np
from typing import List, Optional, Dict, Tuple
from datetime import datetime
from sentence_transformers import SentenceTransformer
from sklearn.metrics.pairwise import cosine_similarity
import logging

from app.core.config import settings

logger = logging.getLogger(__name__)

_model: Optional[SentenceTransformer] = None

# Top-K candidates to retrieve before full scoring
TOP_K = 20


def get_model() -> SentenceTransformer:
    global _model
    if _model is None:
        logger.info(f"Loading embedding model: {settings.EMBEDDING_MODEL}")
        _model = SentenceTransformer(settings.EMBEDDING_MODEL)
    return _model


def build_device_text(category: str, brand: Optional[str], model: Optional[str],
                      color: Optional[str], description: str,
                      distinctive_features: Optional[str] = None) -> str:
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


def get_top_k_candidates(
    query_embedding: List[float],
    candidate_embeddings: List[Tuple[int, List[float]]],
    k: int = TOP_K
) -> List[Tuple[int, float]]:
    """
    Fast top-K retrieval using vectorized cosine similarity.
    Replaces O(N) loop with a single matrix operation.

    Args:
        query_embedding: embedding of the new report
        candidate_embeddings: list of (id, embedding) tuples
        k: number of top candidates to return

    Returns:
        list of (id, similarity_score) sorted by score descending
    """
    if not candidate_embeddings:
        return []

    ids = [c[0] for c in candidate_embeddings]
    matrix = np.array([c[1] for c in candidate_embeddings])
    query = np.array(query_embedding).reshape(1, -1)

    # Single matrix operation — O(N) but vectorized, much faster than Python loop
    similarities = cosine_similarity(query, matrix)[0]

    # Get top-K indices
    k = min(k, len(ids))
    top_indices = np.argpartition(similarities, -k)[-k:]
    top_indices = top_indices[np.argsort(similarities[top_indices])[::-1]]

    return [(ids[i], float(similarities[i])) for i in top_indices]


def category_score(cat1: str, cat2: str) -> float:
    return 1.0 if cat1 == cat2 else 0.0


def time_proximity_score(dt1: datetime, dt2: datetime) -> float:
    if dt2 < dt1:
        diff = (dt1 - dt2).total_seconds() / 3600
        if diff > 24:
            return 0.0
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
    words1 = set(loc1.lower().split())
    words2 = set(loc2.lower().split())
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
    return score / count if count > 0 else 0.5


def color_score(col1: Optional[str], col2: Optional[str]) -> float:
    if not col1 or not col2:
        return 0.5
    if col1.lower().strip() == col2.lower().strip():
        return 1.0
    if col1.lower() in col2.lower() or col2.lower() in col1.lower():
        return 0.7
    return 0.0


def build_feature_vector(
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
) -> Dict[str, float]:
    """Build the 6-feature vector used for both scoring and training."""
    return {
        "text_similarity": text_similarity(lost_embedding, found_embedding),
        "category_match": category_score(lost_category, found_category),
        "time_proximity": time_proximity_score(lost_datetime, found_datetime),
        "location_match": location_score(lost_location, found_location),
        "brand_model_match": brand_model_score(lost_brand, lost_model, found_brand, found_model),
        "color_match": color_score(lost_color, found_color),
    }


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
    Compute match score using adaptive reranker if available,
    otherwise falls back to static rule-based weights.
    Returns (final_score, breakdown_dict)
    """
    features = build_feature_vector(
        lost_embedding, found_embedding,
        lost_category, found_category,
        lost_brand, found_brand,
        lost_model, found_model,
        lost_color, found_color,
        lost_location, found_location,
        lost_datetime, found_datetime,
    )

    # Hard penalty: different categories
    if features["category_match"] == 0.0:
        final = min(0.2, features["text_similarity"] * 0.2)
        return round(final, 3), {k: round(v, 3) for k, v in features.items()}

    # Use reranker (learned or static)
    from app.services.reranker import rerank_score
    final, method = rerank_score(features)

    logger.debug(f"Match scored {final} using {method} method")

    return round(final, 3), {k: round(v, 3) for k, v in features.items()}


def run_matching_for_report(lost_report, found_reports, db) -> int:
    """
    Run matching for a lost report against found reports using top-K retrieval.
    Returns number of new matches created.
    """
    from app.models.report import Match

    if not lost_report.embedding:
        return 0

    # Build candidate list with embeddings
    candidates = [
        (f.id, f.embedding)
        for f in found_reports
        if f.embedding
    ]

    if not candidates:
        return 0

    # Step 1: Fast top-K retrieval by semantic similarity
    top_k = get_top_k_candidates(lost_report.embedding, candidates, k=TOP_K)
    logger.info(f"Top-K retrieval: {len(top_k)} candidates from {len(candidates)} found reports")

    # Step 2: Full scoring on top-K only
    found_map = {f.id: f for f in found_reports if f.embedding}
    new_matches = 0

    for found_id, semantic_sim in top_k:
        found = found_map.get(found_id)
        if not found:
            continue

        # Check if match already exists
        existing = db.query(Match).filter(
            Match.lost_report_id == lost_report.id,
            Match.found_report_id == found.id
        ).first()
        if existing:
            continue

        score, breakdown = compute_match_score(
            lost_embedding=lost_report.embedding,
            found_embedding=found.embedding,
            lost_category=lost_report.category.value,
            found_category=found.category.value,
            lost_brand=lost_report.brand,
            found_brand=found.brand,
            lost_model=lost_report.model,
            found_model=found.model,
            lost_color=lost_report.color,
            found_color=found.color,
            lost_location=lost_report.last_seen_location,
            found_location=found.found_location,
            lost_datetime=lost_report.last_seen_datetime,
            found_datetime=found.found_datetime,
        )

        if score >= 0.5:
            match = Match(
                lost_report_id=lost_report.id,
                found_report_id=found.id,
                score=score,
                score_breakdown=breakdown,
            )
            db.add(match)
            new_matches += 1

    db.commit()
    logger.info(f"Created {new_matches} new matches for lost report {lost_report.id}")
    return new_matches
