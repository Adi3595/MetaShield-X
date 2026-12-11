from typing import Any, Dict, List


class ConceptDriftMonitor:
    """
    Monitors streaming novelty, Shannon entropy, and unknown-behavior rate
    using an exponentially weighted moving window to detect concept drift.
    """

    def __init__(self, window_size: int = 100, alpha: float = 0.25):
        self.window_size = window_size
        self.alpha = alpha
        self.events: List[float] = []
        self.novel_flags: List[int] = []
        self.ewma_drift: float = 0.0
        self.drift_score: float = 0.0
        self.adaptation_count: int = 0

    def add_event(self, novelty_score: float, is_novel: bool = False) -> float:
        self.events.append(novelty_score)
        self.novel_flags.append(1 if is_novel else 0)
        if len(self.events) > self.window_size:
            self.events.pop(0)
            self.novel_flags.pop(0)

        signal = min(1.0, novelty_score * (1.25 if is_novel else 0.75))
        self.ewma_drift = self.alpha * signal + (1.0 - self.alpha) * self.ewma_drift
        return self.calculate_drift()

    def calculate_drift(self) -> float:
        if not self.events:
            self.drift_score = 0.0
            return 0.0
        window_avg = sum(self.events) / len(self.events)
        novel_ratio = sum(self.novel_flags) / len(self.novel_flags)
        combined = 0.55 * self.ewma_drift + 0.25 * window_avg + 0.20 * novel_ratio
        self.drift_score = round(max(0.0, min(1.0, combined)), 4)
        return self.drift_score

    def get_drift_percentage(self) -> int:
        return int(round(self.calculate_drift() * 100))

    def get_status(self) -> str:
        pct = self.get_drift_percentage()
        if pct >= 55:
            return "CRITICAL_DRIFT"
        if pct >= 20:
            return "DRIFTING"
        return "STABLE"

    def reset(self) -> None:
        self.events.clear()
        self.novel_flags.clear()
        self.ewma_drift = 0.0
        self.drift_score = 0.0
        self.adaptation_count += 1

    def summary(self) -> Dict[str, Any]:
        return {
            "drift_score": self.calculate_drift(),
            "drift_percentage": self.get_drift_percentage(),
            "status": self.get_status(),
            "window_samples": len(self.events),
            "novel_ratio": round(sum(self.novel_flags) / len(self.novel_flags), 4) if self.novel_flags else 0.0,
            "adaptation_count": self.adaptation_count,
        }
