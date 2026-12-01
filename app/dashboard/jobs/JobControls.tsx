"use client";
import { useActionState, useRef } from "react";
import { setJobStatus, deleteJob, type JobState } from "./actions";
export default function JobControls({ id, options, printHref }: { id: string; options: [string, string][]; printHref?: string }) {
  const [st, act, pending] = useActionState<JobState, FormData>(setJobStatus, null);
  const [dst, dact, dpending] = useActionState<JobState, FormData>(deleteJob, null);
  // React form actions do not include the clicked button's name/value in the form data,
  // so the chosen status goes into an uncontrolled hidden input just before submit.
  const statusRef = useRef<HTMLInputElement>(null);
  const fid = `jf-${id}`; const REST = new Set(["rejected", "cancelled"]);
  const main = options.filter(([v]) => !REST.has(v)), rest = options.filter(([v]) => REST.has(v));
  return (<>
    <form id={fid} action={act} className="row">
      <input type="hidden" name="id" value={id} />
      <input ref={statusRef} type="hidden" name="status" defaultValue="" />
      {printHref && <a className="pill" href={printHref} target="_blank" rel="noreferrer">Print</a>}
      {main.map(([v, t]) => <button key={v} className="pill" disabled={pending} onClick={() => { if (statusRef.current) statusRef.current.value = v; }}>{t}</button>)}
    </form>
    <details className="more"><summary>More</summary>
      <input form={fid} name="note" placeholder="Private note (only you see it)" maxLength={500} />
      <input form={fid} name="cnote" placeholder="Message to customer (shown on their status page)" maxLength={500} />
      <div className="row">{rest.map(([v, t]) => <button form={fid} key={v} className="pill" disabled={pending} onClick={() => { if (statusRef.current) statusRef.current.value = v; }}>{t}</button>)}</div>
      <form action={dact} onSubmit={(e) => { if (!confirm("Delete this request and its files? This cannot be undone.")) e.preventDefault(); }}>
        <input type="hidden" name="id" value={id} />
        <button className="ghost" disabled={dpending}>{dpending ? "Deleting..." : "Delete request and files"}</button>
      </form>
    </details>
    {pending && <span className="muted" role="status">Working...</span>}
    {st?.msg && <span className={st.ok ? "muted" : "err"} role="alert">{st.msg}</span>}
    {dst?.msg && <span className={dst.ok ? "muted" : "err"} role="alert">{dst.msg}</span>}
  </>);
}
