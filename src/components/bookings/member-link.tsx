"use client";
import { Copy, ExternalLink } from "lucide-react";
import { useState } from "react";
import { Button, buttonClass } from "@/components/ui/button";
import { ErrorBanner } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";

/** The member's private link, for staff to paste into a message. */
export function MemberLink({ token, waitlisted }: { token: string; waitlisted: boolean }) {
  const { toast } = useToast();
  const [error, setError] = useState<string | null>(null);
  const path = `/b/${token}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.origin + path);
      setError(null);
      toast("Link copied");
    } catch {
      setError("Your browser blocked copying. Open the link and copy its address instead.");
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div>
        <h2 className="text-h3">Member&apos;s link</h2>
        <p className="text-small text-ink-muted mt-1">
          Shows this booking&apos;s status{waitlisted ? " and waitlist position" : ""} without signing in. Anyone with
          the link can open it, so send it only to the member.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={copy}>
          <Copy size={16} aria-hidden /> Copy link
        </Button>
        <a href={path} target="_blank" rel="noreferrer" className={buttonClass("outline")}>
          <ExternalLink size={16} aria-hidden /> Open
        </a>
      </div>
      <ErrorBanner message={error} />
    </div>
  );
}
