"use client";

import { useState } from "react";
import { Check, RefreshCw } from "lucide-react";
import { refreshSite } from "@/app/admin/actions";
import { cn } from "@/lib/cn";
import { Button, ErrorNote } from "./ui";
import { useAction } from "./use-action";

/** Makes the shop's pages read the catalogue from the database again, now. */
export function RefreshSiteButton() {
  const { pending, error, run } = useAction();
  const [done, setDone] = useState(false);

  return (
    <div className="space-y-3">
      <Button
        look="outline"
        disabled={pending}
        onClick={async () => {
          setDone(false);
          if (await run(refreshSite)) setDone(true);
        }}
      >
        {done ? <Check aria-hidden className="size-4" /> : <RefreshCw aria-hidden className={cn("size-4", pending && "animate-spin")} />}
        {pending ? "ახლდება…" : done ? "საიტი განახლდა" : "საიტის განახლება"}
      </Button>
      {error && <ErrorNote>{error}</ErrorNote>}
    </div>
  );
}
