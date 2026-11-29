import DashboardNavbar from "@/components/DashboardNavbar";
import OfflineBanner from "@/components/OfflineBanner";
import SuspendedBanner from "@/components/SuspendedBanner";
import { getAdminRole, getCurrentUser, getMyStatus } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function DashboardLayout({ children }) {
    const user = await getCurrentUser();

    if (!user) {
        redirect("/login");
    }

    const [role, status] = await Promise.all([getAdminRole(), getMyStatus()]);

    return (
        <>
            <OfflineBanner />
            {status.suspended && <SuspendedBanner reason={status.reason} />}
            <DashboardNavbar email={user.email} isAdmin={role !== null} />
            {children}
        </>
    );
}