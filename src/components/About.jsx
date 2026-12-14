function About() {
  return (
    <main className="about-page">
      <p className="saved-kicker">LifeAtlas AI</p>
      <h1>About</h1>
      <div className="about-copy">
        <p>
          LifeAtlas AI lets you open a famous person's Wikipedia article and ask questions about that life.
        </p>
        <p>
          Search uses English Wikipedia. The page shows the article's short description, summary, and photo.
          Dates, birthplace, occupation, and nationality come from Wikidata when it has them.
          The chart uses the Wikimedia pageview API for the last 30 or 90 days.
          Opening a section loads that part of the article.
        </p>
        <p>
          Ask this life is meant to answer from the open article only.
          Your question and a passage from that article are sent to the LifeAtlas server, which asks a language model to reply using that text.
          If the passage does not say it, the reply should say so.
          The chat is not a search of the rest of the web.
          If the answer service is unavailable, the chat shows an error and you can try again.
        </p>
        <p>
          Article text and photos are from English Wikipedia and are licensed under CC BY-SA.
          Facts are from Wikidata. View counts are from Wikimedia.
        </p>
      </div>
    </main>
  )
}

export default About
