import { Spinner } from "@/components/spinner";

export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="flex min-h-[60vh] items-center justify-center">
      <Spinner size={32} className="text-text-dim" />
    </div>
  );
}
