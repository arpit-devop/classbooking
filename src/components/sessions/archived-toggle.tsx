import Link from "next/link";
import { buttonClass } from "@/components/ui/button";

/**
 * Switch sessions of archived classes on or off in a session list. Shows how
 * many the list is leaving out, and disappears when there are none to show.
 */
export function ArchivedToggle({
  show,
  count,
  href,
  size = "md",
  className,
}: {
  show: boolean;
  count: number;
  href: string;
  size?: "sm" | "md";
  className?: string;
}) {
  if (!show && !count) return null;
  return (
    <Link href={href} className={buttonClass(show ? "primary" : "outline", size, className)}>
      {show ? "Hide archived" : `Show archived (${count})`}
    </Link>
  );
}
