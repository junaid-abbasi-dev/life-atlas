function QuickFacts({ born, died, occupations, nationalities, factsReady }) {
    const hasFacts = born || died || occupations.length > 0 || nationalities.length > 0

    if (!factsReady && !hasFacts) {
        return (
            <p className="facts-loading" role="status">
                Loading facts
                <span className="chat-dots" aria-hidden="true">
                    <span></span>
                    <span></span>
                    <span></span>
                </span>
            </p>
        )
    }

    if (!hasFacts) {
        return null
    }

    return (
        <dl className="facts">
            {born && (
                <>
                    <dt>Born</dt>
                    <dd>{born}</dd>
                </>
            )}
            {died && (
                <>
                    <dt>Died</dt>
                    <dd>{died}</dd>
                </>
            )}
            {occupations.length > 0 && (
                <>
                    <dt>Occupation</dt>
                    <dd>{occupations.join(", ")}</dd>
                </>
            )}
            {nationalities.length > 0 && (
                <>
                    <dt>Nationality</dt>
                    <dd>{nationalities.join(", ")}</dd>
                </>
            )}
        </dl>
    )
}
export default QuickFacts;
