from datetime import date
import json
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from ..auth import get_current_user, log_audit, require_roles
from ..database import get_db
from ..models import HousekeepingTask, Property, Room, User
from ..schemas import (
    HousekeepingCreate,
    HousekeepingUpdate,
    PropertyCreate,
    PropertyOut,
    PropertyUpdate,
    RoomCreate,
    RoomOut,
    RoomStatusUpdate,
    RoomUpdate,
)

router = APIRouter(prefix="/api", tags=["Properties & Rooms"])

VALID_ROOM_STATUSES = {"Available", "Occupied", "Reserved", "Cleaning", "Maintenance"}


def _serialize_property(p: Property, db: Session) -> PropertyOut:
    rooms = db.query(Room).filter(Room.property_id == p.id).all()
    total = len(rooms)
    avail = sum(1 for r in rooms if r.status == "Available")
    occupied = sum(1 for r in rooms if r.status in ("Occupied", "Reserved"))
    occ_rate = round((occupied / total) * 100.0, 1) if total else 0.0
    avg_price = round(sum(r.current_price for r in rooms) / total, 2) if total else 0.0
    try:
        amenities = json.loads(p.amenities or "[]")
    except Exception:
        amenities = []
    return PropertyOut(
        id=p.id,
        name=p.name,
        location=p.location,
        description=p.description or "",
        property_type=p.property_type or "Hotel",
        amenities=amenities,
        contact_email=p.contact_email or "",
        contact_phone=p.contact_phone or "",
        rating=p.rating or 4.5,
        image_url=p.image_url or "",
        is_active=p.is_active,
        total_rooms=total,
        available_rooms=avail,
        occupancy_rate=occ_rate,
        avg_price=avg_price,
        created_at=p.created_at,
    )


def _serialize_room(r: Room) -> RoomOut:
    try:
        amenities = json.loads(r.amenities or "[]")
    except Exception:
        amenities = []
    return RoomOut(
        id=r.id,
        property_id=r.property_id,
        property_name=r.property.name if r.property else "",
        property_location=r.property.location if r.property else "",
        room_number=r.room_number,
        room_type=r.room_type,
        base_price=r.base_price,
        current_price=r.current_price,
        min_price=r.min_price,
        max_price=r.max_price,
        max_occupancy=r.max_occupancy,
        amenities=amenities,
        status=r.status,
        description=r.description or "",
        floor=r.floor or 1,
        created_at=r.created_at,
    )


# ---- Properties ----
@router.get("/properties", response_model=list[PropertyOut])
def list_properties(
    search: Optional[str] = Query(default=None),
    property_type: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    q = db.query(Property)
    if search:
        like = f"%{search}%"
        q = q.filter((Property.name.ilike(like)) | (Property.location.ilike(like)))
    if property_type:
        q = q.filter(Property.property_type == property_type)
    return [_serialize_property(p, db) for p in q.order_by(Property.id.asc()).all()]


@router.get("/properties/{property_id}", response_model=PropertyOut)
def get_property(property_id: int, db: Session = Depends(get_db)):
    prop = db.query(Property).filter(Property.id == property_id).first()
    if not prop:
        raise HTTPException(status_code=404, detail="Property not found")
    return _serialize_property(prop, db)


@router.post("/properties", response_model=PropertyOut, status_code=status.HTTP_201_CREATED)
def create_property(
    payload: PropertyCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin")),
):
    prop = Property(
        name=payload.name.strip(),
        location=payload.location.strip(),
        description=payload.description.strip(),
        property_type=payload.property_type,
        amenities=json.dumps(payload.amenities),
        contact_email=payload.contact_email.strip(),
        contact_phone=payload.contact_phone.strip(),
        rating=payload.rating,
        image_url=payload.image_url.strip()
        or "https://images.unsplash.com/photo-1566073771259-6a8506099945?w=800&auto=format&fit=crop",
    )
    db.add(prop)
    db.flush()
    log_audit(db, current_user, "PROPERTY_CREATED", "property", str(prop.id), prop.name)
    db.commit()
    db.refresh(prop)
    return _serialize_property(prop, db)


@router.put("/properties/{property_id}", response_model=PropertyOut)
def update_property(
    property_id: int,
    payload: PropertyUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin")),
):
    prop = db.query(Property).filter(Property.id == property_id).first()
    if not prop:
        raise HTTPException(status_code=404, detail="Property not found")
    data = payload.model_dump(exclude_unset=True)
    if "amenities" in data and data["amenities"] is not None:
        data["amenities"] = json.dumps(data["amenities"])
    for key, val in data.items():
        setattr(prop, key, val)
    log_audit(db, current_user, "PROPERTY_UPDATED", "property", str(prop.id), prop.name)
    db.commit()
    db.refresh(prop)
    return _serialize_property(prop, db)


@router.delete("/properties/{property_id}")
def delete_property(
    property_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin")),
):
    prop = db.query(Property).filter(Property.id == property_id).first()
    if not prop:
        raise HTTPException(status_code=404, detail="Property not found")
    name = prop.name
    db.delete(prop)
    log_audit(db, current_user, "PROPERTY_DELETED", "property", str(property_id), name)
    db.commit()
    return {"message": f"Property '{name}' deleted"}


# ---- Rooms ----
@router.get("/rooms", response_model=list[RoomOut])
def list_rooms(
    property_id: Optional[int] = Query(default=None),
    room_type: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    search: Optional[str] = Query(default=None),
    min_occupancy: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
):
    q = db.query(Room)
    if property_id:
        q = q.filter(Room.property_id == property_id)
    if room_type:
        q = q.filter(Room.room_type == room_type)
    if status_filter:
        q = q.filter(Room.status == status_filter)
    if min_occupancy:
        q = q.filter(Room.max_occupancy >= min_occupancy)
    if search:
        like = f"%{search}%"
        q = q.filter((Room.room_number.ilike(like)) | (Room.room_type.ilike(like)) | (Room.description.ilike(like)))
    return [_serialize_room(r) for r in q.order_by(Room.property_id.asc(), Room.room_number.asc()).all()]


@router.post("/rooms", response_model=RoomOut, status_code=status.HTTP_201_CREATED)
def create_room(
    payload: RoomCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin")),
):
    prop = db.query(Property).filter(Property.id == payload.property_id).first()
    if not prop:
        raise HTTPException(status_code=404, detail="Property not found")
    if payload.status not in VALID_ROOM_STATUSES:
        raise HTTPException(status_code=400, detail=f"Invalid room status. Must be one of {sorted(VALID_ROOM_STATUSES)}")
    duplicate = (
        db.query(Room)
        .filter(Room.property_id == payload.property_id, Room.room_number == payload.room_number.strip())
        .first()
    )
    if duplicate:
        raise HTTPException(status_code=400, detail="Room number already exists for this property")

    min_p = payload.min_price if payload.min_price is not None else round(payload.base_price * 0.75, 2)
    max_p = payload.max_price if payload.max_price is not None else round(payload.base_price * 1.6, 2)
    if min_p > max_p:
        raise HTTPException(status_code=400, detail="Minimum price cannot exceed maximum price")

    room = Room(
        property_id=payload.property_id,
        room_number=payload.room_number.strip(),
        room_type=payload.room_type,
        base_price=payload.base_price,
        current_price=payload.current_price if payload.current_price is not None else payload.base_price,
        min_price=min_p,
        max_price=max_p,
        max_occupancy=payload.max_occupancy,
        amenities=json.dumps(payload.amenities),
        status=payload.status,
        description=payload.description.strip(),
        floor=payload.floor,
    )
    db.add(room)
    db.flush()
    log_audit(db, current_user, "ROOM_CREATED", "room", str(room.id), f"{prop.name} #{room.room_number}")
    db.commit()
    db.refresh(room)
    return _serialize_room(room)


@router.put("/rooms/{room_id}", response_model=RoomOut)
def update_room(
    room_id: int,
    payload: RoomUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "staff")),
):
    room = db.query(Room).filter(Room.id == room_id).first()
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
    data = payload.model_dump(exclude_unset=True)
    # Staff can only change status or notes/description, not pricing
    if current_user.role == "staff":
        allowed = {"status", "description"}
        data = {k: v for k, v in data.items() if k in allowed}
    if "status" in data and data["status"] not in VALID_ROOM_STATUSES:
        raise HTTPException(status_code=400, detail="Invalid room status")
    if "amenities" in data and data["amenities"] is not None:
        data["amenities"] = json.dumps(data["amenities"])
    for key, val in data.items():
        setattr(room, key, val)
    if room.min_price > room.max_price:
        raise HTTPException(status_code=400, detail="Minimum price cannot exceed maximum price")
    log_audit(db, current_user, "ROOM_UPDATED", "room", str(room.id), f"Room #{room.room_number} status={room.status}")
    db.commit()
    db.refresh(room)
    return _serialize_room(room)


@router.patch("/rooms/{room_id}/status", response_model=RoomOut)
def update_room_status(
    room_id: int,
    payload: RoomStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "staff")),
):
    if payload.status not in VALID_ROOM_STATUSES:
        raise HTTPException(status_code=400, detail="Invalid room status")
    room = db.query(Room).filter(Room.id == room_id).first()
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
    old_status = room.status
    room.status = payload.status
    log_audit(db, current_user, "ROOM_STATUS_CHANGED", "room", str(room.id), f"{old_status} -> {payload.status}")
    db.commit()
    db.refresh(room)
    return _serialize_room(room)


@router.delete("/rooms/{room_id}")
def delete_room(
    room_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin")),
):
    room = db.query(Room).filter(Room.id == room_id).first()
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
    db.delete(room)
    log_audit(db, current_user, "ROOM_DELETED", "room", str(room_id), f"Room #{room.room_number}")
    db.commit()
    return {"message": f"Room #{room.room_number} deleted"}


# ---- Housekeeping Tasks ----
@router.get("/housekeeping")
def list_housekeeping(
    property_id: Optional[int] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin", "staff")),
):
    q = db.query(HousekeepingTask)
    if property_id:
        q = q.filter(HousekeepingTask.property_id == property_id)
    if status_filter:
        q = q.filter(HousekeepingTask.status == status_filter)
    tasks = q.order_by(HousekeepingTask.created_at.desc()).all()
    return [
        {
            "id": t.id,
            "property_id": t.property_id,
            "property_name": t.property.name if t.property else "",
            "room_id": t.room_id,
            "room_number": t.room.room_number if t.room else "",
            "room_status": t.room.status if t.room else "",
            "task_type": t.task_type,
            "assigned_to": t.assigned_to,
            "status": t.status,
            "priority": t.priority,
            "notes": t.notes,
            "scheduled_for": t.scheduled_for.isoformat() if t.scheduled_for else None,
            "created_at": t.created_at.isoformat(),
        }
        for t in tasks
    ]


@router.post("/housekeeping", status_code=status.HTTP_201_CREATED)
def create_housekeeping(
    payload: HousekeepingCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "staff")),
):
    room = db.query(Room).filter(Room.id == payload.room_id).first()
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
    task = HousekeepingTask(
        property_id=payload.property_id,
        room_id=payload.room_id,
        task_type=payload.task_type,
        assigned_to=payload.assigned_to,
        priority=payload.priority,
        notes=payload.notes,
        scheduled_for=payload.scheduled_for or date.today(),
    )
    if payload.task_type == "Maintenance":
        room.status = "Maintenance"
    elif payload.task_type in ("Turnover Cleaning", "Deep Clean"):
        room.status = "Cleaning"
    db.add(task)
    db.flush()
    log_audit(db, current_user, "HOUSEKEEPING_CREATED", "housekeeping", str(task.id), f"{task.task_type} Room #{room.room_number}")
    db.commit()
    db.refresh(task)
    return {"id": task.id, "status": task.status, "message": "Task created"}


@router.patch("/housekeeping/{task_id}")
def update_housekeeping(
    task_id: int,
    payload: HousekeepingUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "staff")),
):
    task = db.query(HousekeepingTask).filter(HousekeepingTask.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if payload.status is not None:
        task.status = payload.status
        if payload.status == "Completed" and task.room and task.room.status in ("Cleaning", "Maintenance"):
            task.room.status = "Available"
    if payload.assigned_to is not None:
        task.assigned_to = payload.assigned_to
    if payload.priority is not None:
        task.priority = payload.priority
    if payload.notes is not None:
        task.notes = payload.notes
    db.commit()
    return {"id": task.id, "status": task.status}
