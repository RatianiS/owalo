import Link from "next/link";
import { buttonClass } from "@/components/admin/styles";

/** An address of the panel that nothing answers: a product or an order that is no longer there. */
export default function AdminNotFound() {
  return (
    <div className="flex flex-col items-center px-4 py-20 text-center">
      <p aria-hidden className="text-7xl leading-none font-extrabold text-line tabular-nums">
        404
      </p>
      <h1 className="mt-6 text-2xl font-bold text-balance">ეს გვერდი ვერ მოიძებნა</h1>
      <p className="mt-2 max-w-md text-sm text-slate">შესაძლოა პროდუქტი ან შეკვეთა წაიშალა, ან ბმული მოძველდა.</p>
      <Link href="/admin" prefetch={false} className={`${buttonClass("primary")} mt-6`}>
        მიმოხილვაზე დაბრუნება
      </Link>
    </div>
  );
}
