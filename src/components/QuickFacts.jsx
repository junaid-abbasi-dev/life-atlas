function QuickFacts({ born, died, occupations, nationalities, birthPlace, factsReady }) {
    const facts = [
        born && { label: "Born", value: born },
        died && { label: "Died", value: died },
        birthPlace && { label: "Birth place", value: birthPlace },
        occupations.length > 0 && { label: "Occupation", value: occupations.join(", ") },
        nationalities.length > 0 && { label: "Nationality", value: nationalities.join(", ") },
    ].filter(Boolean)

    if (!factsReady && facts.length === 0) {
        return (
            <section className="rail-card facts-card">
                <p className="rail-label">Quick facts</p>
                <p className="facts-loading" role="status">
                    Loading facts
                    <span className="chat-dots" aria-hidden="true">
                        <span></span>
                        <span></span>
                        <span></span>
                    </span>
                </p>
            </section>
        )
    }

    if (facts.length === 0) return null

    const pairDates = Boolean(born && died)

    return (
        <section className="rail-card facts-card">
            <p className="rail-label">Quick facts</p>
            <dl className="quick-facts">
                {facts.map((fact) => (
                    <div
                        className={pairDates && (fact.label === "Born" || fact.label === "Died") ? "quick-fact" : "quick-fact is-wide"}
                        key={fact.label}
                    >
                        <dt>{fact.label}</dt>
                        <dd>{fact.value}</dd>
                    </div>
                ))}
            </dl>
        </section>
    )
}
export default QuickFacts;
