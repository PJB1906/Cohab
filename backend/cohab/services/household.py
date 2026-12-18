"""Two-person home board, stored in a locked thread plan."""
from datetime import datetime, timezone
from uuid import uuid4

CHORES = ("Kitchen", "Bathroom", "Rubbish", "Floors", "Groceries")
CATEGORIES = ("Rent", "Electricity", "Water", "Internet", "Groceries", "Maintenance")


def board(row, user):
    side = "a" if row.user_id_a == user.id else "b"
    home = (row.plan or {}).get("home", {})
    chores = home.get("chores", {})
    expenses = home.get("expenses", [])
    # Amounts are whole rupees. An odd bill splits into half rupees exactly.
    balance = sum(item["amount"] * (1 if item["payer"] == side else -1)
                  for item in expenses if not item["settled"]) / 2
    return dict(
        chores=[dict(name=name, mine=chores.get(name) == side, taken=name in chores) for name in CHORES],
        categories=CATEGORIES, balance=balance,
        expenses=[dict(id=e["id"], category=e["category"], amount=e["amount"],
                       date=e["date"], mine=e["payer"] == side, settled=e["settled"])
                  for e in reversed(expenses)],
    )


def change_board(row, user, action, name, amount, entry):
    side = "a" if row.user_id_a == user.id else "b"
    home = dict((row.plan or {}).get("home", {}))
    chores = dict(home.get("chores", {}))
    expenses = list(home.get("expenses", []))
    if action == "claim" and name in CHORES and name not in chores:
        chores[name] = side
    elif action == "finish" and chores.get(name) == side:
        del chores[name]
    elif action == "expense" and name in CATEGORIES and amount:
        if len(expenses) >= 100:
            raise ValueError("Remove an old expense before adding another.")
        expenses.append(dict(id=str(uuid4()), category=name, amount=amount, payer=side,
                             date=datetime.now(timezone.utc).date().isoformat(), settled=False))
    elif action in ("settle", "remove", "reopen"):
        item = next((e for e in expenses if e["id"] == str(entry) and e["payer"] == side), None)
        if not item:
            raise ValueError("Only the person who added this entry can change it.")
        expenses = [e if e is not item else dict(e, settled=action == "settle")
                    for e in expenses if action != "remove" or e is not item]
    else:
        raise ValueError("This item has changed. Refresh and try again.")
    row.plan = {**(row.plan or {}), "home": dict(chores=chores, expenses=expenses)}
