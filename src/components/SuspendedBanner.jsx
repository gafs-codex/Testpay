export default function SuspendedBanner({ reason }) {
    return (
        <div role="alert" className="bg-destructive px-4 py-2 text-center text-xs font-medium text-white">
            Your account is suspended{reason ? `: ${reason}` : ""}. You can view your wallet, but you can't send,
            pay or claim. Contact support to have it reviewed.
        </div>
    );
}