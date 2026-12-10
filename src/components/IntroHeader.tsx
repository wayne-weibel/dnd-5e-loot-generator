/**
 * Page intro with the brand mark and page title.
 */
export function IntroHeader() {
  return (
    <section className="intro" aria-labelledby="page-title">
      <div className="page-title">
        <img
          className="brand-mark"
          src={`${import.meta.env.BASE_URL}favicon.svg`}
          alt=""
        />
        <h1 id="page-title">THE TREASURE VAULT</h1>
      </div>
      <p className="intro-copy">
        Set the scene. We'll help you find treasure worthy of the tale.
      </p>
    </section>
  )
}
