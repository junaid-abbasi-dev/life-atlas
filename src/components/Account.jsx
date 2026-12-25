import { useId, useState } from "react"
import { Link } from "react-router-dom"
import { authHeaders, clearSession, readSession, saveSession } from "../session"

const apiUrl = import.meta.env.VITE_API_URL || "http://127.0.0.1:5555"

function PasswordField({
    name,
    label,
    autoComplete,
    value,
    onChange,
    minLength,
    visible,
    onToggle,
    autoFocus = false,
}) {
    const inputId = useId()
    return (
        <div className="account-field">
            <label htmlFor={inputId}>{label}</label>
            <span className="account-password">
                <input
                    id={inputId}
                    name={name}
                    type={visible ? "text" : "password"}
                    autoComplete={autoComplete}
                    value={value}
                    onChange={onChange}
                    minLength={minLength}
                    autoFocus={autoFocus}
                    required
                />
                <button
                    type="button"
                    className="account-show"
                    onClick={onToggle}
                    aria-pressed={visible}
                    aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
                >
                    {visible ? "Hide" : "Show"}
                </button>
            </span>
        </div>
    )
}

function Account({ onSession, layout = "dialog" }) {
    const [session, setSession] = useState(readSession)
    const [mode, setMode] = useState("signin")
    const [login, setLogin] = useState("")
    const [username, setUsername] = useState("")
    const [email, setEmail] = useState("")
    const [password, setPassword] = useState("")
    const [message, setMessage] = useState("")
    const [error, setError] = useState(false)
    const [busy, setBusy] = useState(false)
    const [showPassword, setShowPassword] = useState(false)
    const [showCurrent, setShowCurrent] = useState(false)
    const [showNext, setShowNext] = useState(false)
    const [showDelete, setShowDelete] = useState(false)
    const [confirmDelete, setConfirmDelete] = useState(false)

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
        setShowPassword(false)
    }

    function clearFields() {
        setLogin("")
        setUsername("")
        setEmail("")
        setPassword("")
        setShowPassword(false)
        setConfirmDelete(false)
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
            setShowCurrent(false)
            setShowNext(false)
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
        if (!confirmDelete) {
            setError(true)
            setMessage("Confirm that you want to delete this account.")
            return
        }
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

    const page = layout === "page"
    const guestTitle = mode === "signup"
        ? "Create your account"
        : mode === "forgot"
            ? "Reset your password"
            : "Welcome back"
    const guestLead = mode === "signup"
        ? "Save people, write notes, and keep your library with you."
        : mode === "forgot"
            ? "Enter the email on your account and we will send a reset link."
            : "Sign in to open your saved people and notes."
    const submitLabel = busy
        ? (mode === "signup" ? "Creating account…" : mode === "forgot" ? "Sending…" : "Signing in…")
        : (mode === "signup" ? "Create account" : mode === "forgot" ? "Send reset link" : "Sign in")

    if (session.token) {
        const displayName = session.username || session.email
        const initial = displayName.trim().charAt(0).toUpperCase() || "?"
        return (
            <section className={page ? "account is-page is-member" : "account is-member"}>
                <div className="account-profile">
                    <span className="account-avatar" aria-hidden="true">{initial}</span>
                    <div className="account-profile-copy">
                        <p className="account-profile-name">{displayName}</p>
                        {session.email && session.username && (
                            <p className="account-profile-email">{session.email}</p>
                        )}
                    </div>
                    <button type="button" className="account-secondary" onClick={signOut}>
                        Sign out
                    </button>
                </div>
                {page && (
                    <p className="account-saved-link">
                        <Link to="/saved">View saved people</Link>
                    </p>
                )}
                <div className="account-settings">
                    <form className="account-panel account-form" onSubmit={changePassword}>
                        <h2>Password</h2>
                        <p className="account-panel-lead">Use at least 8 characters. You will stay signed in on this device.</p>
                        <PasswordField
                            name="current_password"
                            label="Current password"
                            autoComplete="current-password"
                            visible={showCurrent}
                            onToggle={() => setShowCurrent((open) => !open)}
                        />
                        <PasswordField
                            name="new_password"
                            label="New password"
                            autoComplete="new-password"
                            minLength={8}
                            visible={showNext}
                            onToggle={() => setShowNext((open) => !open)}
                        />
                        <button type="submit" className="account-primary" disabled={busy}>
                            {busy ? "Saving…" : "Update password"}
                        </button>
                    </form>
                    <form className="account-panel account-form account-danger" onSubmit={deleteAccount}>
                        <h2>Delete account</h2>
                        <p className="account-panel-lead">This removes your saved people and notes. This cannot be undone.</p>
                        <PasswordField
                            name="delete_password"
                            label="Password"
                            autoComplete="current-password"
                            visible={showDelete}
                            onToggle={() => setShowDelete((open) => !open)}
                        />
                        <label className="account-check">
                            <input
                                type="checkbox"
                                checked={confirmDelete}
                                onChange={(event) => setConfirmDelete(event.target.checked)}
                            />
                            <span>I understand this account will be deleted.</span>
                        </label>
                        <button type="submit" className="account-danger-button" disabled={busy}>
                            {busy ? "Deleting…" : "Delete account"}
                        </button>
                    </form>
                </div>
                {message && (
                    <p className={error ? "account-message account-error" : "account-message"} role="status">
                        {message}
                    </p>
                )}
            </section>
        )
    }

    return (
        <section className={page ? "account is-page is-guest" : "account is-guest"}>
            <div className={page ? "account-card" : "account-card is-compact"}>
                {mode !== "forgot" && (
                    <div className="account-tabs" role="tablist" aria-label="Account">
                        <button
                            type="button"
                            role="tab"
                            aria-selected={mode === "signin"}
                            className={mode === "signin" ? "account-tab is-active" : "account-tab"}
                            onClick={() => switchMode("signin")}
                        >
                            Sign in
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={mode === "signup"}
                            className={mode === "signup" ? "account-tab is-active" : "account-tab"}
                            onClick={() => switchMode("signup")}
                        >
                            Create account
                        </button>
                    </div>
                )}
                {page && mode === "forgot" && (
                    <>
                        <h2>{guestTitle}</h2>
                        <p className="account-lead">{guestLead}</p>
                    </>
                )}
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
                        <PasswordField
                            name="password"
                            label="Password"
                            autoComplete={mode === "signup" ? "new-password" : "current-password"}
                            value={password}
                            onChange={(event) => setPassword(event.target.value)}
                            minLength={mode === "signup" ? 8 : undefined}
                            visible={showPassword}
                            onToggle={() => setShowPassword((open) => !open)}
                        />
                    )}
                    {mode === "signin" && (
                        <button type="button" className="account-text-button" onClick={() => switchMode("forgot")}>
                            Forgot password?
                        </button>
                    )}
                    {message && (
                        <p className={error ? "account-message account-error" : "account-message"} role="status">
                            {message}
                        </p>
                    )}
                    <button type="submit" className="account-primary account-submit" disabled={busy}>
                        {submitLabel}
                    </button>
                    {mode === "forgot" && (
                        <button type="button" className="account-text-button" onClick={() => switchMode("signin")}>
                            Back to sign in
                        </button>
                    )}
                </form>
            </div>
        </section>
    )
}

export default Account
