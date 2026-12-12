import { useState } from "react"

const apiUrl = import.meta.env.VITE_API_URL || "http://127.0.0.1:5555"
const TOKEN_KEY = "lifeatlas.token"
const EMAIL_KEY = "lifeatlas.email"

export function readSession() {
    return {
        token: localStorage.getItem(TOKEN_KEY) || "",
        email: localStorage.getItem(EMAIL_KEY) || "",
    }
}

export function authHeaders(extra = {}) {
    const { token } = readSession()
    return {
        ...extra,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
    }
}

function Account({ onSession }) {
    const [session, setSession] = useState(readSession)
    const [message, setMessage] = useState("")
    const [error, setError] = useState(false)
    const [busy, setBusy] = useState(false)

    function applySession(next) {
        setSession(next)
        onSession?.(next.email)
    }

    function signOut() {
        localStorage.removeItem(TOKEN_KEY)
        localStorage.removeItem(EMAIL_KEY)
        applySession({ token: "", email: "" })
        setMessage("")
        setError(false)
    }

    async function submit(event) {
        event.preventDefault()
        const action = event.nativeEvent.submitter?.value || "login"
        const email = event.target.elements.email.value.trim()
        const password = event.target.elements.password.value
        setBusy(true)
        setMessage("")
        setError(false)

        try {
            if (action === "signup") {
                const created = await fetch(`${apiUrl}/signup`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ email, password }),
                })
                const createdData = await created.json().catch(() => ({}))
                if (!created.ok) {
                    setError(true)
                    setMessage(createdData.error || "Could not create the account.")
                    return
                }
            }

            const response = await fetch(`${apiUrl}/login`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, password }),
            })
            const data = await response.json().catch(() => ({}))
            if (!response.ok) {
                setError(true)
                setMessage(data.error || "Could not sign in.")
                return
            }

            localStorage.setItem(TOKEN_KEY, data.token)
            localStorage.setItem(EMAIL_KEY, data.email)
            applySession({ token: data.token, email: data.email })
            event.target.reset()
        } catch {
            setError(true)
            setMessage("The account service is not responding.")
        } finally {
            setBusy(false)
        }
    }

    if (session.email) {
        return (
            <section className="account">
                <div className="account-signed-in">
                    <p>Signed in as {session.email}</p>
                    <button type="button" className="account-secondary" onClick={signOut}>
                        Sign out
                    </button>
                </div>
            </section>
        )
    }

    return (
        <section className="account">
            <form className="account-form" onSubmit={submit}>
                <label>
                    <span>Email</span>
                    <input
                        name="email"
                        type="email"
                        autoComplete="email"
                        required
                    />
                </label>
                <label>
                    <span>Password</span>
                    <input
                        name="password"
                        type="password"
                        autoComplete="current-password"
                        required
                    />
                </label>
                {message && (
                    <p className={error ? "account-message account-error" : "account-message"} role="status">
                        {message}
                    </p>
                )}
                <div className="account-actions">
                    <button type="submit" name="action" value="signup" className="account-primary" disabled={busy}>
                        Sign up
                    </button>
                    <button type="submit" name="action" value="login" className="account-secondary" disabled={busy}>
                        Sign in
                    </button>
                </div>
            </form>
        </section>
    )
}

export default Account
