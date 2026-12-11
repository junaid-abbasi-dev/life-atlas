from flask import Flask, jsonify, request
from flask_sqlalchemy import SQLAlchemy
from flask_cors import CORS
from urllib import request as urlrequest, error
from werkzeug.security import check_password_hash, generate_password_hash
from datetime import datetime, timedelta, timezone
from sqlalchemy import inspect, text
import jwt
import json
import os

app = Flask(__name__)
CORS(app)

database_url = os.environ.get("DATABASE_URL", "sqlite:///lifeatlas.db")
if database_url.startswith("postgres://"):
    database_url = "postgresql+psycopg://" + database_url[len("postgres://"):]
app.config["SQLALCHEMY_DATABASE_URI"] = database_url

db = SQLAlchemy(app)

class Person(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String, nullable=False)
    image_url = db.Column(db.String)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"))

class Note(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    body = db.Column(db.String, nullable=False)
    person_id = db.Column(db.Integer, db.ForeignKey("person.id"), nullable=False)

class User(db.Model):
    __tablename__ = "users"
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String, unique=True, nullable=False)
    password_hash = db.Column(db.String, nullable=False)


def person_json(person):
    return {
        "id": person.id,
        "title": person.title,
        "image_url": person.image_url or "",
    }
with app.app_context():
    db.create_all()
    columns = [column["name"] for column in inspect(db.engine).get_columns("person")]
    if "image_url" not in columns:
        db.session.execute(text("ALTER TABLE person ADD COLUMN image_url VARCHAR"))
        db.session.commit()
    if "user_id" not in columns:
        db.session.execute(text("ALTER TABLE person ADD COLUMN user_id INTEGER"))
        db.session.commit()

@app.get("/people")
def people():
    rows = Person.query.all()
    return jsonify([person_json(person) for person in rows])

@app.post("/people")
def add_person():
    data = request.get_json()
    person = Person(title=data["title"], image_url=data.get("image_url") or None)
    db.session.add(person)
    db.session.commit()
    return jsonify(person_json(person)), 201

@app.patch("/people/<int:person_id>")
def update_person(person_id):
    person = Person.query.get(person_id)
    if person is None:
        return jsonify({"error": "Person not found"}), 404
    data = request.get_json()
    if data.get("title"):
        person.title = data["title"]
    if data.get("image_url"):
        person.image_url = data["image_url"]
    db.session.commit()
    return jsonify(person_json(person))

@app.delete("/people/<int:person_id>")
def delete_person(person_id):
    person = Person.query.get(person_id)
    if person is None:
        return jsonify({"error": "Person not found"}), 404

    Note.query.filter_by(person_id=person.id).delete()

    db.session.delete(person)
    db.session.commit()
    return jsonify({"deleted": person_id})

@app.post("/people/<int:person_id>/notes")
def add_note(person_id):
    person = Person.query.get(person_id)
    if person is None:
        return jsonify({"error": "Person not found"}), 404
    data = request.get_json()
    note = Note(body=data["body"], person_id=person.id)
    db.session.add(note)
    db.session.commit()
    return jsonify({
        "id": note.id,
        "body": note.body,
        "person_id": note.person_id,
    }), 201

@app.get("/people/<int:person_id>/notes")
def get_notes(person_id):
    rows = Note.query.filter_by(person_id=person_id).all()
    return jsonify([
        {"id": note.id, "body": note.body, "person_id": note.person_id}
        for note in rows
    ])

@app.patch("/notes/<int:note_id>")
def update_note(note_id):
    note = Note.query.get(note_id)
    if note is None:
        return jsonify({"error": "Note not found"}), 404
    data = request.get_json()
    note.body = data["body"]
    db.session.commit()
    return jsonify({
        "id": note.id,
        "body": note.body,
        "person_id": note.person_id,
    })

@app.delete("/notes/<int:note_id>")
def delete_note(note_id):
    note = Note.query.get(note_id)
    if note is None:
        return jsonify({"error": "Note not found"}), 404
    db.session.delete(note)
    db.session.commit()
    return jsonify({"deleted": note_id})

@app.post("/api/ask")
def ask():
    data = request.get_json()
    question = data["question"]
    article = data["article"]
    key = os.environ.get("GEMINI_API_KEY")
    if not key:
        return jsonify({"answer": "The answer service is busy. Try again in a moment."})

    payload = {
        "systemInstruction": {
            "parts": [{
                "text": "Answer only from the article. If the article does not say it, reply exactly: I couldn't find that in the article. Use one or two short sentences."
            }]
        },
        "contents": [{
            "role": "user",
            "parts": [{"text": article + "\n\nQuestion: " + question}],
        }],
    }
    req = urlrequest.Request(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent",
        data=json.dumps(payload).encode(),
        headers={
            "Content-Type": "application/json",
            "x-goog-api-key": key,
        },
    )
    try:
        with urlrequest.urlopen(req) as response:
            data = json.loads(response.read().decode())
    except error.HTTPError:
        return jsonify({"answer": "The answer service is busy. Try again in a moment."})

    parts = data["candidates"][0]["content"]["parts"]
    answer = "".join(
        part["text"] for part in parts if part.get("text") and not part.get("thought")
    )
    return jsonify({"answer": answer})

@app.post("/signup")
def signup():
    data = request.get_json() or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    if not email or not password:
        return jsonify({"error": "Email and password are required"}), 400
    if User.query.filter_by(email=email).first():
        return jsonify({"error": "An account with that email already exists"}), 400
    user = User(email=email, password_hash=generate_password_hash(password))
    db.session.add(user)
    db.session.commit()
    return jsonify({"id": user.id, "email": user.email}), 201

@app.post("/login")
def login():
    data = request.get_json() or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    user = User.query.filter_by(email=email).first() if email and password else None
    if user is None or not check_password_hash(user.password_hash, password):
        return jsonify({"error": "Email or password is wrong"}), 401
    secret = os.environ.get("JWT_SECRET")
    if not secret:
        return jsonify({"error": "Sign-in is not configured"}), 500
    token = jwt.encode(
        {
            "sub": str(user.id),
            "exp": datetime.now(timezone.utc) + timedelta(days=7),
        },
        secret,
        algorithm="HS256",
    )
    return jsonify({"token": token, "id": user.id, "email": user.email})