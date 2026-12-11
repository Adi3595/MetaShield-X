import json
import math
import os
from typing import Any, Dict, List, Optional, Tuple

from app.ml.representation import FEATURE_GROUPS

DEFAULT_CLASSES = [
    "DoS / Slowloris",
    "DDoS / SYN Flood",
    "Web / SQLi",
    "Web / XSS",
    "Brute Force / SSH",
    "Botnet / C&C",
    "Infiltration / Port Scan",
    "Ransomware / File IO",
    "Data Exfil",
    "APT / Beaconing",
]


class BayesianFewShotEngine:
    """
    Calibrated Mahalanobis Nearest-Prototype Bayesian Few-Shot Classifier.
    Supports temperature-scaled Gaussian posterior inference, Shannon entropy
    uncertainty quantification, live few-shot prototype adaptation, and
    feature-group attribution.
    """

    def __init__(
        self,
        embedding_dim: int = 64,
        num_classes: int = 10,
        temperature: float = 0.35,
        min_variance: float = 0.08,
    ):
        self.embedding_dim = embedding_dim
        self.num_classes = num_classes
        self.temperature = temperature
        self.min_variance = min_variance
        self.classes: List[str] = list(DEFAULT_CLASSES)
        self.model_weights: Dict[str, Dict[str, Any]] = {}
        self._load_weights()

    def _load_weights(self) -> None:
        weight_path = os.path.join(os.path.dirname(__file__), "model_weights.json")
        if os.path.exists(weight_path):
            with open(weight_path, "r", encoding="utf-8") as f:
                self.model_weights = json.load(f)
            # Keep deterministic ordering starting with DEFAULT_CLASSES, plus any adapted classes
            loaded_keys = list(self.model_weights.keys())
            self.classes = [c for c in DEFAULT_CLASSES if c in self.model_weights] + [
                c for c in loaded_keys if c not in DEFAULT_CLASSES
            ]
            self.num_classes = len(self.classes)
        else:
            print("WARNING: model_weights.json not found! Please run train_model.py")

    def _mahalanobis_distance(
        self, embedding: List[float], centroid: List[float], variance: List[float], use_variance: bool = True
    ) -> float:
        sq_sum = 0.0
        for i in range(self.embedding_dim):
            diff = embedding[i] - centroid[i]
            var = max(variance[i], self.min_variance) if use_variance else 1.0
            sq_sum += (diff * diff) / var
        return math.sqrt(sq_sum / max(self.embedding_dim, 1))

    def forward_detailed(
        self, embedding: List[float], use_variance: bool = True
    ) -> Dict[str, Any]:
        if not self.model_weights or not self.classes:
            return {
                "pred_idx": 0,
                "predicted_class": "UNKNOWN",
                "max_prob": 0.0,
                "min_dist": 10.0,
                "probs": [],
                "distances": [],
                "shannon_entropy": 0.0,
                "normalized_entropy": 1.0,
                "margin": 0.0,
                "top_classes": [],
            }

        distances: List[float] = []
        priors: List[float] = []
        total_support = 0
        for cls in self.classes:
            stats = self.model_weights.get(cls)
            if not stats:
                distances.append(float("inf"))
                priors.append(1.0)
                continue
            d = self._mahalanobis_distance(
                embedding, stats["centroid"], stats["variance"], use_variance=use_variance
            )
            distances.append(d)
            support = max(1, int(stats.get("support_count", 100)))
            priors.append(float(support))
            total_support += support

        total_support = max(total_support, 1)
        logits: List[float] = []
        for idx, d in enumerate(distances):
            if d == float("inf"):
                logits.append(-1e9)
            else:
                log_prior = math.log(priors[idx] / total_support) * 0.15
                logits.append(-(d * d) / (2.0 * self.temperature) + log_prior)

        max_logit = max(logits)
        exp_logits = [math.exp(max(-60.0, l - max_logit)) for l in logits]
        sum_exp = sum(exp_logits) or 1.0
        probs = [e / sum_exp for e in exp_logits]

        # True Shannon Entropy H(P) = -sum p * ln(p)
        shannon_entropy = -sum(p * math.log(p + 1e-12) for p in probs if p > 0.0)
        max_entropy = math.log(max(len(self.classes), 2))
        normalized_entropy = min(1.0, max(0.0, shannon_entropy / max_entropy))

        sorted_probs = sorted(probs, reverse=True)
        max_prob = sorted_probs[0]
        second_prob = sorted_probs[1] if len(sorted_probs) > 1 else 0.0
        margin = max(0.0, max_prob - second_prob)

        pred_idx = probs.index(max_prob)
        finite_dists = [d for d in distances if d != float("inf")]
        min_dist = min(finite_dists) if finite_dists else 10.0

        ranked = sorted(
            [
                {
                    "class": self.classes[i],
                    "probability": round(probs[i], 4),
                    "distance": round(distances[i], 4),
                }
                for i in range(len(self.classes))
            ],
            key=lambda x: x["probability"],
            reverse=True,
        )

        return {
            "pred_idx": pred_idx,
            "predicted_class": self.get_class_name(pred_idx),
            "max_prob": max_prob,
            "min_dist": min_dist,
            "probs": probs,
            "distances": distances,
            "shannon_entropy": shannon_entropy,
            "normalized_entropy": normalized_entropy,
            "margin": margin,
            "top_classes": ranked[:4],
        }

    def forward(self, embedding: List[float]) -> Tuple[int, float, float]:
        res = self.forward_detailed(embedding)
        return res["pred_idx"], res["max_prob"], res["min_dist"]

    def get_class_name(self, idx: int) -> str:
        if 0 <= idx < len(self.classes):
            return self.classes[idx]
        return "UNKNOWN_CLASS"

    def adapt(
        self,
        support_embeddings: List[List[float]],
        support_labels: Optional[List[str]] = None,
        class_name: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Perform Bayesian Few-Shot Prototype Adaptation.
        If class_name already exists, updates its centroid & variance via conjugate
        precision-weighted update; otherwise registers a new prototype class.
        """
        if not support_embeddings:
            return {"updated": False, "reason": "No support embeddings provided"}

        target_class = class_name or (support_labels[0] if support_labels else "ZeroDay / Cluster #89A2")
        k = len(support_embeddings)

        # Compute empirical support mean & Empirical Bayes shrinkage variance
        # Shrinkage toward global prototype variance ensures K=1..3 one/few-shot adaptation generalizes fast
        emp_mean = [
            sum(emb[i] for emb in support_embeddings) / k for i in range(self.embedding_dim)
        ]
        if self.model_weights:
            num_existing = len(self.model_weights)
            prior_var = [
                sum(stats["variance"][i] for stats in self.model_weights.values()) / num_existing
                for i in range(self.embedding_dim)
            ]
        else:
            prior_var = [0.35] * self.embedding_dim

        shrinkage = max(0.25, min(0.75, 1.5 / (k + 1.5)))
        emp_var = []
        for i in range(self.embedding_dim):
            sample_var = sum((emb[i] - emp_mean[i]) ** 2 for emb in support_embeddings) / max(k, 1)
            blended = (1.0 - shrinkage) * (sample_var + 0.08) + shrinkage * max(prior_var[i], 0.22)
            emp_var.append(max(self.min_variance, blended))

        if target_class in self.model_weights:
            existing = self.model_weights[target_class]
            n0 = float(existing.get("support_count", 25))
            # Conjugate update: adapt smoothly toward new support cluster
            weight_new = k / (k + min(n0, 15.0))
            new_centroid = [
                (1.0 - weight_new) * existing["centroid"][i] + weight_new * emp_mean[i]
                for i in range(self.embedding_dim)
            ]
            new_variance = [
                max(
                    self.min_variance,
                    (1.0 - weight_new) * existing["variance"][i] + weight_new * emp_var[i],
                )
                for i in range(self.embedding_dim)
            ]
            self.model_weights[target_class] = {
                "centroid": new_centroid,
                "variance": new_variance,
                "support_count": int(n0 + k),
            }
            mode = "updated_existing"
        else:
            # New prototype with regularized isotropic shrinkage toward population variance
            self.model_weights[target_class] = {
                "centroid": emp_mean,
                "variance": emp_var,
                "support_count": max(k, 5),
            }
            if target_class not in self.classes:
                self.classes.append(target_class)
            self.num_classes = len(self.classes)
            mode = "created_prototype"

        return {
            "updated": True,
            "mode": mode,
            "class_name": target_class,
            "k_shot": k,
            "total_classes": len(self.classes),
            "prototype_norm": round(math.sqrt(sum(x * x for x in self.model_weights[target_class]["centroid"])), 4),
        }

    def explain(self, embedding: List[float], pred_idx: int) -> List[Dict[str, Any]]:
        """
        Compute interpretable feature-group attributions comparing how well each
        semantic group matches the predicted class prototype relative to rival classes.
        """
        if not self.model_weights or not (0 <= pred_idx < len(self.classes)):
            return []

        pred_cls = self.classes[pred_idx]
        pred_stats = self.model_weights.get(pred_cls)
        if not pred_stats:
            return []

        other_classes = [c for c in self.classes if c != pred_cls and c in self.model_weights]
        attributions: List[Dict[str, Any]] = []

        for group_name, start, end in FEATURE_GROUPS:
            # Standardized distance to predicted class inside this group
            pred_sq = 0.0
            for i in range(start, end):
                var = max(pred_stats["variance"][i], self.min_variance)
                diff = embedding[i] - pred_stats["centroid"][i]
                pred_sq += (diff * diff) / var
            pred_rms = math.sqrt(pred_sq / max(end - start, 1))

            # Average distance to other classes inside this group
            if other_classes:
                other_rms_list = []
                for oc in other_classes:
                    ostat = self.model_weights[oc]
                    osq = 0.0
                    for i in range(start, end):
                        ovar = max(ostat["variance"][i], self.min_variance)
                        odiff = embedding[i] - ostat["centroid"][i]
                        osq += (odiff * odiff) / ovar
                    other_rms_list.append(math.sqrt(osq / max(end - start, 1)))
                avg_other_rms = sum(other_rms_list) / len(other_rms_list)
            else:
                avg_other_rms = pred_rms + 1.0

            # Positive score = group supports predicted class closer than alternatives
            raw_contrib = (avg_other_rms - pred_rms) / max(avg_other_rms + pred_rms, 1e-6)
            bounded = max(-0.99, min(0.99, raw_contrib * 1.8))
            attributions.append(
                {
                    "name": group_name,
                    "value": round(bounded, 3),
                    "type": "positive" if bounded >= 0 else "negative",
                    "prototype_distance": round(pred_rms, 3),
                }
            )

        attributions.sort(key=lambda x: abs(x["value"]), reverse=True)
        return attributions
