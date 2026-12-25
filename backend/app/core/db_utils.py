from sqlalchemy.orm import Session


def commit(db: Session) -> None:
    """Commit a transaction and flag the session so realtime events can be flushed."""
    db.commit()
    db.info["committed"] = True
