import argparse
import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sqlalchemy import select

from config import get_settings
from core.security import hash_password
from db.base import create_engine, create_session_factory
from db.models import Recruiter



async def main(email: str, password: str, full_name: str) -> None:
    settings = get_settings()
    engine = create_engine(settings)
    session_factory = create_session_factory(engine)
    async with session_factory() as session:
        existing = await session.scalar(
            select(Recruiter).where(Recruiter.email == email.lower())
        )
        if existing:
            print(f"recruiter {email} already exists")
            return
        recruiter = Recruiter(
            email=email.lower(),
            full_name=full_name,
            password_hash=hash_password(password, settings.password_hash_iterations),
        )
        session.add(recruiter)
        await session.commit()
        print(f"created recruiter {email}")
    await engine.dispose()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Create a recruiter account")
    parser.add_argument("--email", required=True)
    parser.add_argument("--password", required=True)
    parser.add_argument("--full-name", default="Recruiter")
    args = parser.parse_args()
    asyncio.run(main(args.email, args.password, args.full_name))
