"use client";
import { useActionState } from "react";
import { setJobStatus, deleteJob, type JobState } from "./actions";
export default function JobControls({ id, options }: { id: string; options: [string, string][] }) {
  const [st, act, pending] = useActionState<JobState, FormData>(setJobStatus, null);
  const [dst, dact, dpending] = useActionState<JobState, FormData>(deleteJob, null);
  return (<>
    <form action={act} className="row">
      <input type="hidden" name="id" value={id} />
      <input name="note" placeholder="Note to customer (optional)" maxLength={500} />
      {options.map(([v, t]) => <button key={v} name="status" value={v} className="pill" disabled={pending}>{t}</button>)}
    </form>
    {pending && <span className="muted" role="status">Working...</span>}
    {st?.msg && <span className={st.ok ? "muted" : "err"} role="alert">{st.msg}</span>}
    <form action={dact} onSubmit={(e) => { if (!confirm("Delete this request and its files? This cannot be undone.")) e.preventDefault(); }}>
      <input type="hidden" name="id" value={id} />
      <button className="ghost" disabled={dpending}>{dpending ? "Deleting..." : "Delete request and files"}</button>
    </form>
    {dst?.msg && <span className={dst.ok ? "muted" : "err"} role="alert">{dst.msg}</span>}
  </>);
}
