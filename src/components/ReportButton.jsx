"use client";

import { useState } from "react";
import ReportDialog from "@/components/ReportDialog";

export default function ReportButton({ kind, id, className }) {
    const [open, setOpen] = useState(false);

    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
                className={className ?? "cursor-pointer text-xs text-muted-foreground transition-colors hover:text-destructive"}
            >
                Report a problem
            </button>
            {open && <ReportDialog kind={kind} id={id} onClose={() => setOpen(false)} />}
        </>
    );
}