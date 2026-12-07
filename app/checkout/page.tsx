import { ArrowLeft, ArrowUpRight } from 'lucide-react'
import Image from 'next/image'

import { INSTAGRAM_URL, whatsappLink } from '@/lib/contact'
import { siteAsset } from '@/lib/site'
import { InstagramIcon, WhatsAppIcon } from '@/lib/social-icons'

const instagramUrl = INSTAGRAM_URL
const whatsappUrl = whatsappLink('Hola, vi Mioki 3D y quisiera información sobre sus productos.')

export default function CheckoutPage() {
  return (
    <main className="flex min-h-screen flex-col bg-[#fbf5eb] text-[#39261c]">
      <header className="mx-auto flex w-full max-w-7xl items-center justify-between px-5 py-5 sm:px-8 lg:px-12">
        <a href="/" className="inline-flex items-center gap-3 text-lg font-black tracking-[-0.06em] text-[#511e2a]">
          <Image
            src={siteAsset('/images/brand/mioki-logo.png')}
            alt=""
            width={48}
            height={48}
            className="size-12 rounded-full object-cover"
          />
          <span>
            MIOKI <span className="text-sm font-semibold tracking-normal">STUDIO</span>
          </span>
        </a>
        <a href="/" className="inline-flex items-center gap-2 text-sm font-medium text-[#511e2a] hover:opacity-65">
          <ArrowLeft className="size-4" aria-hidden="true" />
          Volver al inicio
        </a>
      </header>
      <section className="flex flex-1 items-center justify-center px-5 py-16">
        <div className="max-w-xl text-center">
          <span className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-[#511e2a] text-[#fbf5eb]">
            <WhatsAppIcon className="size-7" />
          </span>
          <p className="mt-8 text-xs font-bold tracking-[0.25em] text-[#9c4d58] uppercase">Compra directa</p>
          <h1 className="mt-4 text-4xl leading-[1.02] font-bold tracking-[-0.06em] text-[#511e2a] sm:text-6xl">
            Hablemos por WhatsApp.
          </h1>
          <p className="mt-5 text-base leading-7 text-[#806d67]">
            Escríbenos y te ayudamos con información sobre nuestros objetos para casa, oficina y organización.
          </p>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-8 inline-flex items-center gap-3 rounded-full bg-[#511e2a] px-7 py-4 text-sm font-semibold text-[#fbf5eb] transition hover:-translate-y-0.5 hover:bg-[#71323e]"
          >
            <WhatsAppIcon className="size-4" />
            Escribir al +57 318 540 4038
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </a>
          <a
            href={instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mx-auto mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#806d67] hover:text-[#9c4d58]"
          >
            <InstagramIcon className="size-4" />
            También puedes encontrarnos en Instagram
          </a>
        </div>
      </section>
      <footer className="px-5 py-6 text-center text-xs tracking-[0.2em] text-[#806d67]">MIOKI 3D STUDIO</footer>
    </main>
  )
}
