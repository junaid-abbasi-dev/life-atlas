from flask import Flask, jsonify, request
from flask_sqlalchemy import SQLAlchemy
from flask_cors import CORS
from sqlalchemy import text

app = Flask(__name__)
CORS(app)
app.config["SQLALCHEMY_DATABASE_URI"] = "sqlite:///lifeatlas.db"
db = SQLAlchemy(app)

class Person(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String, nullable=False)
    image_url = db.Column(db.String)

class Note(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    body = db.Column(db.String, nullable=False)
    person_id = db.Column(db.Integer, db.ForeignKey("person.id"), nullable=False)


def person_json(person):
    return {
        "id": person.id,
        "title": person.title,
        "image_url": person.image_url or "",
    }

with app.app_context():
    db.create_all()
    columns = [row[1] for row in db.session.execute(text("PRAGMA table_info(person)"))]
    if "image_url" not in columns:
        db.session.execute(text("ALTER TABLE person ADD COLUMN image_url VARCHAR"))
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