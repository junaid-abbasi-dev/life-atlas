import PersonNotes from "./PersonNotes"

function ArticleNotes({ personId, signedIn, onSave, onNeedSignIn }) {
    return (
        <section className="article-notes">
            <p className="saved-kicker">Notes</p>
            {!signedIn && (
                <div className="article-notes-empty">
                    <p>Sign in and save this person to keep notes with the article.</p>
                    <button type="button" className="account-primary" onClick={onNeedSignIn}>
                        Sign in
                    </button>
                </div>
            )}
            {signedIn && !personId && (
                <div className="article-notes-empty">
                    <p>Save this person to write notes while you read.</p>
                    <button type="button" className="account-primary" onClick={onSave}>
                        Save
                    </button>
                </div>
            )}
            {signedIn && personId && <PersonNotes personId={personId} heading="" />}
        </section>
    )
}

export default ArticleNotes
