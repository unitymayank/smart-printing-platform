export default async function Done({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ pc?: string }> }) {
  const { code } = await params;
  const { pc } = await searchParams;
  const ok = pc && /^\d{6}$/.test(pc);
  return (<main className="authwrap"><div className="authcard">
    <h2>Submitted &#10003;</h2>
    {ok && <><p>Your pickup code:</p><p className="h2 mono">{pc}</p><p><a href={`/p/${code}/status?pc=${pc}`}>Check status later</a></p><p className="muted">Take a screenshot. Show this code at the shop. The owner has your request. Nothing prints until the owner approves it.</p></>}
  </div></main>);
}
