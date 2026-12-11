import math
from typing import Any, Dict, Optional


class NoveltyDetector:
    """
    Out-of-distribution & Zero-Day novelty detector combining calibrated
    Mahalanobis distance sigmoid scoring, normalized Shannon entropy, and
    posterior decision margin.
    """

    def __init__(self, threshold: float = 0.62, distance_midpoint: float = 1.95):
        self.threshold = threshold
        self.distance_midpoint = distance_midpoint

    def compute_novelty_score(
        self,
        min_dist: float,
        entropy: float,
        num_classes: int = 10,
        margin: Optional[float] = None,
    ) -> float:
        """
        Calculate a calibrated novelty score in [0, 1].
        High score indicates an unknown/novel Zero-Day threat outside known prototypes.
        """
        # Smooth sigmoid around the in-distribution Mahalanobis RMS radius
        dist_novelty = 1.0 / (1.0 + math.exp(-max(-30.0, min(30.0, (min_dist - self.distance_midpoint) * 2.5))))

        max_entropy = math.log(max(num_classes, 2))
        norm_entropy = max(0.0, min(1.0, entropy / max_entropy))

        if margin is None:
            novelty = 0.62 * dist_novelty + 0.38 * norm_entropy
        else:
            margin_uncertainty = max(0.0, min(1.0, 1.0 - margin))
            novelty = 0.55 * dist_novelty + 0.30 * norm_entropy + 0.15 * margin_uncertainty

        return round(max(0.0, min(1.0, novelty)), 4)

    def evaluate(
        self,
        min_dist: float,
        entropy: float,
        num_classes: int = 10,
        margin: Optional[float] = None,
    ) -> Dict[str, Any]:
        dist_novelty = 1.0 / (1.0 + math.exp(-max(-30.0, min(30.0, (min_dist - self.distance_midpoint) * 2.5))))
        max_entropy = math.log(max(num_classes, 2))
        norm_entropy = max(0.0, min(1.0, entropy / max_entropy))
        score = self.compute_novelty_score(min_dist, entropy, num_classes=num_classes, margin=margin)
        novel = self.is_novel(score)

        if novel:
            if dist_novelty >= 0.7 and norm_entropy >= 0.45:
                reason = "Mahalanobis radius & Shannon entropy both breached OOD boundary"
            elif dist_novelty >= 0.7:
                reason = "Vector lies significantly outside all learned prototype manifolds"
            else:
                reason = "High posterior Shannon entropy across competing threat classes"
        else:
            reason = "Within calibrated prototype manifold boundary"

        return {
            "novelty_score": score,
            "distance_component": round(dist_novelty, 4),
            "entropy_component": round(norm_entropy, 4),
            "is_novel": novel,
            "threshold": self.threshold,
            "reason": reason,
        }

    def is_novel(self, novelty_score: float) -> bool:
        return novelty_score > self.threshold
