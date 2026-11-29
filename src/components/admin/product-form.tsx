"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { createProduct } from "@/app/admin/products/actions";
import type { AdminCategory } from "@/lib/admin/types";
import { COLOR, SIZE } from "@/lib/catalog";
import { cn } from "@/lib/cn";
import { ProductFields, emptyProduct, toProductInput } from "./product-fields";
import { buttonClass, focusRing } from "./styles";
import { Button, ErrorNote, PageHeader, Panel } from "./ui";
import { useAction } from "./use-action";
import { VariantFields, emptyVariant, toVariantInput } from "./variant-fields";

/** What a new product's first variant is asked: the two options nearly everything in the shop has. */
const FIRST_OPTIONS = [SIZE, COLOR];

/** The page that adds a product of the shop's own: the product, and the first of its variants. */
export function ProductForm({ categories }: { categories: AdminCategory[] }) {
  const router = useRouter();
  const [product, setProduct] = useState(emptyProduct);
  const [variant, setVariant] = useState(() => emptyVariant(FIRST_OPTIONS));
  const { pending, error, run } = useAction();
  // Stays true while the new product's page loads: the button must not offer a second one meanwhile.
  const [created, setCreated] = useState(false);

  return (
    <form
      className="mx-auto max-w-3xl space-y-5"
      onSubmit={async (event) => {
        event.preventDefault();
        const done = await run(() => createProduct(toProductInput(product), toVariantInput(variant)));
        if (!done?.data) return;
        setCreated(true);
        // Its own page is where the other colours and sizes are added.
        router.push(`/admin/products/${done.data.handle}`);
      }}
    >
      <Link href="/admin/products" prefetch={false} className={cn("inline-flex items-center gap-1.5 rounded-sm text-sm hover:underline", focusRing)}>
        <ArrowLeft aria-hidden className="size-4" />
        პროდუქტები
      </Link>
      <PageHeader
        title="პროდუქტის დამატება"
        text="საკუთარი პროდუქტი, რომელიც Owala-ს კატალოგში არ არის. სინქრონიზაცია მას არასდროს შეეხება."
      />

      <Panel title="პროდუქტი">
        <ProductFields draft={product} onChange={setProduct} categories={categories} />
      </Panel>

      <Panel title="პირველი ვარიანტი" note="სხვა ფერებსა და ზომებს შემდეგ გვერდზე დაამატებ">
        <VariantFields draft={variant} onChange={setVariant} names={FIRST_OPTIONS} />
      </Panel>

      {error && <ErrorNote>{error}</ErrorNote>}

      <div className="flex flex-wrap justify-end gap-2">
        <Link href="/admin/products" prefetch={false} className={buttonClass("quiet")}>
          გაუქმება
        </Link>
        <Button type="submit" look="primary" disabled={pending || created}>
          {pending || created ? "ინახება…" : "დამატება"}
        </Button>
      </div>
    </form>
  );
}
