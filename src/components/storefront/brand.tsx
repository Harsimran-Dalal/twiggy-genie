import { GenieAvatar } from "@/components/genie/mascot";
import Link from "next/link";

export function Brand() {
  return (
    <Link
      href="/"
      aria-label="Twiggy Genie home"
      className="inline-flex w-fit shrink-0 items-center gap-2.5 rounded-lg text-lg font-bold tracking-[-0.045em]"
    >
      <GenieAvatar size={42} />
      <span>
        Twiggy <span className="text-primary">Genie</span>
      </span>
    </Link>
  );
}
