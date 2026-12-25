import { useState } from "react"

const apiUrl = import.meta.env.VITE_API_URL || "http://127.0.0.1:5555"
const TOKEN_KEY = "lifeatlas.token"
const EMAIL_KEY = "lifeatlas.email"
const USERNAME_KEY = "lifeatlas.username"

export function readSession() {
    return {
        token: localStorage.getItem(TOKEN_KEY) || "",
        email: localStorage.getItem(EMAIL_KEY) || "",
        username: localStorage.getItem(USERNAME_KEY) || "",
    }
}

export function authHeaders(extra = {}) {
    const { token } = readSession()
    return {
        ...extra,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
    }
}

function saveSession(data) {
    localStorage.setItem(TOKEN_KEY, data.token)
    localStorage.setItem(EMAIL_KEY, data.email)
    localStorage.setItem(USERNAME_KEY, data.username || "")
}

function clearSession() {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(EMAIL_KEY)
    localStorage.removeItem(USERNAME_KEY)
}

function Account({ onSession }) {
    const [session, setSession] = useState(readSession)
    const [mode, setMode] = useState("signin")
    const [login, setLogin] = useState("")
    const [username, setUsername] = useState("")
    const [email, setEmail] = useState("")
    const [password, setPassword] = useState("")
    const [message, setMessage] = useState("")
    const [error, setError] = useState(false)
    const [busy, setBusy] = useState(false)

    function switchMode(next) {
        if (next === "signup" && mode === "signin") {
            if (login.includes("@")) setEmail(login.trim())
            else if (login.trim()) setUsername(login.trim())
        }
        if (next === "signin") {
            setLogin((email || username || login).trim())
        }
        if (next === "forgot" && (email || login.includes("@"))) {
            setEmail((email || login).trim())
        }
        setMode(next)
        setMessage("")
        setError(false)
    }

    function clearFields() {
        setLogin("")
        setUsername("")
        setEmail("")
        setPassword("")
    }

    function applySession(next) {
        setSession(next)
        onSession?.(next.username || next.email)
    }

    async function signOut() {
        try {
            await fetch(`${apiUrl}/logout`, {
                method: "POST",
                headers: authHeaders(),
            })
        } catch {
            // The browser session is cleared even if the server is unreachable.
        }
        clearSession()
        applySession({ token: "", email: "", username: "" })
        setMessage("")
        setError(false)
        setMode("signin")
        clearFields()
    }

    async function submit(event) {
        event.preventDefault()
        const passwordValue = password
        setBusy(true)
        setMessage("")
        setError(false)

        try {
            if (mode === "signup") {
                const chosenUsername = username.trim()
                if (chosenUsername.includes("@")) {
                    setError(true)
                    setMessage("Username cannot be an email. Put your email in the Email field, then choose a username.")
                    return
                }
                const created = await fetch(`${apiUrl}/signup`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        username: chosenUsername,
                        email: email.trim(),
                        password: passwordValue,
                    }),
                })
                const createdData = await created.json().catch(() => ({}))
                if (!created.ok) {
                    setError(true)
                    setMessage(createdData.error || "Could not create the account.")
                    return
                }
                if (!createdData.emailed) {
                    setMessage("Account created. The welcome email could not be sent from this server yet.")
                }
            }

            if (mode === "forgot") {
                const response = await fetch(`${apiUrl}/forgot-password`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ email: email.trim() }),
                })
                const data = await response.json().catch(() => ({}))
                if (!response.ok) {
                    setError(true)
                    setMessage(data.error || "Could not send a reset email.")
                    return
                }
                setError(false)
                setMessage(data.message || "If that email has an account, a reset link is on the way.")
                return
            }

            const loginId = mode === "signup" ? email.trim() : login.trim()
            const response = await fetch(`${apiUrl}/login`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ login: loginId, password: passwordValue }),
            })
            const data = await response.json().catch(() => ({}))
            if (!response.ok) {
                setError(true)
                setMessage(data.error || "Could not sign in.")
                return
            }

            saveSession(data)
            applySession({ token: data.token, email: data.email, username: data.username })
            clearFields()
        } catch {
            setError(true)
            setMessage("The account service is not responding.")
        } finally {
            setBusy(false)
        }
    }

    async function changePassword(event) {
        event.preventDefault()
        const form = event.target
        setBusy(true)
        setMessage("")
        setError(false)
        try {
            const response = await fetch(`${apiUrl}/account/password`, {
                method: "POST",
                headers: authHeaders({ "Content-Type": "application/json" }),
                body: JSON.stringify({
                    current_password: form.elements.current_password.value,
                    new_password: form.elements.new_password.value,
                }),
            })
            const data = await response.json().catch(() => ({}))
            if (!response.ok) {
                setError(true)
                setMessage(data.error || "Could not change the password.")
                return
            }
            saveSession(data)
            applySession({ token: data.token, email: data.email, username: data.username })
            form.reset()
            setMessage("Password updated.")
        } catch {
            setError(true)
            setMessage("The account service is not responding.")
        } finally {
            setBusy(false)
        }
    }

    async function deleteAccount(event) {
        event.preventDefault()
        const form = event.target
        setBusy(true)
        setMessage("")
        setError(false)
        try {
            const response = await fetch(`${apiUrl}/account`, {
                method: "DELETE",
                headers: authHeaders({ "Content-Type": "application/json" }),
                body: JSON.stringify({ password: form.elements.delete_password.value }),
            })
            const data = await response.json().catch(() => ({}))
            if (!response.ok) {
                setError(true)
                setMessage(data.error || "Could not delete the account.")
                return
            }
            clearSession()
            applySession({ token: "", email: "", username: "" })
            setMode("signin")
            clearFields()
        } catch {
            setError(true)
            setMessage("The account service is not responding.")
        } finally {
            setBusy(false)
        }
    }

    if (session.token) {
        const displayName = session.username || session.email
        return (
            <section className="account">
                <div className="account-signed-in">
                    <p>Signed in as {displayName}</p>
                    <button type="button" className="account-secondary" onClick={signOut}>
                        Sign out
                    </button>
                </div>
                <form className="account-form" onSubmit={changePassword}>
                    <label>
                        <span>Current password</span>
                        <input name="current_password" type="password" autoComplete="current-password" required />
                    </label>
                    <label>
                        <span>New password</span>
                        <input name="new_password" type="password" autoComplete="new-password" minLength={8} required />
                    </label>
                    <button type="submit" className="account-secondary" disabled={busy}>
                        Change password
                    </button>
                </form>
                <form className="account-form" onSubmit={deleteAccount}>
                    <label>
                        <span>Delete account</span>
                        <input name="delete_password" type="password" autoComplete="current-password" required />
                    </label>
                    <button type="submit" className="account-secondary" disabled={busy}>
                        Delete account
                    </button>
                </form>
                {message && (
                    <p className={error ? "account-message account-error" : "account-message"} role="status">
                        {message}
                    </p>
                )}
            </section>
        )
    }

    return (
        <section className="account">
            <form className="account-form" onSubmit={submit}>
                {mode === "signin" && (
                    <label>
                        <span>Email or username</span>
                        <input
                            name="login"
                            type="text"
                            autoComplete="username"
                            value={login}
                            onChange={(event) => setLogin(event.target.value)}
                            autoFocus
                            required
                        />
                    </label>
                )}
                {(mode === "signup" || mode === "forgot") && (
                    <label>
                        <span>Email</span>
                        <input
                            name="email"
                            type="email"
                            autoComplete="email"
                            value={email}
                            onChange={(event) => setEmail(event.target.value)}
                            autoFocus
                            required
                        />
                    </label>
                )}
                {mode === "signup" && (
                    <label>
                        <span>Username</span>
                        <input
                            name="username"
                            type="text"
                            autoComplete="nickname"
                            placeholder="Letters, numbers, or underscores"
                            value={username}
                            onChange={(event) => setUsername(event.target.value)}
                            minLength={3}
                            maxLength={24}
                            required
                        />
                        <small className="account-hint">A short name for your account. This is not your email.</small>
                    </label>
                )}
                {mode !== "forgot" && (
                    <label>
                        <span>Password</span>
                        <input
                            name="password"
                            type="password"
                            autoComplete={mode === "signup" ? "new-password" : "current-password"}
                            value={password}
                            onChange={(event) => setPassword(event.target.value)}
                            minLength={mode === "signup" ? 8 : undefined}
                            required
                        />
                    </label>
                )}
                {message && (
                    <p className={error ? "account-message account-error" : "account-message"} role="status">
                        {message}
                    </p>
                )}
                <div className="account-actions">
                    {mode === "signin" && (
                        <>
                            <button type="submit" className="account-primary" disabled={busy}>
                                Sign in
                            </button>
                            <button type="button" className="account-secondary" onClick={() => switchMode("signup")}>
                                Sign up
                            </button>
                        </>
                    )}
                    {mode === "signup" && (
                        <>
                            <button type="submit" className="account-primary" disabled={busy}>
                                Sign up
                            </button>
                            <button type="button" className="account-secondary" onClick={() => switchMode("signin")}>
                                Sign in
                            </button>
                        </>
                    )}
                    {mode === "forgot" && (
                        <>
                            <button type="submit" className="account-primary" disabled={busy}>
                                Send reset link
                            </button>
                            <button type="button" className="account-secondary" onClick={() => switchMode("signin")}>
                                Back to sign in
                            </button>
                        </>
                    )}
                </div>
                {mode === "signin" && (
                    <button type="button" className="account-text-button" onClick={() => switchMode("forgot")}>
                        Forgot password
                    </button>
                )}
            </form>
        </section>
    )
}

export default Account
