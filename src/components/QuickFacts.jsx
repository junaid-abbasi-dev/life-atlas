function QuickFacts({ born, died, occupations, nationalities, factsReady }) {
    const facts = [
        born && { label: "Born", value: born },
        died && { label: "Died", value: died },
        occupations.length > 0 && { label: "Occupation", value: occupations.join(", ") },
        nationalities.length > 0 && { label: "Nationality", value: nationalities.join(", ") },
    ].filter(Boolean)

    if (!factsReady && facts.length === 0) {
        return (
            <section className="rail-card">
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

    return facts.map((fact) => (
        <section className="rail-card" key={fact.label}>
            <p className="rail-label">{fact.label}</p>
            <p className="rail-value">{fact.value}</p>
        </section>
    ))
}
export default QuickFacts;
