# FindIt — Matching Engine: Limitations and Future Work

## Current Implementation

The FindIt matching engine combines semantic NLP embeddings with rule-based
multi-factor scoring to rank potential matches between lost and found reports.

### Architecture (v2)

**Embedding Layer**
- Model: `all-MiniLM-L6-v2` (sentence-transformers)
- Produces 384-dimensional dense vectors from device descriptions
- Pre-trained on general English text corpora

**Retrieval Layer (Top-K)**
- Incoming reports are compared against candidates using vectorized cosine
  similarity via a single matrix operation
- Only the top-20 semantically closest candidates proceed to full scoring
- Replaces the original O(N) Python loop with a vectorized O(N) matrix op

**Scoring Layer (6-factor)**
| Factor | Weight | Method |
|--------|--------|--------|
| Text similarity | 35% | Cosine similarity of sentence embeddings |
| Category match | 20% | Exact match (hard block if different) |
| Time proximity | 15% | Decay function over hours between reports |
| Location overlap | 15% | Keyword intersection of location strings |
| Brand / Model | 10% | String matching with partial credit |
| Color | 5% | Exact / partial string match |

**Adaptive Reranker (v2)**
- Every officer decision (approve / reject) is stored as a labelled training
  sample with the full 6-feature vector
- Once 20 samples are collected, a Logistic Regression model is trained
- Subsequent scores are produced by the learned model rather than static weights
- The system automatically transitions from static → learned without
  configuration changes

---

## Known Limitations

### 1. Static Embedding Model

The sentence-transformer model was trained on general internet text, not on
institutional lost-and-found descriptions. This means it may fail to recognise
domain-specific synonyms:

- "flask" vs "water bottle"
- "student card" vs "ID"
- Local naming patterns specific to the institution

**Impact:** Subtle mismatches may score higher than true matches when
descriptions use different vocabulary for the same device.

### 2. System Does Not Learn from Embeddings

While the reranker learns from officer decisions, the underlying embedding
model remains frozen. This means the semantic representations themselves do
not improve as institutional vocabulary patterns emerge from usage.

**Impact:** The quality ceiling of the text similarity signal is fixed at
the capability of the pre-trained model.

### 3. Brute-Force Candidate Retrieval

The current top-K retrieval is vectorized but still requires loading all
active found report embeddings into memory for each query. At scale (>100,000
reports) this becomes a bottleneck.

**Impact:** Acceptable for institutional scale (<10,000 reports) but would
require architectural changes for larger deployments.

### 4. No Image Understanding

Found reports support photo uploads, but uploaded images are stored and
displayed without being incorporated into the matching process.

**Impact:** Images are often more reliable than text descriptions. A found
device photo could definitively confirm or rule out a match, but this
signal is currently unused.

### 5. Uncalibrated Confidence Scores

Match scores are displayed as percentages (e.g., 87%) which implies
probability. However, the scores are not statistically calibrated — an 87%
score does not mean there is an 87% probability of a true match.

**Impact:** Officers may over- or under-weight the numerical score when
making decisions.

### 6. Cold Start Problem

When the system is newly deployed, there are no historical match outcomes
to learn from. The reranker operates on static weights until 20 officer
decisions are recorded.

**Impact:** Early users of the system receive lower-quality match ranking
until enough decisions accumulate.

### 7. Text Noise and Inconsistency

User descriptions vary significantly in quality and format:
- "hp" vs "Hewlett-Packard" vs "HP EliteBook"
- "my laptop" (no brand/model)
- Abbreviations, typos, mixed languages

The system has no preprocessing or entity extraction layer, so these
variations reduce matching accuracy.

### 8. No Feedback Loop in Ranking Order

When a list of matches is returned for a report, the ordering is purely
score-based. The system does not track which matches officers actually
examine first or skip, so click behaviour and review patterns cannot
improve future ordering.

---

## Future Improvement Roadmap

### Phase 1 — Vector Search (High Impact, Low Effort)

Replace the current in-memory top-K with a proper vector index.

**Technology:** `pgvector` PostgreSQL extension

**Changes required:**
- Add `pgvector` to requirements
- Store embeddings in a `vector(384)` column
- Create an HNSW or IVFFlat index
- Replace the numpy matrix operation with a `<->` cosine distance query

**Expected benefit:** Sub-millisecond candidate retrieval regardless of
database size. Enables scaling to millions of reports.

```sql
-- Example query with pgvector
SELECT id, embedding <-> query_embedding AS distance
FROM found_reports
ORDER BY distance
LIMIT 20;
```

---

### Phase 2 — Domain Fine-Tuning (Medium Effort, High Long-Term Impact)

Fine-tune the embedding model on confirmed match pairs from the system's
own data.

**Training data format:**
```python
# Positive pair (confirmed match)
("black Samsung Galaxy S23 with cat sticker",
 "black Samsung phone found with cat sticker on back") → similar

# Negative pair (rejected match)
("black Samsung phone with cat sticker",
 "black Dell laptop found in cafeteria") → not similar
```

**Technology:** `sentence-transformers` fine-tuning API with
`MultipleNegativesRankingLoss`

**Expected benefit:** Model learns institutional vocabulary, local naming
patterns, and device description styles. Text similarity scores become more
reliable.

---

### Phase 3 — Multi-Modal Matching with Image Embeddings

Incorporate photos submitted with found reports into the matching process.

**Technology:** OpenAI CLIP (`clip-vit-base-patch32`)

CLIP produces embeddings from both images and text in the same vector space,
enabling cross-modal comparisons:
- Image of found device ↔ Text description of lost device
- Image ↔ Image (if owner has a photo of their device)

**Changes required:**
- Generate CLIP embeddings for uploaded photos
- Add image similarity as a 7th scoring factor
- Store image embeddings alongside text embeddings

**Expected benefit:** Photos are often more definitive than text. A found
device photo showing a distinctive case, sticker, or damage can confirm or
eliminate a match with high confidence.

---

### Phase 4 — Confidence Calibration

Apply Platt scaling or isotonic regression to convert raw scores into
calibrated probabilities.

**Technology:** `sklearn.calibration.CalibratedClassifierCV`

**Expected benefit:** A displayed score of 87% would actually correspond to
approximately 87% of such matches being true positives, making the score
genuinely interpretable for officers.

---

### Phase 5 — Learning-to-Rank

Replace the single score with a learned ranking model that considers
position-level signals.

**Technology:** `LightGBM` with `lambdarank` objective

**Additional signals:**
- Officer review time per match (fast dismissal = low confidence)
- Which match in the list was ultimately correct
- Sequential patterns across similar cases

**Expected benefit:** Match lists are ordered by genuine likelihood rather
than raw score, reducing officer workload.

---

### Phase 6 — Contextual Priors

Incorporate institutional context into scoring:

- Common device types reported lost in specific locations
  (e.g., laptops in library, phones in cafeteria)
- Time-of-day and day-of-week patterns
- User-specific history (repeat reporters, high-activity locations)

**Expected benefit:** Reduces false positives from common device types by
weighting location and temporal context more precisely.

---

## Summary

| Limitation | Severity | Fix | Effort |
|-----------|----------|-----|--------|
| Static embedding model | Medium | Domain fine-tuning | High |
| No image matching | Medium | CLIP embeddings | Medium |
| Brute-force retrieval | Low (current scale) | pgvector | Low |
| Uncalibrated scores | Low | Platt scaling | Low |
| Cold start | Low | Pre-populate with seed data | Low |
| Text noise | Medium | NER preprocessing | Medium |
| No ranking feedback | Low | Learning-to-rank | High |

The current system is well-suited for institutional scale deployment and
provides genuine value through its adaptive reranker. The highest-priority
improvements for future versions are domain fine-tuning and pgvector
integration, as these provide the best return on implementation effort.
