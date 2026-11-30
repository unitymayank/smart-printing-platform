export default function DashLayout({ children }: { children: React.ReactNode }) {
  return (<div className="dash">
    <header className="dashbar"><a className="brand" href="/dashboard">PrintDesk</a>
      <nav><a href="/dashboard">Overview</a><a href="/dashboard/profile">Profile</a><a href="/dashboard/jobs">Requests</a><a href="/dashboard/qr">QR code</a><a href="/dashboard/printer">Printer</a>
      <form action="/auth/signout" method="post"><button className="ghost">Log out</button></form></nav></header>
    <div className="dashbody">{children}</div></div>);
}
