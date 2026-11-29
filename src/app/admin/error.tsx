"use client";

import { useEffect } from "react";
import { Button } from "@/components/admin/ui";

/**
 * What a page of the panel shows when it could not be drawn — nearly always because the database, which
 * every page asks, could not be reached. The button asks again.
 */
export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex flex-col items-center px-4 py-20 text-center">
      <h1 className="text-2xl font-bold text-balance">მონაცემები ვერ ჩაიტვირთა</h1>
      <p className="mt-2 max-w-md text-sm text-slate">
        სავარაუდოდ ბაზასთან კავშირი ვერ დამყარდა. შეამოწმე ინტერნეტი და სცადე თავიდან.
      </p>
      <div className="mt-6">
        <Button look="primary" onClick={reset}>
          თავიდან ცდა
        </Button>
      </div>
    </div>
  );
}
