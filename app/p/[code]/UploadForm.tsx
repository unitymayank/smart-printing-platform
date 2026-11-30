import { submitJob } from "./actions";
export default function UploadForm({ code }: { code: string }) {
  const action = submitJob.bind(null, code);
  return (
    <form action={action} className="form" encType="multipart/form-data">
      <label>Your name (optional)<input name="name" maxLength={80} /></label>
      <label>Files (PDF, JPG, PNG or DOCX, up to 5 files, 20 MB each)
        <input type="file" name="files" multiple required accept=".pdf,.png,.jpg,.jpeg,.docx" /></label>
      <label>Copies<input type="number" name="copies" min={1} max={100} defaultValue={1} /></label>
      <label>Colour<select name="color"><option value="bw">Black and white</option><option value="color">Colour</option></select></label>
      <label>Sides<select name="sides"><option value="single">Single side</option><option value="double">Both sides</option></select></label>
      <label>Paper<select name="paper"><option>A4</option><option>A3</option><option>Letter</option></select></label>
      <label>Pages (optional, e.g. 1-3, 5)<input name="pages" maxLength={40} /></label>
      <label>Note for the shop (optional)<textarea name="note" rows={2} maxLength={300} /></label>
      <button className="pill">Send to shop</button>
      <p className="muted">The shop owner reviews your request before anything prints. Files are stored privately.</p>
    </form>
  );
}
