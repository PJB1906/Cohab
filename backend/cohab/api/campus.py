from typing import Literal
from uuid import UUID

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select

from cohab.api.member import DB, Member, pair
from cohab.models import User
from cohab.services.campus import CLUBS, dashboard
from cohab.services.household import board, change_board

router = APIRouter(tags=["campus"])


@router.get("/campus")
def get_campus(db: DB, user: Member):
    return dashboard(db, user)


class CampusAction(BaseModel):
    action: Literal["join", "leave", "vote", "enable", "disable", "choose", "withdraw"]
    key: str = Field(default="", max_length=64)
    vote: int | None = Field(default=None, ge=0, le=2)


@router.put("/campus")
def change_campus(body: CampusAction, db: DB, user: Member):
    db.execute(select(User.id).where(User.id == user.id).with_for_update())
    state = dict(user.campus or {})
    key, action = body.key, body.action
    if action == "join" and key in CLUBS:
        state.setdefault(key, None)
    elif action == "leave" and key in CLUBS:
        state.pop(key, None)
    elif action == "vote" and key in CLUBS and key in state:
        state[key] = body.vote
    elif action == "enable":
        state["groups"] = True
    elif action in ("withdraw", "disable"):
        state.pop("choice", None)
        if action == "disable":
            state.pop("groups", None)
    elif action == "choose" and any(g["key"] == key for g in dashboard(db, user)["suggestions"]):
        state["choice"] = key
    else:
        raise HTTPException(409, "This option is no longer available.")
    user.campus = state
    db.commit()
    return dashboard(db, user)


class HomeAction(BaseModel):
    action: Literal["claim", "finish", "expense", "settle", "reopen", "remove"]
    name: str = Field(default="", max_length=40)
    amount: int | None = Field(default=None, gt=0, le=10000000, strict=True)
    entry: UUID | None = None


def home(db, user, mid, lock=False):
    row, _ = pair(db, user, mid, chat=True, lock=lock)
    if row.state != "cohabiting":
        raise HTTPException(403, "Confirm move-in first.")
    return row


@router.get("/member/{mid}/home")
def read_home(mid: UUID, db: DB, user: Member):
    return board(home(db, user, mid), user)


@router.put("/member/{mid}/home")
def update_home(mid: UUID, body: HomeAction, db: DB, user: Member):
    row = home(db, user, mid, lock=True)
    try:
        change_board(row, user, body.action, body.name, body.amount, body.entry)
    except ValueError as exc:
        raise HTTPException(409, str(exc))
    db.commit()
    return board(row, user)
