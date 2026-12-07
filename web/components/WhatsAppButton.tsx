import type { Contact } from "@/lib/types";
import { whatsappLink } from "@/lib/whatsapp";
import { loadWhatsAppSetup } from "@/lib/whatsapp-setup";

/** Opens WhatsApp (app or web) on the lead's number with the firm's message
 *  filled in for them. Which WhatsApp account sends it is whichever one is
 *  signed in on the device that taps it. */
export async function WhatsAppButton({
  contact,
  label,
  className = "",
}: {
  contact: Contact;
  label?: string;
  className?: string;
}) {
  const { template, senderName } = await loadWhatsAppSetup();
  const href = whatsappLink(template, contact, senderName);
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`WhatsApp ${contact.first_name ?? "lead"}`}
      className={`tap inline-flex items-center justify-center gap-1.5 rounded-pill bg-[#25D366] font-semibold text-white ${
        label ? "px-4 text-sm" : "h-10 w-10"
      } ${className}`}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
        <path d="M12.04 2a9.9 9.9 0 0 0-8.5 14.9L2 22l5.27-1.38A9.9 9.9 0 1 0 12.04 2Zm5.8 14.1c-.25.7-1.45 1.33-2 1.4-.52.07-1.17.1-1.9-.12a17 17 0 0 1-1.72-.64c-3-1.3-4.95-4.33-5.1-4.53-.15-.2-1.2-1.6-1.2-3.05 0-1.45.76-2.16 1.03-2.46.27-.3.6-.37.8-.37h.57c.18 0 .43-.07.67.52.25.6.85 2.07.92 2.22.07.15.12.32.02.52-.1.2-.15.32-.3.5-.15.17-.32.38-.45.51-.15.15-.3.31-.13.6.18.3.78 1.28 1.67 2.07 1.15 1.02 2.1 1.34 2.4 1.5.3.14.47.12.65-.07.17-.2.75-.87.95-1.17.2-.3.4-.25.67-.15.27.1 1.72.81 2.02.96.3.15.5.22.57.35.07.12.07.72-.18 1.42Z" />
      </svg>
      {label}
    </a>
  );
}
