"use client";
import { useEffect, useState } from "react";
export default function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => { setDark(document.documentElement.dataset.theme === "dark"); }, []);
  function flip() {
    const next = !dark; setDark(next);
    document.documentElement.dataset.theme = next ? "dark" : "light";
    try { localStorage.setItem("theme", next ? "dark" : "light"); } catch {}
  }
  return <button type="button" className="themebtn noprint" onClick={flip} aria-label="Toggle dark mode" aria-pressed={dark}>{dark ? "Light mode" : "Dark mode"}</button>;
}
