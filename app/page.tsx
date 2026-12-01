// Phase 2 shell. Landing page only. No fake buttons: links point to pages built in later phases.
// Hero video is NOT included yet: source/licence unconfirmed. Uses spec's navy fallback.
export default function Home() {
  return (
    <>
    <main className="hero">
      <nav className="nav">
        <div className="brand">Mchhapo</div>
        <div className="links"><a href="#how">How it works</a><a href="#account">Get an account</a><a href="#shops">For shops</a><a href="#faq">FAQ</a></div>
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
    <section id="account" className="info-sec"><h2 className="h2">How to create an account</h2>
      <p>New accounts are made by the admin, so nobody can sign up by mistake. It takes a few minutes:</p>
      <ol><li>Tap <b>Get started</b> at the top of this page.</li><li>On the login page, tap <b>Create new account</b>.</li><li>Your email app opens with a message ready. Add your shop name and email, then send it to the admin.</li><li>The admin creates your account and sends you a link.</li><li>Open the link. It verifies your email. Choose your own password and save it.</li><li>Log in with your email and your password. Your shop is ready.</li></ol></section>
    <section id="shops" className="info-sec"><h2 className="h2">For shops</h2>
      <p>Free to start. No customer accounts, no WhatsApp back and forth. Works with the printer you already have. Customers see a pickup code when they send, so you always know which job is whose.</p></section>
    <section id="faq" className="info-sec"><h2 className="h2">FAQ</h2>
      <p><b>Do customers need an account?</b> No. They scan, upload and send.</p>
      <p><b>Which files work?</b> PDF, JPG, PNG and Word files, up to 5 files and 20 MB each.</p>
      <p><b>Is it private?</b> Files are stored privately and only the shop owner can open them.</p>
      <p><b>Which printers work?</b> Any printer your shop computer can already print to.</p></section>
    <footer className="info-sec" style={{ textAlign: "center", paddingTop: 24, paddingBottom: 40 }}><p className="muted">Mchhapo is a product of <b>Leaf India</b>.</p></footer>
    </>
  );
}
