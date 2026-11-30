"use client";
export default function Err({ reset }: { error: Error; reset: () => void }) {
  return (<main className="authwrap"><div className="authcard"><h2>Something went wrong</h2>
    <p className="err">Your request was not sent. The files may be too large, or the connection dropped.</p>
    <button className="pill" onClick={() => reset()}>Try again</button></div></main>);
}
