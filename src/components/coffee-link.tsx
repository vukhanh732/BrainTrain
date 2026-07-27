const COFFEE_URL = process.env.NEXT_PUBLIC_BUY_ME_A_COFFEE_URL;

/**
 * Renders nothing until NEXT_PUBLIC_BUY_ME_A_COFFEE_URL is set (see .env.local.example) — there's
 * no real donation link to fall back to, and a placeholder would be a broken/fake link in prod.
 */
export function CoffeeLink({ className = "" }: { className?: string }) {
  if (!COFFEE_URL) return null;

  return (
    <a
      href={COFFEE_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-1.5 rounded-full bg-gradient-to-br from-premium-from to-premium-to px-3.5 py-1.5 text-[13px] font-bold text-[#3a1c00] transition-transform hover:-translate-y-0.5 active:scale-95 ${className}`}
    >
      <span aria-hidden>☕</span>
      Buy me a coffee
    </a>
  );
}
