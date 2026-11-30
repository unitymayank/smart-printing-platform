// Phase 2 shell. Landing page only. No fake buttons: links point to pages built in later phases.
// Hero video is NOT included yet: source/licence unconfirmed. Uses spec's navy fallback.
export default function Home() {
  return (
    <main className="hero">
      <nav className="nav">
        <div className="brand">PrintDesk</div>
        <div className="links"><a href="#how">How it works</a><a href="#shops">For shops</a><a href="#faq">FAQ</a><a href="/login">Login</a></div>
        <div className="right"><a className="pill" href="/signup">Start your print shop</a></div>
      </nav>
      <section className="content">
        <h1 className="fr">Print requests, <em>approved by you</em></h1>
        <p className="sub fr d2">Customers scan your QR, upload files and set up the sheet. You review every job and approve it before anything prints.</p>
        <a className="pill lg fr d4" href="/signup">Start your print shop</a>
      </section>
    </main>
  );
}
