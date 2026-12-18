"""Institution-scoped polls and opt-in recommendations among mutual matches."""
from hashlib import sha256
from itertools import combinations

from sqlalchemy import select
from sqlalchemy.orm import selectinload, undefer

from cohab.models import User, UserBlock, MatchScore
from cohab.services.matching.candidate import Candidate
from cohab.services.matching.eligibility import passes_hard_constraints

CLUBS = {
    "study": ("Study circle", "When do you prefer studying together?",
              ["Before lectures", "After lectures", "Weekend mornings"]),
    "kitchen": ("Campus kitchen", "Which activity should we plan?",
                ["Recipe swap", "Weekly meal prep", "Campus potluck"]),
    "housing": ("House hunting", "Which topic should we cover next?",
                ["Rent and bills", "Viewing checklist", "Commuting to campus"]),
}
OPEN = ("mutual", "chatting", "contact_shared")


def connections(db, user):
    return {row.user_id_b if row.user_id_a == user.id else row.user_id_a: row.id
            for row in db.scalars(select(MatchScore).where(
                (MatchScore.user_id_a == user.id) | (MatchScore.user_id_b == user.id),
                MatchScore.state.in_((*OPEN, "cohabiting"))))}


def group_suggestions(db, user, members, threads):
    """Each pair must already be mutual and still meet every hard constraint."""
    if not (user.campus or {}).get("groups") or not user.preference_profile:
        return []

    eligible = {user.id: user}
    for person in members:
        if person.id in threads and (person.campus or {}).get("groups") and person.preference_profile:
            eligible[person.id] = person
    if len(eligible) < 3:
        return []
    people = {uid: Candidate.from_orm(u, u.preference_profile, u.listing)
              for uid, u in eligible.items()
              if u.seeker_type == "needs_place" or (u.listing and u.listing.available)}
    if user.id not in people:
        return []
    blocked = {frozenset(pair) for pair in db.execute(
        select(UserBlock.blocker_id, UserBlock.blocked_id).where(
            UserBlock.blocker_id.in_(people), UserBlock.blocked_id.in_(people)))}
    scores = {}
    for a, b, score in db.execute(select(
            MatchScore.user_id_a, MatchScore.user_id_b, MatchScore.combined_score
    ).where(MatchScore.user_id_a.in_(people), MatchScore.user_id_b.in_(people),
            MatchScore.state.in_(OPEN))):
        if passes_hard_constraints(people[a], people[b], blocked)[0]:
            scores[frozenset((a, b))] = score
    # Use the closest mutual contacts to keep the pilot search bounded.
    peers = sorted((uid for uid in people if uid != user.id and frozenset((user.id, uid)) in scores),
                   key=lambda uid: (-scores[frozenset((user.id, uid))], uid))[:20]
    found = []
    for size in (3, 4):
        for others in combinations(peers, size - 1):
            ids = (user.id, *others)
            edges = [scores.get(frozenset(pair)) for pair in combinations(ids, 2)]
            if None in edges:
                continue
            key = sha256(b"".join(uid.bytes for uid in sorted(ids))).hexdigest()
            accepted = [uid for uid in ids if (eligible[uid].campus or {}).get("choice") == key]
            found.append(dict(
                key=key, size=size, fit=round(100 * min(edges)),
                minimum=max(people[uid].budget_min for uid in ids),
                maximum=min(people[uid].budget_max for uid in ids),
                peers=[dict(name=eligible[uid].full_name, thread=threads[uid]) for uid in others],
                chosen=user.id in accepted, votes=len(accepted),
            ))
    return sorted(found, key=lambda g: (not g["chosen"], -g["votes"], -g["fit"], g["key"]))


def dashboard(db, user):
    hidden = select(UserBlock.id).where(
        ((UserBlock.blocker_id == user.id) & (UserBlock.blocked_id == User.id))
        | ((UserBlock.blocked_id == user.id) & (UserBlock.blocker_id == User.id))).exists()
    members = list(db.scalars(select(User).where(
        User.institution_id == user.institution_id, User.account_status == "active",
        User.verification_status == "verified", User.campus.is_not(None), ~hidden,
    ).options(undefer(User.campus), selectinload(User.preference_profile),
              selectinload(User.attribute_weights), selectinload(User.listing))))
    threads = connections(db, user)
    state = user.campus or {}
    clubs = []
    for key, (name, question, options) in CLUBS.items():
        joined = key in state
        roster = [m for m in members if key in (m.campus or {})]
        clubs.append(dict(
            key=key, name=name, question=question, options=options, joined=joined,
            count=len(roster), vote=state.get(key),
            totals=[sum(m.campus[key] == i for m in roster) for i in range(len(options))] if joined else [],
            friends=[dict(name=m.full_name, thread=threads[m.id])
                     for m in roster if m.id in threads] if joined else [],
        ))
    suggestions = group_suggestions(db, user, members, threads)
    visible = [g for size in (3, 4) for g in [s for s in suggestions if s["size"] == size][:5]]
    visible.extend(g for g in suggestions if g["votes"] and g not in visible)
    return dict(institution=user.institution.name, clubs=clubs, groups=bool(state.get("groups")),
                suggestions=visible, selected=bool(state.get("choice")))
