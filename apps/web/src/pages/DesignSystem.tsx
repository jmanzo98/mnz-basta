import { RotateCcw } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { BangButton, Logo } from '../components/Logo';
import { Avatar } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Scribble } from '../components/ui/Scribble';
import { Stamp } from '../components/ui/Stamp';
import { Timer } from '../components/ui/Timer';

/** Página interna del sistema "Papel y lápiz" (no enlazada desde la app). */
const COLORS: { token: string; name: string; use: string }[] = [
  { token: 'bg', name: 'Papel / Pizarrón', use: 'Fondo de la app' },
  { token: 'surface', name: 'Hoja', use: 'Tarjetas, inputs' },
  { token: 'border', name: 'Borde de hoja', use: 'Separadores suaves' },
  { token: 'text', name: 'Grafito / Tiza', use: 'Texto y bordes fuertes' },
  { token: 'muted', name: 'Grafito suave', use: 'Texto secundario (AA)' },
  { token: 'brand', name: 'Tomate', use: 'Marca, BASTA, CTA principal' },
  { token: 'pencil', name: 'Lápiz nº2', use: 'CTA secundario, resaltados' },
  { token: 'accent', name: 'Tinta azul', use: 'Foco, selección, enlaces' },
  { token: 'success', name: 'Tinta verde', use: 'Válida' },
  { token: 'warning', name: 'Tinta ocre', use: 'Repetida' },
  { token: 'danger', name: 'Lápiz rojo', use: 'No vale, errores' },
  { token: 'rule', name: 'Renglón', use: 'Líneas de cuaderno' },
  { token: 'margin', name: 'Margen', use: 'Línea de margen, goma' },
];

const TYPE: { cls: string; label: string; sample: string }[] = [
  {
    cls: 'text-letter font-display font-extrabold',
    label: 'Letra · Bricolage 800 · clamp(6–10rem)',
    sample: 'Ñ',
  },
  {
    cls: 'text-hero font-display font-extrabold',
    label: 'Hero · Bricolage 800 · clamp(3–5.5rem)',
    sample: '¡Se acabó el lápiz!',
  },
  {
    cls: 'text-3xl font-display font-extrabold',
    label: 'Título · Bricolage 800 · 30px',
    sample: 'A revisar las hojas',
  },
  {
    cls: 'text-lg font-display font-extrabold',
    label: 'Subtítulo · Bricolage 800 · 18px',
    sample: 'Mesas abiertas',
  },
  {
    cls: 'text-base font-semibold',
    label: 'Cuerpo · Manrope 600 · 16px',
    sample: 'Elige tu nombre y tu avatar para entrar.',
  },
  { cls: 'label-caps', label: 'Rótulo · Manrope 800 · 12px', sample: 'Animal · Ronda 2' },
  { cls: 'hand text-4xl', label: 'Mano · Caveat 700 · solo respuestas', sample: 'Ñandú' },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4">
      <h2 className="border-b-2 border-dashed border-border pb-2 text-2xl font-extrabold">
        {title}
      </h2>
      {children}
    </section>
  );
}

export default function DesignSystem() {
  const [replay, setReplay] = useState(0);
  return (
    <main
      className="mx-auto w-full max-w-5xl space-y-12 px-4 pb-24 pt-4"
      data-testid="design-system"
    >
      <header className="space-y-3">
        <p className="label-caps">Sistema de diseño interno</p>
        <Logo className="text-hero" />
        <p className="max-w-xl text-muted">
          «Papel y lápiz»: hoja de cuaderno en claro, pizarrón en oscuro. Cambia el tema con el
          botón de la cabecera para revisar ambos.
        </p>
      </header>

      <Section title="Color">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {COLORS.map((c) => (
            <div key={c.token} className="card overflow-hidden">
              <div
                className="h-16 border-b-2 border-text/80"
                style={{ background: `rgb(var(--${c.token}))` }}
              />
              <div className="p-3 text-sm">
                <p className="font-extrabold">{c.name}</p>
                <p className="font-mono text-xs text-muted">--{c.token}</p>
                <p className="mt-1 text-xs text-muted">{c.use}</p>
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Tipografía">
        <div className="space-y-5">
          {TYPE.map((t) => (
            <div
              key={t.label}
              className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-6"
            >
              <p className="label-caps w-72 shrink-0">{t.label}</p>
              <p className={`${t.cls} leading-none`}>{t.sample}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Botones">
        <div className="flex flex-wrap items-center gap-4">
          <Button size="lg">Armar una mesa</Button>
          <Button size="lg" variant="secondary">
            Sentarme en cualquier mesa
          </Button>
          <Button variant="ghost">Tengo un código</Button>
          <Button variant="danger">Expulsar</Button>
          <Button disabled>Deshabilitado</Button>
          <Button loading>Cargando</Button>
          <Button size="sm">Pequeño</Button>
        </div>
        <div className="max-w-xs">
          <Button size="xl" className="w-full">
            ¡BASTA!
          </Button>
        </div>
      </Section>

      <Section title="Campos">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Tu nombre en la hoja" placeholder="Ana" />
          <Input
            label="Código de la mesa"
            defaultValue="AB12"
            error="El código tiene 6 letras o números."
          />
        </div>
        <div className="card sheet-lined relative py-2 pl-12 pr-4">
          <span aria-hidden className="absolute inset-y-0 left-8 w-0.5 bg-margin" />
          <label className="label-caps block" htmlFor="ds-answer">
            Animal
          </label>
          <input
            id="ds-answer"
            defaultValue="Ñandú"
            className="hand h-12 w-full border-0 border-b-2 border-rule bg-transparent px-1 text-[1.9rem] leading-none focus:border-accent focus:outline-none"
          />
        </div>
      </Section>

      <Section title="Sellos, tachones y subrayados">
        <div className="flex flex-wrap items-center gap-4" key={replay}>
          <Stamp tone="ok">Válida · 10</Stamp>
          <Stamp tone="dup" delay={0.09}>
            Repetida · 5
          </Stamp>
          <Stamp tone="bad" delay={0.18}>
            No vale
          </Stamp>
          <Stamp tone="ink" delay={0.27}>
            Sospechosa
          </Stamp>
          <Stamp tone="brand" delay={0.36}>
            ¡Basta!
          </Stamp>
          <span className="hand text-3xl text-muted line-through decoration-danger decoration-[3px]">
            Ñoñolandia
          </span>
          <span className="relative font-display text-2xl font-extrabold">
            Ana gana
            <Scribble className="absolute -bottom-2 left-0 h-2 text-brand" delay={0.4} />
          </span>
        </div>
        <Button variant="ghost" size="sm" onClick={() => setReplay((n) => n + 1)}>
          <RotateCcw className="h-4 w-4" aria-hidden />
          Repetir animación
        </Button>
      </Section>

      <Section title="Temporizador (lápiz)">
        <div className="flex flex-wrap items-end gap-10">
          <Timer seconds={45} total={60} label="45 s" testId="ds-t1" />
          <Timer seconds={9} total={60} label="9 s" testId="ds-t2" />
          <Timer seconds={3} total={60} label="3 s" testId="ds-t3" />
          <Timer seconds={null} total={null} label="sin límite" testId="ds-t4" />
        </div>
      </Section>

      <Section title="Superficies">
        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <p className="font-extrabold">Hoja</p>
            <p className="text-sm text-muted">.card · borde de grafito</p>
          </Card>
          <Card className="shadow-sheet">
            <p className="font-extrabold">Hoja levantada</p>
            <p className="text-sm text-muted">shadow-sheet · sombra dura</p>
          </Card>
          <Card className="sheet-lined">
            <p className="font-extrabold">Cuaderno</p>
            <p className="text-sm text-muted">.sheet-lined · renglones</p>
          </Card>
        </div>
      </Section>

      <Section title="Marca">
        <div className="flex flex-wrap items-center gap-8">
          <Logo className="text-5xl" />
          <Logo className="text-2xl" badge={false} />
          <BangButton className="h-20 w-8 text-brand" />
          <div className="flex gap-2">
            {(['zorro', 'gato', 'rana', 'pulpo'] as const).map((id) => (
              <Avatar key={id} avatarId={id} size={48} />
            ))}
          </div>
        </div>
      </Section>
    </main>
  );
}
