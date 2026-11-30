import Image from "next/image";

const PHOTOS = ["/brand/hero/reel-1.webp", "/brand/hero/reel-2.webp", "/brand/hero/reel-3.webp"];
const FADE = {
  maskImage: "radial-gradient(ellipse 62% 66% at 50% 46%, #000 40%, transparent 100%)",
  WebkitMaskImage: "radial-gradient(ellipse 62% 66% at 50% 46%, #000 40%, transparent 100%)",
} as const;
const SLOT = 6; // segundos por foto (ciclo de 18s, ver globals.css)

/**
 * Vitrine do hero: três fotos sem moldura, que se dissolvem no fundo escuro por uma máscara radial,
 * alternando devagar, com barras de progresso. O símbolo coração-cadeado fica como
 * selo no canto. As fotos devem ser sempre de criadoras maiores de 18 anos e com autorização.
 */
export function HeroReel() {
  return (
    <div
      className="relative mx-auto w-full max-w-[400px]"
      aria-label="Fotos de criadoras da Secretfans"
    >
      <div className="relative aspect-[4/5] overflow-hidden" style={FADE}>
        {PHOTOS.map((src, i) => (
          <Image
            key={src}
            src={src}
            alt=""
            fill
            priority={i === 0}
            sizes="(min-width: 1024px) 400px, 80vw"
            className="reel-photo object-cover object-[50%_20%]"
            style={{ animationDelay: `${i * SLOT}s` }}
          />
        ))}
        <ul aria-hidden className="absolute inset-x-6 bottom-[9%] flex gap-2">
          {PHOTOS.map((src, i) => (
            <li key={src} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/25">
              <span
                className="reel-bar block h-full bg-rosa-neon"
                style={{ animationDelay: `${i * SLOT}s` }}
              />
            </li>
          ))}
        </ul>
      </div>
      {/* selo da marca */}
      <span className="absolute top-6 -left-2 grid size-14 md:-left-4 place-items-center rounded-2xl border border-accent/70 bg-surface/90 shadow-glow-sm backdrop-blur">
        <Image
          src="/brand/simbolo-coracao-cadeado.png"
          alt=""
          width={36}
          height={40}
          className="h-8 w-auto mix-blend-screen"
        />
      </span>
      <p className="absolute -right-2 -bottom-7 -rotate-[7deg] type-script-fluid text-accent-text [text-shadow:0_0_14px_color-mix(in_srgb,var(--rosa-neon)_50%,transparent)]">
        Aqui tem mais.
      </p>
    </div>
  );
}
