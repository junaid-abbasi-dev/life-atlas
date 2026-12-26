from flask import Flask, jsonify, request
from flask_sqlalchemy import SQLAlchemy
from flask_cors import CORS
from urllib import request as urlrequest, error
from werkzeug.security import check_password_hash, generate_password_hash
from datetime import datetime, timedelta, timezone
from sqlalchemy import inspect, text
from email.message import EmailMessage
from collections import defaultdict, deque
import hashlib
import jwt
import json
import os
import re
import secrets
import smtplib
import ssl
import time
from dotenv import load_dotenv

load_dotenv(override=False)

app = Flask(__name__)
CORS(app, origins=[
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "https://junaid-abbasi-dev.github.io",
])

def normalize_database_url(url):
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url[len("postgres://"):]
    if url.startswith("postgresql://"):
        return "postgresql+psycopg://" + url[len("postgresql://"):]
    return url

database_url = normalize_database_url(os.environ.get("DATABASE_URL", "sqlite:///lifeatlas.db"))
app.config["SQLALCHEMY_DATABASE_URI"] = database_url
app.config["SQLALCHEMY_ENGINE_OPTIONS"] = {"pool_pre_ping": True}

db = SQLAlchemy(app)

USERNAME_RE = re.compile(r"^[A-Za-z0-9_]{3,24}$")
PASSWORD_MIN = 8
PASSWORD_MAX = 128
login_hits = defaultdict(deque)
signup_hits = defaultdict(deque)

class Person(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String, nullable=False)
    image_url = db.Column(db.String)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"))

class Note(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    body = db.Column(db.String, nullable=False)
    person_id = db.Column(db.Integer, db.ForeignKey("person.id"), nullable=False)

class ChatMessage(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    person_id = db.Column(db.Integer, db.ForeignKey("person.id"), nullable=False)
    role = db.Column(db.String, nullable=False)
    body = db.Column(db.String, nullable=False)
    source = db.Column(db.String)
    quote = db.Column(db.String)

class User(db.Model):
    __tablename__ = "users"
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String, unique=True, nullable=False)
    username = db.Column(db.String, unique=True, nullable=False)
    password_hash = db.Column(db.String, nullable=False)
    token_version = db.Column(db.Integer, nullable=False, default=0)

class ResetToken(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    token_hash = db.Column(db.String, unique=True, nullable=False)
    expires_at = db.Column(db.DateTime, nullable=False)


def person_json(person):
    return {
        "id": person.id,
        "title": person.title,
        "image_url": person.image_url or "",
        "note_count": Note.query.filter_by(person_id=person.id).count(),
    }

def normalize_title(title):
    return (title or "").replace("_", " ").strip().lower()

def find_saved_person(user, title):
    wanted = normalize_title(title)
    if not wanted:
        return None
    for person in Person.query.filter_by(user_id=user.id).all():
        if normalize_title(person.title) == wanted:
            return person
    return None

def chat_json(message):
    return {
        "id": message.id,
        "from": message.role,
        "text": message.body,
        "source": message.source or "",
        "quote": message.quote or "",
    }

def parse_ask_answer(raw):
    text = (raw or "").strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text).strip()
    try:
        data = json.loads(text)
    except json.JSONDecodeError:
        data = None
    if isinstance(data, dict) and isinstance(data.get("answer"), str) and data["answer"].strip():
        return {
            "answer": data["answer"].strip(),
            "source": str(data.get("source") or "").strip()[:80],
            "quote": str(data.get("quote") or "").strip()[:280],
        }
    return {"answer": text, "source": "", "quote": ""}

def user_json(user):
    return {"id": user.id, "email": user.email, "username": user.username}

def add_column(table, column, definition):
    columns = [item["name"] for item in inspect(db.engine).get_columns(table)]
    if column not in columns:
        db.session.execute(text(f"ALTER TABLE {table} ADD COLUMN {column} {definition}"))
        db.session.commit()

def unique_username(base, user_id=None):
    cleaned = re.sub(r"[^A-Za-z0-9_]", "", base or "")[:24]
    if len(cleaned) < 3:
        cleaned = f"user{user_id or secrets.randbelow(900) + 100}"
    candidate = cleaned
    n = 1
    while True:
        existing = User.query.filter_by(username=candidate).first()
        if existing is None or existing.id == user_id:
            return candidate
        suffix = str(n)
        candidate = f"{cleaned[:24 - len(suffix)]}{suffix}"
        n += 1

with app.app_context():
    db.create_all()
    add_column("person", "image_url", "VARCHAR")
    add_column("person", "user_id", "INTEGER")
    add_column("users", "username", "VARCHAR")
    add_column("users", "token_version", "INTEGER DEFAULT 0")
    for user in User.query.all():
        if not user.username:
            user.username = unique_username(user.email.split("@")[0], user.id)
        if user.token_version is None:
            user.token_version = 0
    db.session.commit()
    db.session.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS ix_users_username ON users (username)"))
    db.session.commit()

def client_key():
    return request.remote_addr or "unknown"

def allow_hit(store, key, limit, window):
    now = time.time()
    hits = store[key]
    while hits and now - hits[0] > window:
        hits.popleft()
    if len(hits) >= limit:
        return False
    hits.append(now)
    return True

def password_error(password):
    if not isinstance(password, str) or len(password) < PASSWORD_MIN:
        return "Password must be at least 8 characters."
    if len(password) > PASSWORD_MAX:
        return "Password is too long."
    return ""

def make_token(user):
    secret = os.environ.get("JWT_SECRET")
    if not secret:
        return None
    return jwt.encode(
        {
            "sub": str(user.id),
            "ver": int(user.token_version or 0),
            "exp": datetime.now(timezone.utc) + timedelta(days=7),
        },
        secret,
        algorithm="HS256",
    )

def current_user():
    header = request.headers.get("Authorization", "")
    if not header.startswith("Bearer "):
        return None
    secret = os.environ.get("JWT_SECRET")
    if not secret:
        return None
    try:
        payload = jwt.decode(header[7:], secret, algorithms=["HS256"])
        user_id = int(payload.get("sub"))
        version = int(payload.get("ver") or 0)
    except (jwt.PyJWTError, TypeError, ValueError):
        return None
    user = User.query.get(user_id)
    if user is None or int(user.token_version or 0) != version:
        return None
    return user

def owned_person(user, person_id):
    person = Person.query.get(person_id)
    if person is None or person.user_id != user.id:
        return None
    return person

def note_json(note):
    return {"id": note.id, "body": note.body, "person_id": note.person_id}

def hash_token(token):
    return hashlib.sha256(token.encode()).hexdigest()

def frontend_url():
    return os.environ.get("FRONTEND_URL", "http://localhost:5173/life-atlas").rstrip("/")

def send_resend(to_address, subject, body, sender):
    payload = json.dumps({
        "from": sender,
        "to": [to_address],
        "subject": subject,
        "text": body,
    }).encode()
    request_obj = urlrequest.Request(
        "https://api.resend.com/emails",
        data=payload,
        method="POST",
        headers={
            "Authorization": f"Bearer {os.environ['RESEND_API_KEY'].strip()}",
            "Content-Type": "application/json",
            "User-Agent": "LifeAtlas/1.0",
        },
    )
    try:
        with urlrequest.urlopen(request_obj, timeout=15) as response:
            return 200 <= response.status < 300
    except error.HTTPError as exc:
        detail = exc.read().decode("utf-8", "replace")
        app.logger.warning("Resend refused the email (%s): %s", exc.code, detail)
        raise

def send_email(to_address, subject, body):
    sender = (os.environ.get("MAIL_FROM") or os.environ.get("MAIL_USERNAME") or "").strip()
    server_name = os.environ.get("MAIL_SERVER")
    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = sender or "LifeAtlas <noreply@lifeatlas.local>"
    message["To"] = to_address
    message.set_content(body)

    if os.environ.get("RESEND_API_KEY") and sender:
        return send_resend(to_address, subject, body, sender)

    if server_name and sender:
        port = int(os.environ.get("MAIL_PORT") or 587)
        username = os.environ.get("MAIL_USERNAME")
        password = os.environ.get("MAIL_PASSWORD")
        context = ssl.create_default_context()
        with smtplib.SMTP(server_name, port, timeout=8) as smtp:
            smtp.starttls(context=context)
            if username and password:
                smtp.login(username, password)
            smtp.send_message(message)
        return True

    outbox = os.path.join(app.instance_path, "outbox.log")
    os.makedirs(app.instance_path, exist_ok=True)
    with open(outbox, "a", encoding="utf-8") as handle:
        handle.write(f"To: {to_address}\nSubject: {subject}\n\n{body}\n---\n")
    return False

def send_welcome(user):
    body = (
        f"Hi {user.username},\n\n"
        "You signed up for LifeAtlas.\n"
        "You can save people and write notes on your account.\n\n"
        "If you did not create this account, you can ignore this email.\n"
    )
    try:
        return send_email(user.email, "You signed up for LifeAtlas", body)
    except (OSError, smtplib.SMTPException, error.URLError, error.HTTPError) as exc:
        app.logger.warning("Welcome email failed: %s", exc)
        return False

@app.get("/people")
def people():
    user = current_user()
    if user is None:
        return jsonify({"error": "Sign in required"}), 401
    rows = Person.query.filter_by(user_id=user.id).all()
    return jsonify([person_json(person) for person in rows])

@app.post("/people")
def add_person():
    user = current_user()
    if user is None:
        return jsonify({"error": "Sign in required"}), 401
    data = request.get_json() or {}
    title = (data.get("title") or "").strip()
    if not title:
        return jsonify({"error": "Title is required"}), 400
    existing = find_saved_person(user, title)
    if existing:
        if data.get("image_url") and not existing.image_url:
            existing.image_url = data.get("image_url")
            db.session.commit()
        return jsonify(person_json(existing)), 200
    person = Person(title=title, image_url=data.get("image_url") or None, user_id=user.id)
    db.session.add(person)
    db.session.commit()
    return jsonify(person_json(person)), 201

@app.patch("/people/<int:person_id>")
def update_person(person_id):
    user = current_user()
    if user is None:
        return jsonify({"error": "Sign in required"}), 401
    person = owned_person(user, person_id)
    if person is None:
        return jsonify({"error": "Person not found"}), 404
    data = request.get_json() or {}
    if data.get("title"):
        person.title = data["title"]
    if data.get("image_url"):
        person.image_url = data["image_url"]
    db.session.commit()
    return jsonify(person_json(person))

@app.delete("/people/<int:person_id>")
def delete_person(person_id):
    user = current_user()
    if user is None:
        return jsonify({"error": "Sign in required"}), 401
    person = owned_person(user, person_id)
    if person is None:
        return jsonify({"error": "Person not found"}), 404

    Note.query.filter_by(person_id=person.id).delete()
    ChatMessage.query.filter_by(person_id=person.id).delete()

    db.session.delete(person)
    db.session.commit()
    return jsonify({"deleted": person_id})

@app.post("/people/<int:person_id>/notes")
def add_note(person_id):
    user = current_user()
    if user is None:
        return jsonify({"error": "Sign in required"}), 401
    person = owned_person(user, person_id)
    if person is None:
        return jsonify({"error": "Person not found"}), 404
    data = request.get_json() or {}
    if not data.get("body"):
        return jsonify({"error": "Note is required"}), 400
    note = Note(body=data["body"], person_id=person.id)
    db.session.add(note)
    db.session.commit()
    return jsonify(note_json(note)), 201

@app.get("/people/<int:person_id>/notes")
def get_notes(person_id):
    user = current_user()
    if user is None:
        return jsonify({"error": "Sign in required"}), 401
    person = owned_person(user, person_id)
    if person is None:
        return jsonify({"error": "Person not found"}), 404
    rows = Note.query.filter_by(person_id=person.id).all()
    return jsonify([note_json(note) for note in rows])

@app.patch("/notes/<int:note_id>")
def update_note(note_id):
    user = current_user()
    if user is None:
        return jsonify({"error": "Sign in required"}), 401
    note = Note.query.get(note_id)
    if note is None or owned_person(user, note.person_id) is None:
        return jsonify({"error": "Note not found"}), 404
    data = request.get_json() or {}
    if not data.get("body"):
        return jsonify({"error": "Note is required"}), 400
    note.body = data["body"]
    db.session.commit()
    return jsonify(note_json(note))

@app.delete("/notes/<int:note_id>")
def delete_note(note_id):
    user = current_user()
    if user is None:
        return jsonify({"error": "Sign in required"}), 401
    note = Note.query.get(note_id)
    if note is None or owned_person(user, note.person_id) is None:
        return jsonify({"error": "Note not found"}), 404
    db.session.delete(note)
    db.session.commit()
    return jsonify({"deleted": note_id})

@app.get("/people/<int:person_id>/chat")
def get_chat(person_id):
    user = current_user()
    if user is None:
        return jsonify({"error": "Sign in required"}), 401
    person = owned_person(user, person_id)
    if person is None:
        return jsonify({"error": "Person not found"}), 404
    rows = ChatMessage.query.filter_by(person_id=person.id).order_by(ChatMessage.id).all()
    return jsonify([chat_json(row) for row in rows])

@app.put("/people/<int:person_id>/chat")
def save_chat(person_id):
    user = current_user()
    if user is None:
        return jsonify({"error": "Sign in required"}), 401
    person = owned_person(user, person_id)
    if person is None:
        return jsonify({"error": "Person not found"}), 404
    data = request.get_json() or {}
    messages = data.get("messages")
    if not isinstance(messages, list):
        return jsonify({"error": "Messages are required"}), 400
    ChatMessage.query.filter_by(person_id=person.id).delete()
    saved = []
    for item in messages[:40]:
        if not isinstance(item, dict):
            continue
        role = item.get("from")
        body = (item.get("text") or "").strip()
        if role not in ("you", "atlas") or not body:
            continue
        row = ChatMessage(
            person_id=person.id,
            role=role,
            body=body[:2000],
            source=(item.get("source") or "")[:80],
            quote=(item.get("quote") or "")[:280],
        )
        db.session.add(row)
        saved.append(row)
    db.session.commit()
    return jsonify([chat_json(row) for row in saved])

MAX_QUESTION_CHARS = 1000
MAX_TITLE_CHARS = 200
# A full Wikipedia extract makes the Gemini call hang. Keep a short passage.
MAX_ARTICLE_CHARS = 3000

@app.post("/api/ask")
def ask():
    data = request.get_json(silent=True) or {}
    question = data.get("question")
    article = data.get("article")
    title = data.get("title", "")
    if not isinstance(question, str) or not isinstance(article, str):
        return jsonify({"error": "Question and article must be text."}), 400
    if title is None:
        title = ""
    if not isinstance(title, str):
        return jsonify({"error": "Title must be text."}), 400
    question = question.strip()
    article = article.strip()
    title = title.strip().replace("_", " ")
    if not question:
        return jsonify({"error": "A question is required."}), 400
    if len(question) > MAX_QUESTION_CHARS:
        return jsonify({"error": "That question is too long."}), 400
    if len(title) > MAX_TITLE_CHARS:
        title = title[:MAX_TITLE_CHARS]
    if len(article) > MAX_ARTICLE_CHARS:
        article = article[:MAX_ARTICLE_CHARS]
    key = os.environ.get("GEMINI_API_KEY")
    if not key:
        return jsonify({"error": "The answer service is not configured. Set GEMINI_API_KEY on the server."}), 503

    person = title or "this person"
    payload = {
        "systemInstruction": {
            "parts": [{
                "text": (
                    f"You are answering questions about {person}. "
                    "Use the article first. "
                    "If the article does not cover the question, you may use well-known facts about this person. "
                    "If you go beyond the article, say so in one short sentence. "
                    "Stay on this person. Do not invent dates, quotes, or private details. "
                    "If you are not sure, say you are not sure. "
                    "Keep the answer to two or three short sentences. "
                    "Reply with JSON only, using this shape: "
                    '{"answer":"two or three short sentences","source":"Summary or the section name","quote":"one short sentence copied from the article"}. '
                    "If the article does not support a quote, use an empty quote."
                )
            }]
        },
        "contents": [{
            "role": "user",
            "parts": [{"text": f"Person: {person}\n\n{article}\n\nQuestion: {question}"}],
        }],
        "generationConfig": {
            "maxOutputTokens": 360,
            "temperature": 0.4,
        },
    }
    req = urlrequest.Request(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
        data=json.dumps(payload).encode(),
        headers={
            "Content-Type": "application/json",
            "x-goog-api-key": key,
        },
    )
    try:
        with urlrequest.urlopen(req, timeout=28) as response:
            data = json.loads(response.read().decode())
        parts = data["candidates"][0]["content"]["parts"]
        answer = "".join(
            part["text"] for part in parts if part.get("text") and not part.get("thought")
        ).strip()
        parsed = parse_ask_answer(answer)
    except error.HTTPError:
        return jsonify({"error": "The answer service could not answer that. Try again."}), 502
    except (error.URLError, TimeoutError, OSError):
        return jsonify({"error": "The answer service took too long. Try again."}), 504
    except (KeyError, IndexError, TypeError, json.JSONDecodeError):
        return jsonify({"error": "The answer service sent an unexpected response. Try again."}), 502
    if not parsed["answer"]:
        return jsonify({"error": "No answer came back. Try again."}), 502
    return jsonify(parsed)

@app.get("/health")
def health():
    return jsonify({"ok": True})

@app.post("/signup")
def signup():
    if not allow_hit(signup_hits, client_key(), 5, 600):
        return jsonify({"error": "Too many sign-up attempts. Try again later."}), 429
    data = request.get_json() or {}
    email = (data.get("email") or "").strip().lower()
    username = (data.get("username") or "").strip()
    password = data.get("password") or ""
    if not email or "@" not in email or not username or not password:
        return jsonify({"error": "Username, email, and password are required"}), 400
    if not USERNAME_RE.match(username):
        return jsonify({"error": "Username must be 3 to 24 letters, numbers, or underscores."}), 400
    problem = password_error(password)
    if problem:
        return jsonify({"error": problem}), 400
    if User.query.filter_by(username=username).first():
        return jsonify({"error": "That username is taken."}), 400
    if User.query.filter_by(email=email).first():
        return jsonify({"error": "Could not create the account."}), 400
    user = User(
        email=email,
        username=username,
        password_hash=generate_password_hash(password),
        token_version=0,
    )
    db.session.add(user)
    db.session.commit()
    emailed = send_welcome(user)
    return jsonify({**user_json(user), "emailed": emailed}), 201

@app.post("/login")
def login():
    if not allow_hit(login_hits, client_key(), 8, 60):
        return jsonify({"error": "Too many sign-in attempts. Try again later."}), 429
    data = request.get_json() or {}
    login_id = (data.get("login") or data.get("email") or "").strip()
    password = data.get("password") or ""
    user = None
    if login_id and password:
        if "@" in login_id:
            user = User.query.filter_by(email=login_id.lower()).first()
        else:
            user = User.query.filter_by(username=login_id).first()
    if user is None or not check_password_hash(user.password_hash, password):
        return jsonify({"error": "Username, email, or password is wrong"}), 401
    token = make_token(user)
    if not token:
        return jsonify({"error": "Sign-in is not configured"}), 500
    return jsonify({"token": token, **user_json(user)})

@app.post("/logout")
def logout():
    user = current_user()
    if user is None:
        return jsonify({"error": "Sign in required"}), 401
    user.token_version = int(user.token_version or 0) + 1
    db.session.commit()
    return jsonify({"ok": True})

@app.post("/account/password")
def change_password():
    user = current_user()
    if user is None:
        return jsonify({"error": "Sign in required"}), 401
    data = request.get_json() or {}
    current_password = data.get("current_password") or ""
    new_password = data.get("new_password") or ""
    if not check_password_hash(user.password_hash, current_password):
        return jsonify({"error": "Current password is wrong."}), 401
    problem = password_error(new_password)
    if problem:
        return jsonify({"error": problem}), 400
    user.password_hash = generate_password_hash(new_password)
    user.token_version = int(user.token_version or 0) + 1
    db.session.commit()
    token = make_token(user)
    return jsonify({"token": token, **user_json(user)})

@app.delete("/account")
def delete_account():
    user = current_user()
    if user is None:
        return jsonify({"error": "Sign in required"}), 401
    data = request.get_json() or {}
    password = data.get("password") or ""
    if not check_password_hash(user.password_hash, password):
        return jsonify({"error": "Password is wrong."}), 401
    people = Person.query.filter_by(user_id=user.id).all()
    for person in people:
        Note.query.filter_by(person_id=person.id).delete()
        ChatMessage.query.filter_by(person_id=person.id).delete()
        db.session.delete(person)
    ResetToken.query.filter_by(user_id=user.id).delete()
    db.session.delete(user)
    db.session.commit()
    return jsonify({"deleted": True})

@app.post("/forgot-password")
def forgot_password():
    if not allow_hit(login_hits, f"reset:{client_key()}", 5, 600):
        return jsonify({"error": "Too many reset attempts. Try again later."}), 429
    data = request.get_json() or {}
    email = (data.get("email") or "").strip().lower()
    user = User.query.filter_by(email=email).first() if email else None
    if user:
        raw = secrets.token_urlsafe(32)
        ResetToken.query.filter_by(user_id=user.id).delete()
        db.session.add(ResetToken(
            user_id=user.id,
            token_hash=hash_token(raw),
            expires_at=datetime.now(timezone.utc) + timedelta(hours=1),
        ))
        db.session.commit()
        link = f"{frontend_url()}/#/reset?token={raw}"
        body = (
            f"Hi {user.username},\n\n"
            "Use this link to choose a new LifeAtlas password. It expires in one hour.\n\n"
            f"{link}\n\n"
            "If you did not ask for this, you can ignore this email.\n"
        )
        try:
            send_email(user.email, "Reset your LifeAtlas password", body)
        except (OSError, smtplib.SMTPException, error.URLError, error.HTTPError) as exc:
            app.logger.warning("Reset email failed: %s", exc)
    return jsonify({"ok": True, "message": "If that email has an account, a reset link is on the way."})

@app.post("/reset-password")
def reset_password():
    data = request.get_json() or {}
    raw = data.get("token") or ""
    password = data.get("password") or ""
    problem = password_error(password)
    if problem:
        return jsonify({"error": problem}), 400
    row = ResetToken.query.filter_by(token_hash=hash_token(raw)).first() if raw else None
    expires = row.expires_at if row else None
    if expires is not None and expires.tzinfo is None:
        expires = expires.replace(tzinfo=timezone.utc)
    if row is None or expires < datetime.now(timezone.utc):
        return jsonify({"error": "That reset link is invalid or has expired."}), 400
    user = User.query.get(row.user_id)
    if user is None:
        return jsonify({"error": "That reset link is invalid or has expired."}), 400
    user.password_hash = generate_password_hash(password)
    user.token_version = int(user.token_version or 0) + 1
    ResetToken.query.filter_by(user_id=user.id).delete()
    db.session.commit()
    return jsonify({"ok": True})
