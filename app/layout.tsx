import "./globals.css";
import ThemeToggle from "./ThemeToggle";
export const metadata = { title: "PrintNaka", description: "QR-based smart printing for print shops", verification: { google: "6cepXSqpllOPCHLssOrDnk2HhakXzQ5p376E-qtuLy4" } };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en" suppressHydrationWarning><head>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500&family=Instrument+Serif&display=swap" rel="stylesheet" />
  <script dangerouslySetInnerHTML={{ __html: "try{var t=localStorage.getItem('theme');if(t)document.documentElement.dataset.theme=t}catch(e){}" }} />
  </head><body>{children}<ThemeToggle /></body></html>);
}
