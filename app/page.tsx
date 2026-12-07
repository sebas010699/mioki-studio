import { ArrowDownRight, ArrowRight, ArrowUpRight } from 'lucide-react'
import Image from 'next/image'

import { INSTAGRAM_URL, whatsappLink } from '@/lib/contact'
import { InstagramIcon, WhatsAppIcon } from '@/lib/social-icons'
import { siteAsset } from '@/lib/site'

const instagramUrl = INSTAGRAM_URL
const whatsappUrl = whatsappLink('Hola, vi Mioki 3D y quisiera información sobre sus productos.')
const logoImage = '/images/brand/mioki-logo.png'
const seasonalProducts = [
  {
    name: 'Set navideño',
    category: 'Home & office',
    image: '/images/products/set-navideno.png',
    alt: 'Set navideño con figuras decorativas de jengibre, árbol y Santa',
    message: 'Hola, quiero conocer más sobre el set navideño de Mioki 3D.',
  },
  {
    name: 'Árboles decorativos',
    category: 'Decoración',
    image: '/images/products/arboles-navidenos.png',
    alt: 'Dos árboles decorativos verdes con estrellas doradas',
    message: 'Hola, quiero conocer más sobre los árboles decorativos de Mioki 3D.',
  },
  {
    name: 'Mini colección navideña',
    category: 'Accesorios',
    image: '/images/products/coleccion-navidad.png',
    alt: 'Colección de pequeñas figuras navideñas para decorar',
    message: 'Hola, quiero conocer más sobre la mini colección navideña de Mioki 3D.',
  },
]
const features = [
  {
    number: '01',
    title: 'Home & office',
    text: 'Ideas prácticas para acompañar tus espacios y tu rutina.',
  },
  {
    number: '02',
    title: 'Organización',
    text: 'Pequeñas soluciones para mantener cada cosa en su lugar.',
  },
  {
    number: '03',
    title: 'Accesorios',
    text: 'Objetos funcionales con personalidad y detalles únicos.',
  },
]

export default function HomePage() {
  return (
    <main className="mioki-page overflow-hidden">
      <header className="mioki-header">
        <a href="#inicio" className="mioki-brand" aria-label="Mioki 3D, inicio">
          <Image
            src={siteAsset(logoImage)}
            alt="Logotipo Mioki"
            width={68}
            height={68}
            className="mioki-brand-logo"
            priority
          />
          <span>
            <strong>MIOKI</strong>
            <small>3D STUDIO</small>
          </span>
        </a>

        <nav className="mioki-nav" aria-label="Navegación principal">
          <a href="#universo">La marca</a>
          <a href="#catalogo">Producto</a>
          <a href="#contacto">Contacto</a>
        </nav>

        <a className="mioki-header-cta" href={whatsappUrl} target="_blank" rel="noopener noreferrer">
          <WhatsAppIcon />
          <span>Hablemos</span>
          <ArrowUpRight aria-hidden="true" />
        </a>
      </header>

      <section id="inicio" className="mioki-hero">
        <div className="mioki-hero-copy">
          <p className="mioki-eyebrow mioki-enter mioki-enter-1">
            <span />
            HOME & OFFICE · ORGANIZACIÓN · ACCESORIOS
          </p>
          <h1 className="mioki-enter mioki-enter-2">
            Diseño para
            <br />
            lo <em>cotidiano.</em>
          </h1>
          <p className="mioki-hero-description mioki-enter mioki-enter-3">
            Objetos que resuelven necesidades cotidianas ✨
          </p>
          <div className="mioki-hero-actions mioki-enter mioki-enter-4">
            <a className="mioki-button mioki-button-dark" href={whatsappUrl} target="_blank" rel="noopener noreferrer">
              <WhatsAppIcon />
              Escríbenos por WhatsApp
              <ArrowUpRight aria-hidden="true" />
            </a>
            <a
              className="mioki-button mioki-button-outline"
              href={instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <InstagramIcon />
              Instagram
            </a>
          </div>
          <div className="mioki-social-note">
            Síguenos en <a href={instagramUrl} target="_blank" rel="noopener noreferrer">@mioki_3d</a>
          </div>
        </div>

        <div className="mioki-hero-art">
          <Image
            src={siteAsset('/images/products/osito-navideno.png')}
            alt="Osito decorativo con gorro navideño, diseñado como accesorio para el hogar"
            width={823}
            height={577}
            className="mioki-hero-photo"
            sizes="(max-width: 760px) 100vw, 48vw"
            preload
          />
          <div className="mioki-art-kicker">DISEÑO ÚTIL, HECHO CON CREATIVIDAD</div>
          <div className="mioki-art-orbit mioki-art-orbit-one" />
          <div className="mioki-art-orbit mioki-art-orbit-two" />
          <div className="mioki-photo-note mioki-float">
            <span>OBJETOS PARA</span>
            <strong>tu día a día</strong>
          </div>
          <span className="mioki-art-star mioki-art-star-one">✳</span>
          <span className="mioki-art-star mioki-art-star-two">✦</span>
          <div className="mioki-art-caption">
            <span>IDEAS PARA TODOS LOS DÍAS</span>
            <span>Conoce Mioki</span>
          </div>
        </div>
      </section>

      <section id="universo" className="mioki-intro">
        <div className="mioki-intro-heading">
          <p className="mioki-section-label">MIOKI 3D</p>
          <h2>
            Objetos que resuelven
            <br />
            necesidades <em>cotidianas.</em>
          </h2>
        </div>
        <div className="mioki-intro-copy">
          <p>
            Creamos objetos pensados para ser útiles, organizar mejor y sumar un toque especial a tu casa,
            oficina y rutina.
          </p>
          <div className="mioki-category-tags" aria-label="Líneas de productos">
            <span>Home &amp; office</span>
            <span>Organización</span>
            <span>Accesorios</span>
          </div>
        </div>
      </section>

      <section id="catalogo" className="mioki-gallery mioki-product-showcase" aria-labelledby="mioki-gallery-title">
        <div className="mioki-gallery-heading">
          <div>
            <p className="mioki-section-label">IDEAS DE TEMPORADA</p>
            <h2 id="mioki-gallery-title">
              Detalles que
              <br />
              llenan de <em>magia.</em>
            </h2>
          </div>
          <a href={instagramUrl} target="_blank" rel="noopener noreferrer" className="mioki-text-link">
            Conoce más en Instagram
            <ArrowUpRight aria-hidden="true" />
          </a>
        </div>
        <div className="mioki-seasonal-grid">
          {seasonalProducts.map((product) => (
            <article key={product.name} className="mioki-seasonal-card">
              <div className="mioki-seasonal-image">
                <Image
                  src={siteAsset(product.image)}
                  alt={product.alt}
                  width={823}
                  height={577}
                  sizes="(max-width: 760px) 100vw, 33vw"
                />
                <span className="mioki-product-tag">{product.category}</span>
              </div>
              <div className="mioki-seasonal-copy">
                <h3>{product.name}</h3>
                <a
                  href={whatsappLink(product.message)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Consultar por ${product.name} en WhatsApp`}
                >
                  <WhatsAppIcon />
                  <span>Consultar producto</span>
                  <ArrowUpRight aria-hidden="true" />
                </a>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="mioki-details">
        <div className="mioki-details-heading">
          <p className="mioki-section-label">EL TOQUE MIOKI</p>
          <h2>Diseñado para<br />sacarte una <em>sonrisa.</em></h2>
        </div>
        <div className="mioki-feature-list">
          {features.map((feature) => (
            <article key={feature.number} className="mioki-feature-row">
              <span className="mioki-feature-number">{feature.number}</span>
              <div>
                <h3>{feature.title}</h3>
                <p>{feature.text}</p>
              </div>
              <ArrowDownRight aria-hidden="true" />
            </article>
          ))}
        </div>
      </section>

      <section id="contacto" className="mioki-contact">
        <div className="mioki-contact-orb" aria-hidden="true" />
        <p className="mioki-section-label">¿BUSCAS ALGO PARA TU ESPACIO?</p>
        <h2>
          Cuéntanos qué
          <br />
          necesitas <em>resolver.</em>
        </h2>
        <p className="mioki-contact-copy">Escríbenos y conversemos sobre los productos Mioki.</p>
        <div className="mioki-contact-actions">
          <a className="mioki-button mioki-button-gold" href={whatsappUrl} target="_blank" rel="noopener noreferrer">
            <WhatsAppIcon />
            WhatsApp · +57 318 540 4038
            <ArrowUpRight aria-hidden="true" />
          </a>
          <a className="mioki-contact-instagram" href={instagramUrl} target="_blank" rel="noopener noreferrer">
            <InstagramIcon />
            <span>@mioki_3d</span>
            <ArrowRight aria-hidden="true" />
          </a>
        </div>
      </section>

      <footer className="mioki-footer">
        <a href="#inicio" className="mioki-footer-brand">
          <Image
            src={siteAsset(logoImage)}
            alt=""
            width={48}
            height={48}
            className="mioki-footer-logo"
          />
          <span>MIOKI <small>3D STUDIO</small></span>
        </a>
        <p>Ideas que toman forma.</p>
        <div className="mioki-footer-socials">
          <a href={instagramUrl} target="_blank" rel="noopener noreferrer" aria-label="Instagram Mioki 3D">
            <InstagramIcon />
          </a>
          <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp Mioki 3D">
            <WhatsAppIcon />
          </a>
        </div>
      </footer>

      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Escríbenos por WhatsApp al +57 318 540 4038"
        className="mioki-whatsapp-float"
      >
        <WhatsAppIcon />
        <span>WhatsApp</span>
      </a>
    </main>
  )
}
