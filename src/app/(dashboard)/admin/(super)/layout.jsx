import { redirect } from "next/navigation";
import { getAdminRole } from "@/lib/auth";

export default async function SuperLayout({ children }) {
    if ((await getAdminRole()) !== "super") {
        redirect("/admin/disputes");
    }
    return children;
}