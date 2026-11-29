import Link from "next/link";
import ApiKeysPanel from "@/components/ApiKeysPanel";
import WebhookPanel from "@/components/WebhookPanel";
import ProfileForm from "@/components/ProfileForm";

export default function Developer() {
    return (
        <main className="mx-auto w-full max-w-[1440px] space-y-6 px-6 py-8 lg:px-8">
            <div className="flex items-end justify-between">
                <h1 className="text-2xl font-semibold">Developers</h1>
                <Link href="/docs" className="text-sm font-medium text-primary underline-offset-4 hover:underline">
                    Read the docs →
                </Link>
            </div>

            <ApiKeysPanel />
            <WebhookPanel />
            <ProfileForm />
        </main>
    );
}