// Phase 2 shell. Landing page only. No fake buttons: links point to pages built in later phases.
// Hero video is NOT included yet: source/licence unconfirmed. Uses spec's navy fallback.
export default function Home() {
  return (
    <>
    <main className="hero">
      <nav className="nav">
        <div className="brand">Mchhapo</div>
        <div className="links"><a href="#how">How it works</a></div>
        <div className="right"><a className="pill" href="/login">Get started</a></div>
      </nav>
      <section className="content">
        <h1 className="fr">Print requests, <em>approved by you</em></h1>
        <p className="sub fr d2">Customers scan your QR, upload files and set up the sheet. You review every job and approve it before anything prints.</p>
        <a className="pill lg fr d4" href="/login">Get started</a>
      </section>
    </main>
    <section id="how" className="info-sec"><h2 className="h2">How it works</h2>
      <ol><li>The shop gets a permanent QR code and puts it on the counter.</li><li>A customer scans it, uploads files (or front and back of an ID card), previews them on an A4 page and sends.</li><li>The owner sees the request, checks the file and taps Print. Nothing prints without that tap.</li><li>The request opens laid out on an A4 page and the computer's normal print window appears. The owner picks the printer and confirms - no extra software to install.</li></ol></section>
    <section id="faq" className="info-sec"><h2 className="h2">Good to know</h2>
      <p><b>Is it free?</b> Free to start. Works with the printer you already have, and customers get a pickup code so you know which job is whose.</p>
      <p><b>Do customers need an account?</b> No. They scan, upload and send.</p>
      <p><b>Which files work?</b> PDF, JPG, PNG and Word files, up to 5 files and 20 MB each.</p>
      <p><b>Is it private?</b> Files are stored privately and only the shop owner can open them.</p>
      <p><b>Which printers work?</b> Any printer your shop computer can already print to.</p></section>
    <footer className="info-sec" style={{ textAlign: "center", paddingTop: 24, paddingBottom: 40 }}><p className="muted">Mchhapo is a product of <b>Leaf India</b>.</p></footer>
    </>
  );
}
