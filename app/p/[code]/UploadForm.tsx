"use client";
import { useActionState, useState } from "react";
import { submitJob, type SubmitState } from "./actions";
export default function UploadForm({ code }: { code: string }) {
  const [state, action, pending] = useActionState<SubmitState, FormData>(submitJob.bind(null, code), null);
  const [clientErr, setClientErr] = useState("");
  function check(e: React.ChangeEvent<HTMLInputElement>) {
    const fs = Array.from(e.target.files ?? []);
    if (fs.length > 5) setClientErr("Please choose 5 files or fewer.");
    else if (fs.some(f => f.size > 20 * 1024 * 1024)) setClientErr("One file is bigger than 20 MB.");
    else setClientErr("");
  }
  const err = clientErr || state?.error;
  return (
    <form action={action} className="form" encType="multipart/form-data" onSubmit={(e) => { if (clientErr) e.preventDefault(); }}>
      <label>Your name (optional)<input name="name" maxLength={80} /></label>
      <label>Files (PDF, JPG, PNG or DOCX, up to 5 files, 20 MB each)
        <input type="file" name="files" multiple required accept=".pdf,.png,.jpg,.jpeg,.docx" onChange={check} /></label>
      <label>Copies<input type="number" name="copies" min={1} max={100} defaultValue={1} /></label>
      <label>Colour<select name="color"><option value="bw">Black and white</option><option value="color">Colour</option></select></label>
      <label>Sides<select name="sides"><option value="single">Single side</option><option value="double">Both sides</option></select></label>
      <label>Paper<select name="paper"><option>A4</option><option>A3</option><option>Letter</option></select></label>
      <label>Pages (optional, e.g. 1-3, 5)<input name="pages" maxLength={40} /></label>
      <label>Note for the shop (optional)<textarea name="note" rows={2} maxLength={300} /></label>
      {err && <p className="err" role="alert">{err}</p>}
      {pending && <p className="muted" role="status">Sending your files... please wait, do not close this page.</p>}
      <button className="pill" disabled={pending}>{pending ? "Sending..." : "Send to shop"}</button>
      <p className="muted">The shop owner reviews your request before anything prints. Files are stored privately.</p>
    </form>
  );
}
