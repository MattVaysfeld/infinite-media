const STEPS = [
  ["Understand", "Your prompt becomes an embedding: 768 numbers that capture its meaning. Every title's Wikipedia description was turned into one the same way."],
  ["Score", "Each title gets three scores: how close it is to your prompt, how well it fits your vibes, and how similar it is to the nearest title on your list."],
  ["Blend", "The scores are put on the same scale, so none wins just because its raw numbers run higher. Then your sliders decide how much each one counts."],
  ["Choose", "The 30 best matches go to a language model, which picks from them and writes the reasons. Code checks its answer and drops any title it wasn't given."],
];
const PARTS = [
  ["Website", "Next.js, React and TypeScript, hosted on Vercel"],
  ["Embeddings", "Gemini Embedding 2"],
  ["Picks and reasons", "Gemini 3.1 Flash-Lite, with a second model as backup"],
  ["Catalog", "Python scripts that collect titles from Wikidata and Wikipedia"],
  ["Search", "Compares every title directly in memory. With about 200 titles, it doesn't need a vector database yet."],
  ["Visuals", "The background and covers are drawn live by a WebGL shader, colored by vibe"],
];

export function About() {
  return (
    <section className="about" aria-label="About">
      <h1>About</h1>
      <div className="box card">
        <p>Infinite Media finds your next show, movie, game or book. Describe what you want, pick a vibe, or add things you&apos;ve already enjoyed, and it suggests five titles with a reason for each.</p>
        <p>It works across types, so a show you love can lead you to a game or a book. In Settings, you choose how much your prompt, vibe and list count.</p>
        <p>I&apos;m Matt, a full-stack software developer. I built this because I wanted to learn RAG (retrieval-augmented generation): searching your own data first, then having AI answer using only what the search found.</p>
        <p className="links">
          <a href="https://motya.dev">More of my work</a>
          <a href="https://github.com/MattVaysfeld/infinite-media" target="_blank" rel="noreferrer">See the code</a>
        </p>
      </div>

      <h2>Technical details</h2>
      <ol className="steps">
        {STEPS.map(([name, text]) => (
          <li key={name} className="box card">
            <h3>{name}</h3>
            <p>{text}</p>
          </li>
        ))}
      </ol>
      <div className="box card">
        <h3>When the free AI is busy</h3>
        <p>The site tries again, then switches to a backup model. If that fails too, you still get the closest matches with simpler reasons.</p>
        <h3>Built with</h3>
        <dl>
          {PARTS.map(([name, text]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      </div>

      <h2>Data and privacy</h2>
      <div className="box card">
        <p>Your list and settings are saved only in your browser. They&apos;re sent with each search to make your picks, but aren&apos;t stored in an account.</p>
        <p>Prompts and the titles on your list go to a free Google AI service that may use and review them, so leave out personal information.</p>
        <p>Descriptions are based on Wikipedia articles, used under <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. Facts come from Wikidata.</p>
      </div>
    </section>
  );
}
