from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from ..auth import (
    create_access_token,
    get_current_user,
    hash_password,
    log_audit,
    require_roles,
    verify_password,
)
from ..database import get_db
from ..models import AuditLog, Guest, Notification, User
from ..schemas import TokenResponse, UserCreate, UserLogin, UserOut, UserUpdate

router = APIRouter(prefix="/api", tags=["Auth & Users"])


@router.post("/auth/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: UserCreate, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == payload.email.lower()).first()
    if existing:
        raise HTTPException(status_code=400, detail="An account with this email already exists")

    # Self-registration defaults safely to 'guest' unless explicitly seeded
    safe_role = payload.role if payload.role in ("guest", "staff", "admin") else "guest"
    if safe_role != "guest":
        # Prevent privilege escalation on public registration
        safe_role = "guest"

    user = User(
        email=payload.email.lower(),
        full_name=payload.full_name.strip(),
        hashed_password=hash_password(payload.password),
        role=safe_role,
        phone=payload.phone.strip(),
    )
    db.add(user)
    db.flush()

    # Auto-create linked guest profile
    guest = Guest(
        user_id=user.id,
        full_name=user.full_name,
        email=user.email,
        phone=user.phone,
        loyalty_tier="Bronze",
        loyalty_points=100,
        segment="Leisure",
    )
    db.add(guest)
    db.add(
        Notification(
            user_id=user.id,
            title="Welcome to Nexgile-TravAI",
            message="Your traveler account is ready. Browse rooms or ask AI Concierge for a custom itinerary.",
            category="Welcome",
        )
    )
    log_audit(db, user, "USER_REGISTERED", "user", str(user.id), f"Registered as {user.role}")
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, user.email, user.role)
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


@router.post("/auth/login", response_model=TokenResponse)
def login(payload: UserLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is disabled")

    log_audit(db, user, "USER_LOGIN", "user", str(user.id), "JWT login successful")
    db.commit()
    token = create_access_token(user.id, user.email, user.role)
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


@router.get("/auth/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    return UserOut.model_validate(current_user)


@router.get("/users", response_model=list[UserOut])
def list_users(
    role: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin")),
):
    q = db.query(User)
    if role:
        q = q.filter(User.role == role)
    return [UserOut.model_validate(u) for u in q.order_by(User.created_at.desc()).all()]


@router.patch("/users/{user_id}", response_model=UserOut)
def update_user(
    user_id: int,
    payload: UserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin")),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if payload.full_name is not None:
        user.full_name = payload.full_name.strip()
    if payload.phone is not None:
        user.phone = payload.phone.strip()
    if payload.role is not None and payload.role in ("admin", "staff", "guest"):
        user.role = payload.role
    if payload.is_active is not None:
        user.is_active = payload.is_active
    log_audit(db, current_user, "USER_UPDATED", "user", str(user.id), f"Role={user.role}, Active={user.is_active}")
    db.commit()
    db.refresh(user)
    return UserOut.model_validate(user)


@router.get("/notifications")
def list_notifications(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    items = (
        db.query(Notification)
        .filter((Notification.user_id == current_user.id) | (Notification.user_id == None))
        .order_by(Notification.created_at.desc())
        .limit(20)
        .all()
    )
    return [
        {
            "id": n.id,
            "title": n.title,
            "message": n.message,
            "category": n.category,
            "is_read": n.is_read,
            "created_at": n.created_at.isoformat(),
        }
        for n in items
    ]


@router.post("/notifications/{notif_id}/read")
def mark_notification_read(
    notif_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    n = db.query(Notification).filter(Notification.id == notif_id).first()
    if not n:
        raise HTTPException(status_code=404, detail="Notification not found")
    n.is_read = True
    db.commit()
    return {"status": "ok"}


@router.get("/audit-logs")
def list_audit_logs(
    limit: int = Query(default=50, le=200),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin", "staff")),
):
    logs = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit).all()
    return [
        {
            "id": l.id,
            "user_email": l.user_email,
            "action": l.action,
            "entity_type": l.entity_type,
            "entity_id": l.entity_id,
            "details": l.details,
            "created_at": l.created_at.isoformat(),
        }
        for l in logs
    ]
