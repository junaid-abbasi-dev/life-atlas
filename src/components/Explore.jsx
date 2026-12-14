const groups = [
  {
    heading: "Scientists and mathematicians",
    people: ["Marie Curie", "Ada Lovelace", "Albert Einstein", "Rosalind Franklin"],
  },
  {
    heading: "Leaders",
    people: ["Nelson Mandela", "Mahatma Gandhi", "Malala Yousafzai"],
  },
  {
    heading: "Artists",
    people: ["Frida Kahlo", "Leonardo da Vinci", "Vincent van Gogh"],
  },
]

function Explore({ openArticle }) {
  return (
    <main className="explore-page">
      <p className="saved-kicker">Browse</p>
      <h1>Explore</h1>
      <p className="saved-lead">A few lives to open, grouped by what they are known for.</p>
      {groups.map((group) => (
        <section key={group.heading} className="explore-group">
          <h2>{group.heading}</h2>
          <ul>
            {group.people.map((name) => (
              <li key={name}>
                <button type="button" onClick={() => openArticle(name)}>
                  {name}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  )
}

export default Explore
