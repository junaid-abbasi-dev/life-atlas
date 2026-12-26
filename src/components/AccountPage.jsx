import Account from "./Account"
import { readSession } from "../session"

function AccountPage({ onSession }) {
    const session = readSession()
    const signedIn = Boolean(session.token)

    return (
        <main className="saved-page account-page">
            <header className="saved-header">
                <p className="saved-kicker">Account</p>
                <h1>{signedIn ? "Your account" : "Welcome"}</h1>
                <p className="saved-lead">
                    {signedIn
                        ? "Manage your sign-in, password, and account."
                        : "Sign in or create an account to keep your saved people and notes."}
                </p>
            </header>
            <Account layout="page" onSession={onSession} />
        </main>
    )
}

export default AccountPage
