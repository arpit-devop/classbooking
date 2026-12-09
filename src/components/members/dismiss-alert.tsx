"use client";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { useMutation } from "@/components/ui/use-mutation";
import { api } from "@/lib/api";

export function DismissAlert({ memberId, name }: { memberId: number; name: string }) {
  const { run, pending, error } = useMutation();
  const { toast } = useToast();
  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        variant="secondary"
        size="sm"
        loading={pending}
        onClick={async () => {
          const ok = await run(() => api(`/alerts/${memberId}/dismiss`, { method: "POST" }));
          if (ok) toast(`Alert for ${name} dismissed · it returns if a new expiry date comes due`);
        }}
      >
        Dismiss
      </Button>
      {error ? <p role="alert" className="text-caption text-danger">{error}</p> : null}
    </div>
  );
}
