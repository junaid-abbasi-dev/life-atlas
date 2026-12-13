function Explore() {
    const scientists = ["Marie Curie", "Ada Lovelace", "Nelson Mandela", "Frida Kahlo"]
    return (
        <>
            <h1>Explore</h1>
            <h2>Scientists</h2>
            {scientists.map((scientist) => {
                return <p key={scientist}>{scientist}</p>
            })}
        </>
    )
}

export default Explore;