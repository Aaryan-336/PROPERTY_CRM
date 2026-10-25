/**
 * The message sent from the WhatsApp button on a lead. `{name}` becomes the
 * lead's first name. Edit this one string to change what every button sends.
 */
export const WHATSAPP_MESSAGE =
  "Hi {name}, this is Balaji Realty. Thanks for your enquiry. When would be a good time to talk?";

/** Digits only, with India's +91 added to a bare 10-digit mobile number. */
function waNumber(phone: string): string | null {
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length === 10) digits = `91${digits}`;
  return digits.length >= 11 && digits.length <= 15 ? digits : null;
}

/** A wa.me link that opens a chat with the lead and the message ready to send,
 *  or null when the lead has no usable number (or it is hidden by masking). */
export function whatsappLink(
  phone: string | null | undefined,
  firstName: string | null | undefined,
): string | null {
  const number = phone ? waNumber(phone) : null;
  if (!number) return null;
  const text = WHATSAPP_MESSAGE.replaceAll("{name}", firstName?.trim() || "there");
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}
