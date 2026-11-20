import { notFound } from "next/navigation";

// Catches every address no other page answers, so that it gets the site's own
// "not found" page — in the visitor's language, inside the usual layout.
export default function UnknownPage() {
  notFound();
}
