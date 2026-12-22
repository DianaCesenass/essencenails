/** Encabezado de marca: el logo de Essence Beauty Studio sobre ciruela oscuro */
export function BrandHeader({ large = false }: { large?: boolean }) {
  return (
    <div className={`brand-panel${large ? ' lg' : ''}`}>
      <img src="/brand/logo-essence.png" width={765} height={310} alt="Essence Beauty Studio" />
    </div>
  );
}
