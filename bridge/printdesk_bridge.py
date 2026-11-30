#!/usr/bin/env python3
"""PrintDesk print bridge. Sends approved jobs to ANY printer your computer can already print to.
Uses only the computer's own print system (Windows print / macOS+Linux CUPS). No printer drivers inside.
Run:  python printdesk_bridge.py            (first time asks for the pairing code)
      python printdesk_bridge.py --test     (prints a test page)"""
import json, os, platform, secrets, subprocess, sys, tempfile, time, urllib.request, urllib.error
SUPABASE_URL = "__SUPABASE_URL__"
KEY = "__SUPABASE_KEY__"
CFG = os.path.join(os.path.expanduser("~"), ".printdesk_bridge.json")
OS = platform.system()

def rpc(fn, body):
    req = urllib.request.Request(f"{SUPABASE_URL}/rest/v1/rpc/{fn}", data=json.dumps(body).encode(),
        headers={"apikey": KEY, "Authorization": f"Bearer {KEY}", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            t = r.read().decode(); return json.loads(t) if t else None
    except urllib.error.HTTPError as e:
        raise RuntimeError(e.read().decode()[:300])

def download(path, dest):
    req = urllib.request.Request(f"{SUPABASE_URL}/storage/v1/object/print-files/{path}", headers={"apikey": KEY, "Authorization": f"Bearer {KEY}"})
    with urllib.request.urlopen(req, timeout=120) as r, open(dest, "wb") as f: f.write(r.read())

def list_printers():
    try:
        if OS == "Windows":
            out = subprocess.run(["powershell", "-NoProfile", "-Command", "Get-Printer | Select -Expand Name"], capture_output=True, text=True).stdout
            return [l.strip() for l in out.splitlines() if l.strip()]
        out = subprocess.run(["lpstat", "-e"], capture_output=True, text=True).stdout
        return [l.strip() for l in out.splitlines() if l.strip()]
    except Exception: return []

def print_file(path, printer, s):
    copies = int(s.get("copies") or 1)
    if OS == "Windows":
        # Uses the file's default app. Works for PDF/images/Word if one is installed. Copies are repeated.
        for _ in range(copies):
            subprocess.run(["powershell", "-NoProfile", "-Command", f'Start-Process -FilePath "{path}" -Verb PrintTo -ArgumentList \'"{printer}"\' -Wait'], check=True, timeout=300)
        return
    cmd = ["lp", "-d", printer, "-n", str(copies), "-o", "sides=two-sided-long-edge" if s.get("sides") == "double" else "sides=one-sided"]
    if s.get("color") != "color": cmd += ["-o", "print-color-mode=monochrome"]
    if s.get("paper"): cmd += ["-o", f"media={s['paper']}"]
    if s.get("pages"): cmd += ["-o", f"page-ranges={s['pages']}"]
    subprocess.run(cmd + [path], check=True, timeout=120)

def pair():
    code = input("Type the 8-digit pairing code from your PrintDesk dashboard: ").strip()
    token = secrets.token_hex(24)
    name = input("Name this computer (e.g. Front desk PC): ").strip() or platform.node()
    try: shop = rpc("bridge_pair", {"p_code": code, "p_name": name, "p_token": token})
    except RuntimeError as e: sys.exit("Too many wrong codes. Wait 10 minutes and try again." if "too_many" in str(e) else f"Could not pair: {e}")
    if not shop: sys.exit("That code is wrong or has expired. Get a new code in your PrintDesk dashboard (Printer tab).")
    printers = list_printers()
    print("Printers found:", *[f"\n  {i+1}. {p}" for i, p in enumerate(printers)] or ["\n  (none found)"])
    pick = input("Choose a printer number (or type its name): ").strip()
    printer = printers[int(pick)-1] if pick.isdigit() and 0 < int(pick) <= len(printers) else pick
    cfg = {"token": token, "printer": printer}
    json.dump(cfg, open(CFG, "w")); print(f"Connected to {shop}. Printer: {printer}"); return cfg

def test_page(printer):
    p = os.path.join(tempfile.gettempdir(), "printdesk_test.txt")
    open(p, "w").write("PrintDesk test page\nIf you can read this, your printer is connected.\n")
    print_file(p, printer, {"copies": 1}); print("Test page sent to", printer)

def main():
    cfg = json.load(open(CFG)) if os.path.exists(CFG) else pair()
    if "--test" in sys.argv: return test_page(cfg["printer"])
    if "--reset" in sys.argv: os.remove(CFG); return print("Pairing cleared.")
    if input("Send a test page now? (y/n): ").lower().startswith("y"): test_page(cfg["printer"])
    print("Bridge running. Leave this window open. Press Ctrl+C to stop.")
    while True:
        try:
            job = rpc("bridge_next_job", {"p_token": cfg["token"]})
            if job:
                print("Printing request", job["pickup_code"])
                ok, msg = True, None
                try:
                    for f in job["files"]:
                        dest = os.path.join(tempfile.mkdtemp(), os.path.basename(f["path"]))
                        download(f["path"], dest); print_file(dest, cfg["printer"], job["settings"])
                except Exception as e: ok, msg = False, f"Printer problem: {e}"[:300]; print(msg)
                rpc("bridge_finish_job", {"p_token": cfg["token"], "p_job": job["job_id"], "p_ok": ok, "p_msg": msg})
                continue
        except Exception as e: print("Waiting (", str(e)[:100], ")")
        time.sleep(5)
if __name__ == "__main__":
    try: main()
    except KeyboardInterrupt: print("Stopped.")
