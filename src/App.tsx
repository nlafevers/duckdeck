export function App() {
  return (
    <main className="home">
      <h1 className="home__title">DuckDeck</h1>
      <p className="home__tagline">
        Practice waterfowl identification with real photos, from close-up drakes to distant flocks.
      </p>
      <button type="button" className="home__start" disabled aria-describedby="start-status">
        Start round
      </button>
      <p id="start-status" className="home__status">
        Coming soon
      </p>
    </main>
  );
}
