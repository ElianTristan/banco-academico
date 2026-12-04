import Image from "next/image";

const logos = [
  { src: "/brand/itslp.png", alt: "Instituto Tecnológico de San Luis Potosí", width: 299, height: 280, href: "https://slp.tecnm.mx/identidad/" },
  { src: "/brand/tecnm.png", alt: "Tecnológico Nacional de México", width: 447, height: 447, href: "https://www.tecnm.mx/" },
];

export function InstitutionalLogos({ variant = "default" }: { variant?: "default" | "auth" | "footer" }) {
  return <div className={`institution-logos institutional-logos-${variant}`} aria-label="Identidad institucional">
    {logos.map((logo) => <a key={logo.src} href={logo.href} target="_blank" rel="noopener noreferrer" aria-label={logo.alt}>
      <Image src={logo.src} alt={logo.alt} width={logo.width} height={logo.height} sizes="(max-width: 700px) 42px, 54px" />
    </a>)}
  </div>;
}
