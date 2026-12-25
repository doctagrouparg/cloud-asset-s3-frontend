import type { Metadata } from "next";
import { Shell } from "@/components/shell";
import { NotFoundState } from "@/components/states";

export const metadata: Metadata = { title: "No existe" };

export default function NotFound() {
  return (
    <Shell>
      <NotFoundState />
    </Shell>
  );
}
