import Image from 'next/image'
import { ArrowDownRight } from 'lucide-react'

import { siteAsset } from '@/lib/site'

const snowflakes = Array.from({ length: 22 }, (_, index) => ({
  id: index,
  left: `${(index * 37) % 100}%`,
  delay: `${-((index * 17) % 240) / 10}s`,
  duration: `${12 + ((index * 7) % 13)}s`,
  size: `${9 + ((index * 11) % 12)}px`,
}))

const christmasCharacters = [
  {
    name: 'Osito de Navidad',
    image: '/images/products/osito-navideno.png',
    alt: 'Osito navideño tejido para decorar',
  },
  {
    name: 'Figuras festivas',
    image: '/images/products/set-navideno.png',
    alt: 'Set de personajes navideños decorativos',
  },
  {
    name: 'Pequeños amigos',
    image: '/images/products/coleccion-navidad.png',
    alt: 'Colección de personajes navideños',
  },
]

export function ChristmasSnowfall() {
  return (
    <div className="mioki-snowfall" aria-hidden="true">
      {snowflakes.map((flake) => (
        <span
          key={flake.id}
          className="mioki-snowflake"
          style={{
            left: flake.left,
            animationDelay: flake.delay,
            animationDuration: flake.duration,
            fontSize: flake.size,
          }}
        >
          ❄
        </span>
      ))}
    </div>
  )
}

export function ChristmasCharacterShelf() {
  return (
    <section className="mioki-holiday-shelf" aria-labelledby="mioki-holiday-title">
      <div className="mioki-holiday-copy">
        <p>✨ EDICIÓN ESPECIAL DE NAVIDAD ✨</p>
        <h2 id="mioki-holiday-title">
          Pequeños personajes,
          <br />
          grandes <em>sonrisas.</em>
        </h2>
        <span>
          Encuentra detalles y figuras para regalar, decorar y llenar de alegría cada rincón.
        </span>
        <a href="#catalogo">
          Descubrir colección <ArrowDownRight aria-hidden="true" />
        </a>
      </div>
      <div className="mioki-holiday-characters" aria-label="Personajes de la colección navideña">
        {christmasCharacters.map((character, index) => (
          <figure key={character.name} className={`mioki-holiday-character mioki-holiday-character-${index + 1}`}>
            <Image
              src={siteAsset(character.image)}
              alt={character.alt}
              width={320}
              height={360}
              sizes="(max-width: 760px) 28vw, 14vw"
            />
            <figcaption>{character.name}</figcaption>
          </figure>
        ))}
        <span className="mioki-holiday-sparkle mioki-holiday-sparkle-one" aria-hidden="true">
          ✦
        </span>
        <span className="mioki-holiday-sparkle mioki-holiday-sparkle-two" aria-hidden="true">
          ✳
        </span>
      </div>
    </section>
  )
}
