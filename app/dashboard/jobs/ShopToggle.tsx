"use client";
import { useActionState } from "react";
import { setShopOnline, type JobState } from "./actions";
export default function ShopToggle({ online }: { online: boolean }) {
  const [st, act, pending] = useActionState<JobState, FormData>(setShopOnline, null);
  return (<form action={act} className="panel" style={{ flexDirection: "row", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
    <input type="hidden" name="online" value={online ? "0" : "1"} />
    <button className="pill" disabled={pending} role="switch" aria-checked={online} aria-label="Shop online or offline"
      style={{ background: online ? "#15803d" : "#475569", minWidth: 120 }}>{pending ? "Saving..." : online ? "Online" : "Offline"}</button>
    <span><b>{online ? "Your shop is online." : "Your shop is offline."}</b> <span className="muted">{online ? "Customers can send requests. Tap to go offline." : "Customers see that you are not taking requests. Tap to go online."}</span></span>
    {st?.msg && !st.ok && <span className="err" role="alert">{st.msg}</span>}
  </form>);
}
