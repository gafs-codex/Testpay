import { redirect } from "next/navigation";
import AdminNav from "@/components/AdminNav";
import { AdminRoleProvider } from "@/components/AdminRoleContext";
import { getAdminRole } from "@/lib/auth";

export default async function AdminLayout({ children }) {
    const role = await getAdminRole();
    if (!role) {
        redirect("/wallet");
    }

    return (
        <AdminRoleProvider role={role}>
            <div className="flex flex-col lg:flex-row">
                <AdminNav />
                <div className="min-w-0 flex-1">{children}</div>
            </div>
        </AdminRoleProvider>
    );
}