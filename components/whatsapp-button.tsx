import { whatsappLink } from '@/lib/contact'
import { WhatsAppIcon } from '@/lib/social-icons'

export { whatsappLink, WHATSAPP_NUMBER } from '@/lib/contact'

export function WhatsAppButton() {
  return (
    <a
      href={whatsappLink('Hola, quisiera recibir información sobre los productos Mioki 3D.')}
      target="_blank"
      rel="noopener noreferrer"
      className="fixed right-5 bottom-5 z-40 flex size-14 items-center justify-center rounded-full bg-[#493329] text-[#fffaf0] shadow-lg shadow-[#39261c]/25 transition hover:bg-[#754934] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d5a333]"
    >
      <WhatsAppIcon className="size-6" />
      <span className="sr-only">Escríbenos por WhatsApp</span>
    </a>
  )
}
