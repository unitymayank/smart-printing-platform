export default async function Done({ searchParams }: { searchParams: Promise<{ pc?: string }> }) {
  const { pc } = await searchParams;
  const ok = pc && /^\d{6}$/.test(pc);
  return (<main className="authwrap"><div className="authcard">
    <h2>Request sent</h2>
    {ok && <><p>Your pickup code:</p><p className="h2 mono">{pc}</p><p className="muted">Take a screenshot. Show this code at the shop. Nothing prints until the owner approves it.</p></>}
  </div></main>);
}
