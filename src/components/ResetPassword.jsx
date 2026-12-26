import { useState } from "react"
import { Link, useSearchParams } from "react-router-dom"

const apiUrl = import.meta.env.VITE_API_URL || "http://127.0.0.1:5555"

function ResetPassword() {
    const [params] = useSearchParams()
    const token = params.get("token") || ""
    const [message, setMessage] = useState("")
    const [error, setError] = useState(false)
    const [busy, setBusy] = useState(false)
    const [done, setDone] = useState(false)

    async function submit(event) {
        event.preventDefault()
        setBusy(true)
        setMessage("")
        setError(false)
        try {
            const response = await fetch(`${apiUrl}/reset-password`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    token,
                    password: event.target.elements.password.value,
                }),
            })
            const data = await response.json().catch(() => ({}))
            if (!response.ok) {
                setError(true)
                setMessage(data.error || "Could not reset the password.")
                return
            }
            setDone(true)
            setMessage("Password updated. You can sign in with the new password.")
        } catch {
            setError(true)
            setMessage("The account service is not responding.")
        } finally {
            setBusy(false)
        }
    }

    return (
        <main className="saved-page account-page">
            <header className="saved-header">
                <p className="saved-kicker">Account</p>
                <h1>Reset password</h1>
                <p className="saved-lead">Choose a new password for your LifeAtlas account.</p>
            </header>
            <div className="account-card">
                {!token && <p className="account-message account-error">That reset link is missing a token.</p>}
                {token && !done && (
                    <form className="account-form" onSubmit={submit}>
                        <label>
                            <span>New password</span>
                            <input name="password" type="password" autoComplete="new-password" minLength={8} required />
                        </label>
                        {message && (
                            <p className={error ? "account-message account-error" : "account-message"} role="status">
                                {message}
                            </p>
                        )}
                        <button type="submit" className="account-primary account-submit" disabled={busy}>
                            {busy ? "Saving…" : "Save password"}
                        </button>
                    </form>
                )}
                {done && (
                    <p className="account-message" role="status">{message}</p>
                )}
            </div>
            <p className="account-reset-back">
                <Link to="/account">Back to account</Link>
            </p>
        </main>
    )
}

export default ResetPassword
