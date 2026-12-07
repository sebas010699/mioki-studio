export const INSTAGRAM_URL = 'https://www.instagram.com/mioki_3d/'
export const WHATSAPP_NUMBER = '573185404038'

export function whatsappLink(message: string) {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`
}
