"""
Adaptive Reranker — learns from officer decisions using logistic regression.

Phase 1: Uses rule-based weights (static)
Phase 2: Once enough outcomes are logged, switches to learned weights

The transition happens automatically at MINIMUM_TRAINING_SAMPLES.
"""
import numpy as np
import pickle
import os
import logging
from typing import List, Dict, Tuple, Optional

logger = logging.getLogger(__name__)

MINIMUM_TRAINING_SAMPLES = 20  # Need at least this many outcomes to train
MODEL_PATH = "/tmp/reranker_model.pkl"

# Static fallback weights (used before enough data exists)
STATIC_WEIGHTS = {
    "text_similarity": 0.35,
    "category_match": 0.20,
    "time_proximity": 0.15,
    "location_match": 0.15,
    "brand_model_match": 0.10,
    "color_match": 0.05,
}

FEATURE_ORDER = [
    "text_similarity",
    "category_match",
    "time_proximity",
    "location_match",
    "brand_model_match",
    "color_match",
]


def features_to_vector(features: Dict[str, float]) -> np.ndarray:
    return np.array([features.get(f, 0.0) for f in FEATURE_ORDER])


def static_score(features: Dict[str, float]) -> float:
    """Rule-based weighted score — always available."""
    return sum(features.get(k, 0.0) * w for k, w in STATIC_WEIGHTS.items())


def load_model():
    """Load trained logistic regression model if it exists."""
    if os.path.exists(MODEL_PATH):
        try:
            with open(MODEL_PATH, "rb") as f:
                return pickle.load(f)
        except Exception as e:
            logger.warning(f"Could not load reranker model: {e}")
    return None


def rerank_score(features: Dict[str, float]) -> Tuple[float, str]:
    """
    Score a candidate using learned model if available, else static weights.
    Returns (score, method_used)
    """
    model = load_model()
    if model is not None:
        try:
            vec = features_to_vector(features).reshape(1, -1)
            prob = model.predict_proba(vec)[0][1]  # P(match=1)
            return round(float(prob), 3), "learned"
        except Exception as e:
            logger.warning(f"Reranker prediction failed, falling back: {e}")

    return round(static_score(features), 3), "static"


def train_from_outcomes(db) -> Dict:
    """
    Train logistic regression from stored match outcomes.
    Called after each officer decision once enough data exists.
    Returns training report.
    """
    from app.models.outcome import MatchOutcome
    from sklearn.linear_model import LogisticRegression
    from sklearn.model_selection import cross_val_score

    outcomes = db.query(MatchOutcome).all()

    if len(outcomes) < MINIMUM_TRAINING_SAMPLES:
        return {
            "status": "insufficient_data",
            "samples": len(outcomes),
            "needed": MINIMUM_TRAINING_SAMPLES,
            "method": "static"
        }

    # Build feature matrix and labels
    X = np.array([
        [
            o.text_similarity,
            o.category_match,
            o.time_proximity,
            o.location_match,
            o.brand_model_match,
            o.color_match,
        ]
        for o in outcomes
    ])
    y = np.array([o.label for o in outcomes])

    # Check we have both classes
    if len(set(y)) < 2:
        return {
            "status": "need_both_classes",
            "samples": len(outcomes),
            "positives": int(sum(y)),
            "negatives": int(len(y) - sum(y)),
            "method": "static"
        }

    # Train
    model = LogisticRegression(max_iter=1000, class_weight="balanced")
    model.fit(X, y)

    # Cross-validation accuracy
    if len(outcomes) >= 10:
        cv_scores = cross_val_score(model, X, y, cv=min(5, len(outcomes) // 2))
        accuracy = round(float(cv_scores.mean()), 3)
    else:
        accuracy = None

    # Save model
    with open(MODEL_PATH, "wb") as f:
        pickle.dump(model, f)

    # Log learned weights for transparency
    coef = dict(zip(FEATURE_ORDER, model.coef_[0].tolist()))

    logger.info(f"Reranker trained on {len(outcomes)} samples. Accuracy: {accuracy}")

    return {
        "status": "trained",
        "samples": len(outcomes),
        "positives": int(sum(y)),
        "negatives": int(len(y) - sum(y)),
        "accuracy": accuracy,
        "learned_weights": {k: round(v, 3) for k, v in coef.items()},
        "method": "learned"
    }


def get_reranker_status(db) -> Dict:
    """Return current status of the reranker for the admin dashboard."""
    from app.models.outcome import MatchOutcome

    total = db.query(MatchOutcome).count()
    positives = db.query(MatchOutcome).filter(MatchOutcome.label == 1).count()
    negatives = total - positives
    model = load_model()

    status = {
        "total_outcomes": total,
        "positives": positives,
        "negatives": negatives,
        "minimum_needed": MINIMUM_TRAINING_SAMPLES,
        "model_loaded": model is not None,
        "method": "learned" if model else "static",
        "ready_to_train": total >= MINIMUM_TRAINING_SAMPLES,
    }

    if model is not None:
        try:
            coef = dict(zip(FEATURE_ORDER, model.coef_[0].tolist()))
            status["learned_weights"] = {k: round(v, 3) for k, v in coef.items()}
        except Exception:
            pass

    return status
