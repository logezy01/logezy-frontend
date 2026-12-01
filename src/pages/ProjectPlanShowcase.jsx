import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BedDouble,
  CarFront,
  Download,
  Pause,
  Play,
  Sun,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import PlansNavbar from '../components/common/PlansNavbar';

const ASSET_PATH = '/plans/projet-logezi-1';

const RENDERS = [
  {
    id: 'ensemble',
    label: 'Vue d’ensemble',
    image: `${ASSET_PATH}/vue-ensemble.png`,
    alt: 'Vue 3D aérienne de la maison, de la cour et du jardin',
  },
  {
    id: 'jardin',
    label: 'Jardin & terrasse',
    image: `${ASSET_PATH}/vue-jardin.png`,
    alt: 'Vue 3D du jardin, de la terrasse et de la cour',
  },
  {
    id: 'facade',
    label: 'Façade',
    image: `${ASSET_PATH}/facade.png`,
    alt: 'Vue 3D de la façade du projet depuis la rue',
  },
];

const PLAN_SHEETS = [
  {
    title: 'Plan d’aménagement',
    description: 'La disposition des pièces, du garage, de la terrasse et du jardin.',
    image: `${ASSET_PATH}/plan-architecture-preview.png`,
    pdf: `${ASSET_PATH}/plan-architecture.pdf`,
    downloadName: 'Projet-LOGEZI-1-plan-amenagement.pdf',
  },
  {
    title: 'Plan coté',
    description: 'Le plan du projet avec les cotations indiquées sur le document.',
    image: `${ASSET_PATH}/plan-cote-preview.png`,
    pdf: `${ASSET_PATH}/plan-cote.pdf`,
    downloadName: 'Projet-LOGEZI-1-plan-cote.pdf',
  },
];

const FEATURES = [
  { label: '3 chambres', icon: BedDouble },
  { label: 'Garage', icon: CarFront },
  { label: 'Terrasse', icon: Sun },
];

export default function ProjectPlanShowcase() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const { hash } = useLocation();
  const activeRender = RENDERS[activeIndex];

  useEffect(() => {
    if (paused || prefersReducedMotion) return undefined;

    const timer = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % RENDERS.length);
    }, 6500);

    return () => window.clearInterval(timer);
  }, [paused, prefersReducedMotion]);

  useEffect(() => {
    if (hash !== '#plans-2d') return undefined;

    const frame = window.requestAnimationFrame(() => {
      document.getElementById('plans-2d')?.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'start',
      });
    });

    return () => window.cancelAnimationFrame(frame);
  }, [hash, prefersReducedMotion]);

  const showRender = (offset) => {
    setActiveIndex((index) => (index + offset + RENDERS.length) % RENDERS.length);
  };

  return (
    <div className="min-h-screen bg-[#f7f8f3] text-[#1A3A2A] dark:bg-[#080B14] dark:text-white">
      <PlansNavbar />
      <main className="mx-auto max-w-7xl px-4 pb-20 pt-28 sm:px-6 lg:px-8">
        <Link
          to="/plans"
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-[#3A7D44] dark:text-slate-300"
        >
          <ArrowLeft className="h-4 w-4" />
          Retour aux plans
        </Link>

        <div className="mt-7 grid gap-8 lg:grid-cols-[1.25fr_0.75fr] lg:gap-12">
          <section aria-label="Rendus 3D du projet">
            <div
              id="plan-render-preview"
              className="group relative aspect-[4/3] overflow-hidden rounded-[28px] bg-[#dfe5dc] shadow-xl shadow-[#1A3A2A]/10 sm:aspect-[1.35/1] lg:aspect-[1.2/1]"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.img
                  key={activeRender.id}
                  src={activeRender.image}
                  alt={activeRender.alt}
                  initial={prefersReducedMotion ? false : { opacity: 0, scale: 1.035 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0 }}
                  transition={{
                    duration: prefersReducedMotion ? 0 : 0.7,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="absolute inset-0 h-full w-full object-cover"
                />
              </AnimatePresence>
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/10" />

              <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 text-white sm:p-7">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/75">
                    Rendu 0{activeIndex + 1} / 0{RENDERS.length}
                  </span>
                  <h2 className="mt-1 font-display text-xl font-semibold sm:text-2xl">
                    {activeRender.label}
                  </h2>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {!prefersReducedMotion && (
                    <button
                      type="button"
                      onClick={() => setPaused((value) => !value)}
                      aria-label={paused ? 'Reprendre le diaporama' : 'Mettre le diaporama en pause'}
                      className="flex h-10 w-10 items-center justify-center rounded-full border border-white/35 bg-black/20 text-white backdrop-blur-md transition hover:bg-white/20"
                    >
                      {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => showRender(-1)}
                    aria-label="Rendu précédent"
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-white/35 bg-black/20 text-white backdrop-blur-md transition hover:bg-white/20"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => showRender(1)}
                    aria-label="Rendu suivant"
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-white/35 bg-black/20 text-white backdrop-blur-md transition hover:bg-white/20"
                  >
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-3" role="group" aria-label="Choisir un rendu">
              {RENDERS.map((render, index) => (
                <button
                  key={render.id}
                  type="button"
                  aria-pressed={activeIndex === index}
                  aria-controls="plan-render-preview"
                  onClick={() => setActiveIndex(index)}
                  className={`group/thumb overflow-hidden rounded-2xl border-2 text-left transition ${
                    activeIndex === index
                      ? 'border-[#3A7D44] bg-white shadow-md dark:bg-[#171f19]'
                      : 'border-transparent bg-white/70 hover:border-[#3A7D44]/35 dark:bg-[#111827]'
                  }`}
                >
                  <span className="block aspect-[1.6/1] overflow-hidden bg-[#e8e8df]">
                    <img
                      src={render.image}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover/thumb:scale-105"
                    />
                  </span>
                  <span className="block truncate px-2.5 py-2 text-[10px] font-semibold text-slate-700 dark:text-slate-200 sm:px-3 sm:text-xs">
                    {render.label}
                  </span>
                </button>
              ))}
            </div>
          </section>

          <aside className="flex flex-col justify-center">
            <span className="inline-flex w-fit items-center gap-2 rounded-full bg-[#3A7D44]/10 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.15em] text-[#3A7D44] dark:text-[#a6d39d]">
              Projet architectural · 01
            </span>
            <h1 className="mt-5 font-display text-3xl font-bold leading-tight text-[#1A3A2A] dark:text-white sm:text-4xl">
              Projet LOGEZI 1
            </h1>
            <p className="mt-4 text-base leading-7 text-slate-600 dark:text-slate-300">
              Une maison contemporaine au toit-terrasse, mise en scène du jardin jusqu’à la façade.
              Explorez les rendus 3D et consultez les plans du projet.
            </p>

            <div className="mt-7 grid grid-cols-3 gap-2">
              {FEATURES.map(({ label, icon: Icon }) => (
                <div
                  key={label}
                  className="flex flex-col items-center gap-2 rounded-2xl border border-[#1A3A2A]/10 bg-white/75 px-2 py-4 text-center dark:border-white/10 dark:bg-white/5"
                >
                  <Icon className="h-5 w-5 text-[#3A7D44] dark:text-[#a6d39d]" />
                  <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 sm:text-xs">
                    {label}
                  </span>
                </div>
              ))}
            </div>

            <p className="mt-5 text-sm leading-6 text-slate-500 dark:text-slate-400">
              Le plan d’aménagement présente également un séjour, une cuisine et une terrasse.
            </p>

            <a
              href="#plans-2d"
              className="mt-5 inline-flex w-fit items-center gap-2 text-sm font-bold text-[#3A7D44] transition hover:gap-3 dark:text-[#a6d39d]"
            >
              Voir les plans 2D sur cette page
              <ArrowRight className="h-4 w-4" />
            </a>

            <div className="mt-8 border-t border-[#1A3A2A]/10 pt-6 dark:border-white/10">
              <h2 className="font-display text-lg font-bold text-[#1A3A2A] dark:text-white">
                Télécharger les documents
              </h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                <a
                  href={`${ASSET_PATH}/plan-cote.pdf`}
                  download="Projet-LOGEZI-1-plan-cote.pdf"
                  className="flex min-h-14 items-center justify-between gap-3 rounded-xl border border-[#3A7D44]/20 bg-white px-4 py-3 text-sm font-semibold text-[#1A3A2A] transition hover:border-[#3A7D44] hover:bg-[#3A7D44]/5 dark:border-white/10 dark:bg-[#111827] dark:text-white dark:hover:border-[#3A7D44]"
                >
                  Plan coté PDF
                  <Download className="h-4 w-4 shrink-0 text-[#3A7D44]" />
                </a>
                <a
                  href={`${ASSET_PATH}/plan-architecture.pdf`}
                  download="Projet-LOGEZI-1-plan-amenagement.pdf"
                  className="flex min-h-14 items-center justify-between gap-3 rounded-xl border border-[#3A7D44]/20 bg-white px-4 py-3 text-sm font-semibold text-[#1A3A2A] transition hover:border-[#3A7D44] hover:bg-[#3A7D44]/5 dark:border-white/10 dark:bg-[#111827] dark:text-white dark:hover:border-[#3A7D44]"
                >
                  Plan d’aménagement PDF
                  <Download className="h-4 w-4 shrink-0 text-[#3A7D44]" />
                </a>
              </div>
            </div>
          </aside>
        </div>

        <section id="plans-2d" className="mt-16 scroll-mt-28" aria-labelledby="plans-2d-title">
          <div className="max-w-2xl">
            <span className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#3A7D44] dark:text-[#a6d39d]">
              Documents du projet
            </span>
            <h2
              id="plans-2d-title"
              className="mt-2 font-display text-2xl font-bold text-[#1A3A2A] dark:text-white sm:text-3xl"
            >
              Consultez les plans directement ici
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
              Les deux documents sont affichés sur la page. Cliquez sur un aperçu pour l’ouvrir en grand.
            </p>
          </div>

          <div className="mt-7 grid gap-6 lg:grid-cols-2">
            {PLAN_SHEETS.map((sheet) => (
              <article
                key={sheet.title}
                className="overflow-hidden rounded-[26px] border border-[#1A3A2A]/10 bg-white shadow-sm dark:border-white/10 dark:bg-[#111827]"
              >
                <div className="flex items-start justify-between gap-4 p-5 sm:p-6">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#1A3A2A] dark:text-white">
                      {sheet.title}
                    </h3>
                    <p className="mt-1 text-sm leading-5 text-slate-500 dark:text-slate-400">
                      {sheet.description}
                    </p>
                  </div>
                  <a
                    href={sheet.pdf}
                    download={sheet.downloadName}
                    aria-label={`Télécharger le ${sheet.title}`}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#3A7D44]/10 text-[#3A7D44] transition hover:bg-[#3A7D44] hover:text-white dark:text-[#a6d39d]"
                  >
                    <Download className="h-4 w-4" />
                  </a>
                </div>
                <a
                  href={sheet.pdf}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Ouvrir le ${sheet.title} en grand`}
                  className="block border-t border-[#1A3A2A]/10 bg-[#f5f4ed] p-4 transition hover:bg-[#eeede4] dark:border-white/10 dark:bg-[#0b111c] dark:hover:bg-[#131c2b] sm:p-6"
                >
                  <img
                    src={sheet.image}
                    alt={`Aperçu du ${sheet.title} du projet LOGEZI 1`}
                    loading="lazy"
                    className="mx-auto max-h-[680px] w-full rounded-xl object-contain"
                  />
                </a>
              </article>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
