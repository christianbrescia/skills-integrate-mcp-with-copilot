import sys

from fastapi.testclient import TestClient

sys.path.append("src")

from app import app


client = TestClient(app)


def test_admin_login_accepts_valid_teacher_credentials():
    response = client.post("/admin/login", json={"username": "teacher@mergington.edu", "password": "password123"})

    assert response.status_code == 200
    assert response.json()["is_admin"] is True
    assert response.json()["username"] == "teacher@mergington.edu"


def test_admin_login_rejects_invalid_credentials():
    response = client.post("/admin/login", json={"username": "teacher@mergington.edu", "password": "wrong-password"})

    assert response.status_code == 401
