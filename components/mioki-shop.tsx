'use client'

import Image from 'next/image'
import { ArrowUpRight, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'

import { whatsappLink } from '@/lib/contact'
import { siteAsset } from '@/lib/site'

const CART_STORAGE_KEY = 'mioki-studio-cart-v1'
const MAX_QUANTITY = 99

const PRODUCTS = [
  {
    id: 'osito-navideno',
    name: 'Osito navideño',
    category: 'Decoración',
    image: '/images/products/osito-navideno.png',
    alt: 'Osito decorativo con gorro navideño',
    description: 'Un detalle acogedor para llenar de encanto tus espacios.',
  },
  {
    id: 'set-navideno',
    name: 'Set navideño',
    category: 'Home & office',
    image: '/images/products/set-navideno.png',
    alt: 'Set navideño con figuras decorativas',
    description: 'Pequeños personajes para darle un aire especial a tu hogar.',
  },
  {
    id: 'arboles-decorativos',
    name: 'Árboles decorativos',
    category: 'Decoración',
    image: '/images/products/arboles-navidenos.png',
    alt: 'Árboles decorativos verdes con estrellas doradas',
    description: 'Una pieza alegre para vestir tus rincones favoritos.',
  },
  {
    id: 'mini-coleccion',
    name: 'Mini colección navideña',
    category: 'Accesorios',
    image: '/images/products/coleccion-navidad.png',
    alt: 'Mini colección de figuras navideñas',
    description: 'Figuras llenas de personalidad para regalar o coleccionar.',
  },
] as const

type ProductId = (typeof PRODUCTS)[number]['id']
type CartLine = { id: ProductId; quantity: number }
type Category = 'Todos' | (typeof PRODUCTS)[number]['category']

interface CartContextValue {
  lines: CartLine[]
  count: number
  isOpen: boolean
  storageWarning: string | null
  add: (id: ProductId) => void
  setQuantity: (id: ProductId, quantity: number) => void
  remove: (id: ProductId) => void
  open: () => void
  close: () => void
}

const CartContext = createContext<CartContextValue | null>(null)

function useMiokiCart() {
  const context = useContext(CartContext)
  if (!context) throw new Error('Mioki shop controls must be used within MiokiCartProvider')
  return context
}

function isCartLine(value: unknown): value is CartLine {
  if (typeof value !== 'object' || value === null || !('id' in value) || !('quantity' in value)) {
    return false
  }
  return (
    typeof value.id === 'string' &&
    PRODUCTS.some((product) => product.id === value.id) &&
    typeof value.quantity === 'number' &&
    Number.isSafeInteger(value.quantity) &&
    value.quantity > 0 &&
    value.quantity <= MAX_QUANTITY
  )
}

export function MiokiCartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([])
  const [isOpen, setIsOpen] = useState(false)
  const [isHydrated, setIsHydrated] = useState(false)
  const [storageWarning, setStorageWarning] = useState<string | null>(null)

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(CART_STORAGE_KEY)
      if (stored) {
        const parsed: unknown = JSON.parse(stored)
        if (Array.isArray(parsed)) {
          const validLines = parsed.filter(isCartLine)
          if (validLines.length !== parsed.length) {
            setStorageWarning('Algunos productos guardados no se pudieron recuperar.')
          }
          setLines(validLines)
        } else {
          setStorageWarning('No se pudo recuperar el carrito guardado.')
        }
      }
    } catch (error) {
      console.error('No se pudo restaurar el carrito de Mioki.', error)
      setStorageWarning('No se pudo recuperar el carrito guardado; puedes seguir comprando.')
    } finally {
      setIsHydrated(true)
    }
  }, [])

  useEffect(() => {
    if (!isHydrated) return
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(lines))
    } catch (error) {
      console.error('No se pudo guardar el carrito de Mioki.', error)
      setStorageWarning('El carrito no se pudo guardar en este dispositivo.')
    }
  }, [isHydrated, lines])

  const add = useCallback((id: ProductId) => {
    setLines((current) => {
      const existing = current.find((line) => line.id === id)
      return existing
        ? current.map((line) =>
            line.id === id
              ? { ...line, quantity: Math.min(line.quantity + 1, MAX_QUANTITY) }
              : line,
          )
        : [...current, { id, quantity: 1 }]
    })
    setIsOpen(true)
  }, [])

  const setQuantity = useCallback((id: ProductId, quantity: number) => {
    setLines((current) =>
      quantity < 1
        ? current.filter((line) => line.id !== id)
        : current.map((line) =>
            line.id === id ? { ...line, quantity: Math.min(quantity, MAX_QUANTITY) } : line,
          ),
    )
  }, [])

  const remove = useCallback((id: ProductId) => {
    setLines((current) => current.filter((line) => line.id !== id))
  }, [])
  const open = useCallback(() => setIsOpen(true), [])
  const close = useCallback(() => setIsOpen(false), [])

  const value = useMemo(
    () => ({
      lines,
      count: lines.reduce((total, line) => total + line.quantity, 0),
      isOpen,
      storageWarning,
      add,
      setQuantity,
      remove,
      open,
      close,
    }),
    [lines, isOpen, storageWarning, add, setQuantity, remove, open, close],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function MiokiCartButton() {
  const { count, open } = useMiokiCart()

  return (
    <button
      type="button"
      className="mioki-cart-button"
      onClick={open}
      aria-label={`Abrir carrito, ${count} productos`}
    >
      <ShoppingBag aria-hidden="true" />
      <span>Mi carrito</span>
      <span className="mioki-cart-count" aria-live="polite">
        {count}
      </span>
    </button>
  )
}

export function MiokiProductCatalog() {
  const { add } = useMiokiCart()
  const [category, setCategory] = useState<Category>('Todos')
  const categories = ['Todos', ...new Set(PRODUCTS.map((product) => product.category))] as Category[]
  const visibleProducts =
    category === 'Todos' ? PRODUCTS : PRODUCTS.filter((product) => product.category === category)

  return (
    <>
      <div className="mioki-catalog-toolbar">
        <p>Encuentra ese detalle que hace tuyo cada espacio.</p>
        <div className="mioki-category-filters" role="group" aria-label="Filtrar productos">
          {categories.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setCategory(item)}
              aria-pressed={category === item}
              className={category === item ? 'is-selected' : ''}
            >
              {item}
            </button>
          ))}
        </div>
      </div>
      <div className="mioki-store-grid">
        {visibleProducts.map((product) => (
          <article key={product.id} className="mioki-store-card">
            <div className="mioki-store-image">
              <Image
                src={siteAsset(product.image)}
                alt={product.alt}
                width={823}
                height={577}
                sizes="(max-width: 640px) 90vw, (max-width: 1000px) 44vw, 25vw"
              />
              <span>{product.category}</span>
            </div>
            <div className="mioki-store-card-copy">
              <div>
                <h3>{product.name}</h3>
                <p>{product.description}</p>
              </div>
              <p className="mioki-price-note">Precio y disponibilidad por confirmar</p>
              <button type="button" onClick={() => add(product.id)}>
                <Plus aria-hidden="true" />
                Añadir al carrito
              </button>
            </div>
          </article>
        ))}
      </div>
      <p className="mioki-catalog-note">
        Los precios, disponibilidad y envío se confirman contigo antes de cerrar el pedido.
      </p>
    </>
  )
}

export function MiokiCartDrawer() {
  const { lines, isOpen, storageWarning, close, setQuantity, remove } = useMiokiCart()
  const dialogRef = useRef<HTMLElement>(null)
  const selectedProducts = lines.flatMap((line) => {
    const product = PRODUCTS.find((entry) => entry.id === line.id)
    return product ? [{ ...product, quantity: line.quantity }] : []
  })
  const message = [
    'Hola, quiero consultar este pedido de MIOKI STUDIO:',
    ...selectedProducts.map((product) => `• ${product.quantity} x ${product.name}`),
    '¿Me confirman precio, disponibilidad y envío, por favor?',
  ].join('\n')

  useEffect(() => {
    if (!isOpen) return
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close()
        return
      }
      if (event.key !== 'Tab' || !dialogRef.current) return

      const controls = dialogRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not(:disabled), [tabindex]:not([tabindex="-1"])',
      )
      const firstControl = controls[0]
      const lastControl = controls[controls.length - 1]
      if (event.shiftKey && document.activeElement === firstControl) {
        event.preventDefault()
        lastControl?.focus()
      } else if (!event.shiftKey && document.activeElement === lastControl) {
        event.preventDefault()
        firstControl?.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    document.body.style.overflow = 'hidden'
    dialogRef.current?.focus()
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = ''
      previousFocus?.focus()
    }
  }, [isOpen, close])

  return (
    <div className={`mioki-cart-layer ${isOpen ? 'is-open' : ''}`} aria-hidden={!isOpen}>
      <button
        type="button"
        className="mioki-cart-backdrop"
        onClick={close}
        aria-label="Cerrar carrito"
        tabIndex={isOpen ? 0 : -1}
      />
      <aside
        ref={dialogRef}
        className="mioki-cart-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Tu carrito de Mioki Studio"
        aria-labelledby="mioki-cart-title"
        tabIndex={-1}
        inert={!isOpen}
      >
        <div className="mioki-cart-heading">
          <div>
            <p>SELECCIÓN MIOKI</p>
            <h2 id="mioki-cart-title">
              Tu carrito <span>({lines.reduce((sum, line) => sum + line.quantity, 0)})</span>
            </h2>
          </div>
          <button type="button" onClick={close} aria-label="Cerrar carrito">
            <X aria-hidden="true" />
          </button>
        </div>
        {storageWarning && (
          <p className="mioki-cart-warning" role="status">
            {storageWarning}
          </p>
        )}
        {selectedProducts.length === 0 ? (
          <div className="mioki-cart-empty">
            <ShoppingBag aria-hidden="true" />
            <h3>Tu carrito está esperando</h3>
            <p>Agrega tus favoritos y te ayudamos a confirmar los detalles.</p>
            <a href="#catalogo" onClick={close}>
              Explorar productos
            </a>
          </div>
        ) : (
          <>
            <ul className="mioki-cart-lines">
              {selectedProducts.map((product) => (
                <li key={product.id}>
                  <Image src={siteAsset(product.image)} alt="" width={100} height={100} />
                  <div className="mioki-cart-line-copy">
                    <div className="mioki-cart-line-heading">
                      <div>
                        <p>{product.category}</p>
                        <h3>{product.name}</h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => remove(product.id)}
                        aria-label={`Quitar ${product.name}`}
                      >
                        <Trash2 aria-hidden="true" />
                      </button>
                    </div>
                    <span className="mioki-cart-price">Precio por confirmar</span>
                    <div className="mioki-quantity-control" role="group" aria-label={`Cantidad de ${product.name}`}>
                      <button
                        type="button"
                        onClick={() => setQuantity(product.id, product.quantity - 1)}
                        aria-label={`Reducir cantidad de ${product.name}`}
                      >
                        <Minus aria-hidden="true" />
                      </button>
                      <span aria-live="polite">{product.quantity}</span>
                      <button
                        type="button"
                        onClick={() => setQuantity(product.id, product.quantity + 1)}
                        aria-label={`Aumentar cantidad de ${product.name}`}
                        disabled={product.quantity >= MAX_QUANTITY}
                      >
                        <Plus aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="mioki-cart-footer">
              <p>Te confirmaremos precio y disponibilidad por WhatsApp antes de cerrar el pedido.</p>
              <a href={whatsappLink(message)} target="_blank" rel="noopener noreferrer">
                Solicitar pedido por WhatsApp
                <ArrowUpRight aria-hidden="true" />
              </a>
              <span>No se realiza ningún pago en esta página.</span>
            </div>
          </>
        )}
      </aside>
    </div>
  )
}
