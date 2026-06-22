"""Pytest fixtures for ProctorLens tests."""
import os
import pytest
import requests

BASE = os.environ.get("REACT_APP_BACKEND_URL", "http://localhost:8000").rstrip("/")


@pytest.fixture(scope="session", autouse=True)
def seed_test_accounts():
    """Seed test database with default accounts before running tests."""
    print(f"\n=== SEEDING TEST ACCOUNTS at {BASE} ===")
    accounts = [
        {"email": "teacher@proctorlens.com", "password": "Teacher@123", "name": "Teacher", "role": "teacher"},
        {"email": "student@proctorlens.com", "password": "Student@123", "name": "Student", "role": "student"},
    ]
    
    for account in accounts:
        try:
            r = requests.post(
                f"{BASE}/api/auth/register",
                json=account,
                headers={"Content-Type": "application/json"},
                timeout=5
            )
            if r.status_code == 200:
                print(f"✓ Seeded {account['email']}")
            elif r.status_code == 409:
                print(f"⊙ Already exists: {account['email']}")
            else:
                print(f"✗ Failed to seed {account['email']}: {r.status_code} {r.text}")
        except Exception as e:
            print(f"✗ Error seeding {account['email']}: {e}")
