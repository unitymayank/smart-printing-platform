"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { markQueuedIfNew, markPrinted, type PState } from "./actions";
type F = { name: string; url: string; kind: string };
export default function PrintView({ id, code, files }: { id: string; code: string; files: F[] }) {
  const [qs, qact] = useActionState<PState, FormData>(markQueuedIfNew, null);
  const [ps, pact, ppending] = useActionState<PState, FormData>(markPrinted, null);
  const imgs = files.filter((f) => f.kind === "image" && f.url);
  const others = files.filter((f) => f.kind !== "image");
  const loaded = useRef(0);
  const [printed, setPrinted] = useState(false);
  // Approving and queueing happens once, when this page opens.
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return; sent.current = true;
    const fd = new FormData(); fd.set("id", id);
    qact(fd);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  // Open the normal browser print dialog once all page images are ready.
  const autoPrinted = useRef(false);
  useEffect(() => {
    if (imgs.length === 0 || autoPrinted.current) return;
    const t = setInterval(() => {
      if (loaded.current >= imgs.length && !autoPrinted.current) { autoPrinted.current = true; clearInterval(t); window.print(); }
    }, 300);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (<>
    <div className="panel noprint" style={{ maxWidth: 640, margin: "24px auto" }}>
      <b>Printing request {code}</b>
      {qs?.msg && <span className={qs.ok ? "muted" : "err"} role="alert">{qs.msg}</span>}
      {others.length > 0 && <span className="muted">These files open separately: use each link, then print from the window that opens (a PDF opens in the browser's own viewer; a Word file downloads and opens in Word).</span>}
      {others.map((f, i) => <a key={i} className="pill" href={f.url} target="_blank" rel="noreferrer">Open {f.name}</a>)}
      <div className="row">
        <button type="button" className="pill" onClick={() => window.print()}>Print again</button>
        <form action={pact}>
          <input type="hidden" name="id" value={id} />
          <button className="pill" disabled={ppending} onClick={() => setPrinted(true)}>{ppending ? "Saving..." : "It printed - mark printed"}</button>
        </form>
        <a className="ghost" href="/dashboard/jobs">Back to requests</a>
      </div>
      {printed && ps?.msg && <span className={ps.ok ? "muted" : "err"} role="alert">{ps.msg}</span>}
      <span className="muted">Pick your printer in the dialog that opens and confirm. Nothing prints until you confirm there.</span>
    </div>
    {imgs.map((f, i) => (<div className="sheet" key={i}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={f.url} alt={f.name} onLoad={() => { loaded.current += 1; }} />
    </div>))}
  </>);
}
