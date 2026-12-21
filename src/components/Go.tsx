"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ComponentProps } from "react";
import { DEMO, url } from "@/lib/nav";

/** next/link on the live site; a plain link in the static demo copy. */
export default function Go({ href, ...rest }: ComponentProps<typeof Link> & { href: string }) {
  if (DEMO) {
    return <a href={url(href)} {...(rest as ComponentProps<"a">)} />;
  }
  return <Link href={href} {...rest} />;
}

export function useNav() {
  const router = useRouter();
  return {
    push: (p: string) => (DEMO ? window.location.assign(url(p)) : router.push(p)),
  };
}
