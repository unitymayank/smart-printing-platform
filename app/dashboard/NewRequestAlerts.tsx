"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

const KEY = "mchhapo_seen_jobs";
function beep() {
  try {
    const A = window.AudioContext || (window as any).webkitAudioContext; const c = new A();
    [0, 0.22].forEach((t, i) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = i ? 988 : 784; g.gain.value = 0.15; o.connect(g); g.connect(c.destination); o.start(c.currentTime + t); o.stop(c.currentTime + t + 0.18); });
  } catch {}
}
export default function NewRequestAlerts() {
  const router = useRouter(); const path = usePathname();
  const [perm, setPerm] = useState<string>("unknown"); const [fresh, setFresh] = useState<{ id: string; code: string; name: string }[]>([]);
  const baseTitle = useRef(""); const flash = useRef<any>(null);
  useEffect(() => { setPerm(typeof Notification === "undefined" ? "unsupported" : Notification.permission); baseTitle.current = document.title; }, []);
  useEffect(() => {
    const stop = () => { if (flash.current) { clearInterval(flash.current); flash.current = null; document.title = baseTitle.current; } };
    const startFlash = (n: number) => {
      stop(); let on = false;
      flash.current = setInterval(() => { on = !on; document.title = on ? `(${n}) New print request!` : baseTitle.current; }, 1000);
    };
    window.addEventListener("focus", stop); document.addEventListener("visibilitychange", () => { if (!document.hidden) stop(); });
    const sb = supabaseBrowser(); let alive = true;
    async function poll() {
      const { data, error } = await sb.from("print_jobs").select("id,pickup_code,settings,created_at").order("created_at", { ascending: false }).limit(30);
      if (!alive || error || !data) return;
      let seen: string[] | null = null; try { seen = JSON.parse(localStorage.getItem(KEY) || "null"); } catch {}
      if (!seen) { localStorage.setItem(KEY, JSON.stringify(data.map((j: any) => j.id))); return; } // first visit: do not alert for old jobs
      const novel = data.filter((j: any) => !seen!.includes(j.id));
      if (!novel.length) return;
      localStorage.setItem(KEY, JSON.stringify([...novel.map((j: any) => j.id), ...seen].slice(0, 200)));
      const list = novel.map((j: any) => ({ id: j.id, code: j.pickup_code, name: j.settings?.customer_name || "A customer" }));
      setFresh((f) => [...list, ...f]); beep();
      if (document.hidden) startFlash(list.length);
      if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        list.forEach((j) => { try { const n = new Notification("New print request", { body: `${j.name} sent a request. Code ${j.code}.`, tag: j.id, requireInteraction: true }); n.onclick = () => { window.focus(); location.href = "/dashboard/jobs"; n.close(); }; } catch {} });
      }
      if (path === "/dashboard/jobs") router.refresh();
    }
    poll(); const t = setInterval(poll, 10000);
    return () => { alive = false; clearInterval(t); stop(); };
  }, [path, router]);
  async function enable() { const p = await Notification.requestPermission(); setPerm(p); beep(); }
  return (<>
    {perm === "default" && <div className="panel" style={{ margin: "12px 24px", flexDirection: "row", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
      <span>Get an alert on this computer when a new print request comes in.</span><button className="pill" onClick={enable}>Turn on alerts</button></div>}
    {perm === "denied" && <div className="panel muted" style={{ margin: "12px 24px" }}>Alerts are blocked in this browser. Tap the lock icon next to the address, allow Notifications, and reload. A sound and a flashing tab title still work.</div>}
    {fresh.length > 0 && <div className="panel" role="alert" style={{ margin: "12px 24px", flexDirection: "row", alignItems: "center", gap: 12, flexWrap: "wrap", borderColor: "#16a34a" }}>
      <b>New request{fresh.length > 1 ? "s" : ""}: {fresh.map((j) => `${j.name} (code ${j.code})`).join(", ")}</b>
      <a className="pill" href="/dashboard/jobs" onClick={() => setFresh([])}>Open requests</a><button className="ghost" onClick={() => setFresh([])}>Dismiss</button></div>}
  </>);
}
