import { redirect } from "next/navigation";
// Public sign up is closed: new shop owners are created by the platform admin.
export default function Page() { redirect("/login"); }
