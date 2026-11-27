// Maquettes d'appareils pour présenter l'application : ordinateur portable et téléphone.

export function Laptop({ src, alt }: { src: string; alt: string }) {
  return (
    <figure className="device-laptop">
      <div className="device-laptop-screen">
        <img src={src} alt={alt} loading="lazy" width={1600} height={1000} />
      </div>
      <div className="device-laptop-base" aria-hidden="true" />
    </figure>
  )
}

export function Phone({ src, alt, className = '' }: { src: string; alt: string; className?: string }) {
  return (
    <figure className={`device-phone ${className}`}>
      <div className="device-phone-screen">
        <img src={src} alt={alt} loading="lazy" width={585} height={1266} />
      </div>
    </figure>
  )
}

/** Un ordinateur avec un téléphone posé devant, à droite. */
export function DeviceDuo({
  laptop,
  phone,
}: {
  laptop: { src: string; alt: string }
  phone: { src: string; alt: string }
}) {
  return (
    <div className="device-duo">
      <Laptop {...laptop} />
      <Phone {...phone} className="device-duo-phone" />
    </div>
  )
}
