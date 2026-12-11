from typing import Any, Dict, List
from fastapi import APIRouter, HTTPException, Query, status

from app.ml.service import MetaShieldService
from app.schemas.schemas import SecurityEventCreate

router = APIRouter()
service = MetaShieldService()


@router.post("/events", status_code=status.HTTP_201_CREATED)
async def create_event(event: SecurityEventCreate) -> Dict[str, Any]:
    status_code, resp = service.ingest_event(event.model_dump())
    if status_code != 201:
        raise HTTPException(status_code=status_code, detail=resp.get("error", "Invalid event"))
    return resp


@router.get("/events")
async def get_events() -> List[Dict[str, Any]]:
    return service.list_events()


@router.get("/events/{event_id}")
async def get_event(event_id: str) -> Dict[str, Any]:
    match = service.get_event(event_id)
    if not match:
        raise HTTPException(status_code=404, detail="Event not found")
    return match


@router.get("/metrics")
async def get_metrics() -> Dict[str, Any]:
    return service.get_metrics()


@router.get("/models/evaluate")
async def evaluate_models(
    variance: bool = Query(True),
    novelty: bool = Query(True),
) -> Dict[str, Any]:
    return service.evaluate_models(use_variance=variance, use_novelty=novelty)


@router.get("/fewshot/catalog")
async def get_fewshot_catalog() -> List[Dict[str, Any]]:
    return service.get_fewshot_catalog()


@router.post("/adapt")
async def adapt_prototypes(payload: Dict[str, Any]) -> Dict[str, Any]:
    status_code, resp = service.adapt_prototypes(payload)
    if status_code != 200:
        raise HTTPException(status_code=status_code, detail=resp.get("error", "Adaptation failed"))
    return resp
