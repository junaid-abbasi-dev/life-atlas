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
          Ask this life answers questions about the person on the page.
          Your question, that person's name, and a passage from the article are sent to the LifeAtlas server, which asks a language model to reply.
          The model uses the article first. If the article does not cover the question, it may use well-known facts about that person, and it should say when it goes beyond the article.
          The chat is not a live search of the rest of the web.
          If the answer service is unavailable, the chat shows an error and you can try again.
          Chat questions are not saved on your account. They are sent to the answer service so a reply can be written.
        </p>
        <p>
          An account stores your username, email, saved people, and notes.
          Other signed-in users cannot open that list.
          Passwords are stored as hashes, and signing out ends the current session.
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
