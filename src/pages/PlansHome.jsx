import { lazy, Suspense, useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search, Building2, DraftingCompass, ClipboardList, ArrowRight,
  Bed, Maximize, Layers, CheckCircle, MessageSquare, Sparkles, UserRound,
  Pause, Play, RotateCcw, Ruler
} from 'lucide-react';
import PlansNavbar from '../components/common/PlansNavbar';
import api from '../lib/axios';

const ArchitectScene = lazy(() => import('../components/plans/ArchitectScene'));

const HERO_MODELS = [
  { name: 'Villa Horizon', shortName: 'Horizon', detail: 'Maison familiale · toiture à deux pans' },
  { name: 'Cube Moderne', shortName: 'Cube', detail: 'Volumes épurés · grandes ouvertures' },
  { name: 'Maison Atelier en L', shortName: 'Maison en L', detail: 'Patio central · aile attenante' },
];

const HERO_PHASES = [
  {
    title: 'Esquisse',
    short: 'Le plan se dessine au crayon',
    description: 'Les murs, les circulations et les ouvertures apparaissent sur le plan.',
    icon: DraftingCompass,
  },
  {
    title: 'Élévation',
    short: 'Les murs s’élèvent du papier',
    description: 'Les murs prennent du volume et s’élèvent progressivement.',
    icon: Layers,
  },
  {
    title: 'Toiture',
    short: 'La toiture se met en place',
    description: 'La toiture vient coiffer la maquette et révéler ses lignes.',
    icon: Building2,
  },
  {
    title: 'Finitions',
    short: 'La maison prend vie',
    description: 'Les détails s’installent avant que le cycle ne recommence.',
    icon: Sparkles,
  },
];

const STYLES = [
  { value: 'moderne', label: 'Moderne' },
  { value: 'contemporain', label: 'Contemporain' },
  { value: 'traditionnel', label: 'Traditionnel' },
  { value: 'minimaliste', label: 'Minimaliste' },
  { value: 'africain', label: 'Africain' },
  { value: 'bioclimatique', label: 'Bioclimatique' },
];

function formatPrice(price) {
  if (!price) return 'Prix sur demande';
  return `${new Intl.NumberFormat('fr-FR').format(Number(price))} FCFA`;
}

function PlanPreviewCard({ plan }) {
  const cover = (plan.plan_images || []).find(i => i.is_cover) || (plan.plan_images || [])[0];
  return (
    <Link to={`/plans/${plan.id}`}
      className="premium-plan-card group overflow-hidden rounded-2xl border border-[#e9e6dc] bg-white dark:border-[#2a352c] dark:bg-[#171f19]">
      <div className="aspect-[4/3] overflow-hidden bg-[#f2f0e9] dark:bg-[#222822]">
        {cover ? (
          <img src={cover.image_url} alt={plan.title}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <Building2 size={32} className="text-slate-400" />
          </div>
        )}
      </div>
      <div className="p-4">
        <h3 className="line-clamp-1 font-sans text-sm font-semibold text-slate-900 dark:text-white">
          {plan.title}
        </h3>
        <div className="mt-1.5 flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
          {plan.bedrooms > 0 && <span className="flex items-center gap-1"><Bed size={12} /> {plan.bedrooms} ch.</span>}
          {plan.area && <span className="flex items-center gap-1"><Maximize size={12} /> {plan.area}m²</span>}
        </div>
        <p className="mt-2 text-sm font-bold text-[#3A7D44]">{formatPrice(plan.price)}</p>
      </div>
    </Link>
  );
}

export default function PlansHome() {
  const navigate = useNavigate();
  const [styleIndex, setStyleIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [phase, setPhase] = useState(0);
  const [seek, setSeek] = useState(null);
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ plans: 0, architects: 0 });
  const [search, setSearch] = useState({ style: '', bedrooms: '' });
  const selectedModel = HERO_MODELS[styleIndex];
  const PhaseIcon = HERO_PHASES[phase].icon;

  const goToPhase = (index) => {
    setPaused(false);
    setSeek((current) => ({ phase: index, nonce: (current?.nonce ?? 0) + 1 }));
  };

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updatePreference = () => setReducedMotion(preference.matches);
    updatePreference();
    preference.addEventListener('change', updatePreference);
    return () => preference.removeEventListener('change', updatePreference);
  }, []);

  useEffect(() => {
    const load = async () => {
      try {
        const [plansRes, architectsRes] = await Promise.all([
          api.get('/plans', { params: { limit: 6 } }),
          api.get('/architects'),
        ]);
        setPlans(plansRes.data?.plans || []);
        setStats({
          plans: plansRes.data?.total ?? (plansRes.data?.plans || []).length,
          architects: (architectsRes.data?.architects || []).length,
        });
      } catch (e) {
        console.error('Erreur chargement PlansHome :', e);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (search.style) params.append('style', search.style);
    if (search.bedrooms) params.append('bedrooms', search.bedrooms);
    navigate(`/plans/annonces?${params.toString()}`);
  };

  return (
    <div className="min-h-screen bg-paper dark:bg-[#101612]">
      <style>{`
        .plan-blueprint-grid {
          background-image:
            linear-gradient(to right, rgba(58,125,68,0.055) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(58,125,68,0.055) 1px, transparent 1px);
          background-size: 34px 34px;
        }
        .plan-blueprint-grid-fine {
          background-image:
            linear-gradient(to right, rgba(58,125,68,0.04) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(58,125,68,0.04) 1px, transparent 1px);
          background-size: 17px 17px;
        }
        .plans-hero-overlay {
          background: linear-gradient(90deg, rgba(248,246,240,0.98) 0%, rgba(248,246,240,0.94) 36%, rgba(248,246,240,0.74) 55%, rgba(248,246,240,0.14) 100%);
        }
        .dark .plans-hero-overlay {
          background: linear-gradient(90deg, rgba(16,22,18,0.98) 0%, rgba(16,22,18,0.94) 36%, rgba(16,22,18,0.76) 55%, rgba(16,22,18,0.22) 100%);
        }
        .plans-hero-vignette {
          background: linear-gradient(0deg, rgba(248,246,240,0.7), transparent 42%);
        }
        .dark .plans-hero-vignette {
          background: linear-gradient(0deg, rgba(16,22,18,0.68), transparent 42%);
        }
        @media (max-width: 767px) {
          .plans-hero-overlay {
            background: linear-gradient(180deg, rgba(248,246,240,0.91) 0%, rgba(248,246,240,0.84) 56%, rgba(248,246,240,0.3) 100%);
          }
          .dark .plans-hero-overlay {
            background: linear-gradient(180deg, rgba(16,22,18,0.94) 0%, rgba(16,22,18,0.86) 56%, rgba(16,22,18,0.34) 100%);
          }
          .plans-hero-vignette {
            background: linear-gradient(0deg, rgba(248,246,240,0.38), transparent 42%);
          }
          .dark .plans-hero-vignette {
            background: linear-gradient(0deg, rgba(16,22,18,0.38), transparent 42%);
          }
        }
        @keyframes plan-rise-in {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .plan-rise-in { animation: plan-rise-in 0.45s ease-out both; }
        @media (prefers-reduced-motion: reduce) {
          .plan-rise-in { animation: none; }
        }
        .liquid-glass {
          position: relative;
          background: rgba(255,255,255,0.6);
          backdrop-filter: blur(24px) saturate(180%);
          -webkit-backdrop-filter: blur(24px) saturate(180%);
          border: 1px solid rgba(255,255,255,0.6);
          box-shadow: 0 8px 32px rgba(15,23,42,0.08), inset 0 1px 0 rgba(255,255,255,0.5);
        }
        .dark .liquid-glass {
          background: rgba(22,26,36,0.55);
          border-color: rgba(255,255,255,0.12);
          box-shadow: 0 8px 32px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.1);
        }
        .liquid-glass-dark {
          background: rgba(18,22,32,0.45);
          backdrop-filter: blur(28px) saturate(160%);
          -webkit-backdrop-filter: blur(28px) saturate(160%);
          border: 1px solid rgba(255,255,255,0.14);
          box-shadow: 0 8px 32px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.12);
        }
      `}</style>

      <PlansNavbar />

      <section id="atelier" className="plan-blueprint-grid relative isolate min-h-[100svh] overflow-hidden bg-paper text-[#1A3A2A] dark:bg-[#101612] dark:text-slate-100">
        <div className="pointer-events-none absolute inset-0 z-0">
          <Suspense fallback={<div className="absolute inset-0 bg-paper dark:bg-[#101612]" />}>
            <ArchitectScene
              styleIndex={styleIndex}
              paused={paused}
              reducedMotion={reducedMotion}
              seek={seek}
              onPhaseChange={setPhase}
              fullBleed
            />
          </Suspense>
        </div>
        <div className="plans-hero-overlay pointer-events-none absolute inset-0 z-[1]" aria-hidden="true" />
        <div className="plans-hero-vignette pointer-events-none absolute inset-0 z-[1]" aria-hidden="true" />
        <div className="plan-blueprint-grid-fine pointer-events-none absolute inset-0 z-[2] opacity-20" aria-hidden="true" />

        <div className="relative z-10 mx-auto grid min-h-[100svh] max-w-7xl items-center gap-12 px-4 pb-24 pt-28 sm:px-8 lg:grid-cols-12 lg:gap-8 lg:py-24">
          <div className="flex flex-col justify-center lg:col-span-5 lg:pr-3">
            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-[#1A3A2A]/12 bg-white/70 py-1.5 pl-3 pr-4 backdrop-blur dark:border-white/10 dark:bg-[#101612]/65">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full motion-safe:animate-ping rounded-full bg-[#3A7D44] opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#3A7D44]" />
              </span>
              <span className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#1A3A2A]/70 dark:text-slate-200">
                Atelier Logezy <span className="text-[#3A7D44] dark:text-[#a6d39d]">· {HERO_PHASES[phase].title}</span>
              </span>
            </div>

            <h1 className="mt-6 max-w-xl text-[40px] font-medium leading-[1.04] tracking-tight text-[#1A3A2A] dark:text-slate-50 sm:text-6xl lg:text-[44px] xl:text-[56px]">
              Du trait de crayon
              <br />
              à la <span className="italic font-light text-[#3A7D44] dark:text-[#a6d39d]">maison</span> rêvée.
            </h1>
            <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-[#1A3A2A]/70 dark:text-slate-300 sm:text-base">
              Découvrez le travail de nos architectes : le plan se dessine, les murs s’élèvent et la maquette prend forme, en boucle.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => goToPhase(0)}
                className="group inline-flex items-center gap-2.5 rounded-full bg-[#3A7D44] px-5 py-3 text-sm font-bold text-white shadow-lg shadow-[#3A7D44]/20 transition hover:bg-[#2D6235]"
              >
                <RotateCcw size={16} className="transition-transform duration-500 group-hover:-rotate-180" />
                Revoir la boucle
              </button>
              <Link
                to="/plans/annonces"
                className="inline-flex items-center gap-2 rounded-full border border-[#1A3A2A]/20 bg-white/65 px-5 py-3 text-sm font-bold text-[#1A3A2A] transition hover:border-[#3A7D44]/50 hover:bg-white dark:border-white/20 dark:bg-[#101612]/65 dark:text-white dark:hover:bg-[#18251c]"
              >
                Parcourir les plans <ArrowRight size={15} />
              </Link>
            </div>

            <form onSubmit={handleSearch} className="mt-7 grid grid-cols-1 gap-2 rounded-2xl border border-[#1A3A2A]/10 bg-white/80 p-2 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-[#101612]/75 sm:grid-cols-[1fr_1fr_auto]">
              <label className="sr-only" htmlFor="plans-hero-style">Style architectural</label>
              <select
                id="plans-hero-style"
                value={search.style}
                onChange={(e) => setSearch(p => ({ ...p, style: e.target.value }))}
                className="h-11 min-w-0 rounded-xl bg-transparent px-3 text-sm text-[#1A3A2A] outline-none dark:text-slate-100 [&>option]:text-slate-900"
              >
                <option value="">Tous les styles</option>
                {STYLES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
              <label className="sr-only" htmlFor="plans-hero-bedrooms">Nombre de chambres</label>
              <select
                id="plans-hero-bedrooms"
                value={search.bedrooms}
                onChange={(e) => setSearch(p => ({ ...p, bedrooms: e.target.value }))}
                className="h-11 min-w-0 rounded-xl bg-transparent px-3 text-sm text-[#1A3A2A] outline-none dark:text-slate-100 [&>option]:text-slate-900"
              >
                <option value="">Chambres</option>
                {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}+ chambres</option>)}
              </select>
              <button
                type="submit"
                className="flex h-11 items-center justify-center gap-2 rounded-xl bg-[#3A7D44] px-5 text-sm font-bold text-white transition hover:bg-[#2D6235]"
              >
                <Search size={15} />
                Rechercher
              </button>
            </form>

            <div className="mt-7 max-w-md">
              <div className="flex items-center justify-between gap-2">
                {HERO_PHASES.map((step, index) => {
                  const active = phase === index;
                  const done = phase > index;
                  return (
                    <button
                      key={step.title}
                      type="button"
                      onClick={() => goToPhase(index)}
                      aria-label={`Aller à l’étape ${step.title}`}
                      aria-current={active ? 'step' : undefined}
                      className="group min-w-0 flex-1 text-left"
                    >
                      <span className={`block h-[3px] rounded-full transition-colors duration-500 ${
                        active ? 'bg-[#3A7D44]' : done ? 'bg-[#1A3A2A]/45 dark:bg-white/45' : 'bg-[#1A3A2A]/15 group-hover:bg-[#1A3A2A]/30 dark:bg-white/15 dark:group-hover:bg-white/30'
                      }`} />
                      <span className={`mt-2 block text-[9px] font-extrabold uppercase tracking-[0.08em] transition sm:text-[10px] sm:tracking-[0.12em] ${
                        active ? 'text-[#3A7D44] dark:text-[#a6d39d]' : 'text-[#1A3A2A]/50 group-hover:text-[#1A3A2A]/80 dark:text-slate-400 dark:group-hover:text-slate-200'
                      }`}>
                        0{index + 1} · {step.title}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p key={phase} className="plan-rise-in mt-3 flex items-start gap-2 text-[13px] font-semibold leading-5 text-[#1A3A2A]/60 dark:text-slate-300">
                <PhaseIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#3A7D44] dark:text-[#a6d39d]" />
                {HERO_PHASES[phase].description}
              </p>
            </div>

            <dl className="mt-7 flex max-w-md divide-x divide-[#1A3A2A]/12 dark:divide-white/15">
              {[
                [loading ? '—' : `${stats.plans}+`, 'Plans disponibles'],
                [loading ? '—' : `${stats.architects}+`, 'Architectes vérifiés'],
                ['100%', 'Béninois'],
              ].map(([value, label], index) => (
                <div key={label} className={index === 0 ? 'pr-4 sm:pr-6' : 'px-4 sm:px-6'}>
                  <dt className="sr-only">{label}</dt>
                  <dd className="font-display text-xl font-semibold leading-none sm:text-2xl">{value}</dd>
                  <dd className="mt-1.5 text-[9px] font-bold uppercase tracking-[0.08em] text-[#1A3A2A]/50 dark:text-slate-400 sm:text-[10px] sm:tracking-[0.12em]">{label}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="hidden lg:block lg:col-span-7" aria-hidden="true" />
        </div>

        <div className="relative z-20 mx-auto w-full max-w-7xl px-4 pb-6 sm:px-8 lg:absolute lg:bottom-7 lg:left-1/2 lg:-translate-x-1/2 lg:pb-0">
          <div className="ml-auto max-w-[560px] rounded-2xl border border-[#1A3A2A]/10 bg-white/85 p-4 shadow-xl shadow-[#1A3A2A]/10 backdrop-blur-xl dark:border-white/10 dark:bg-[#101612]/80">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <span className="flex items-center gap-1.5 text-[9px] font-extrabold uppercase tracking-[0.18em] text-[#3A7D44] dark:text-[#a6d39d]">
                  <Ruler className="h-3 w-3" /> Maquette 3D
                </span>
                <span key={styleIndex} className="plan-rise-in mt-1 block font-display text-base font-semibold leading-tight text-[#1A3A2A] dark:text-white">
                  {selectedModel.name}
                </span>
                <span className="mt-0.5 block text-[10px] font-semibold text-[#1A3A2A]/60 dark:text-slate-400">
                  {selectedModel.detail}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {!reducedMotion && (
                  <button
                    type="button"
                    onClick={() => setPaused((value) => !value)}
                    aria-label={paused ? 'Reprendre l’animation' : 'Mettre l’animation en pause'}
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-[#3A7D44]/15 bg-white/85 text-[#1A3A2A] shadow-sm transition hover:bg-[#3A7D44]/10 dark:border-white/15 dark:bg-[#1A3A2A] dark:text-white"
                  >
                    {paused ? <Play className="ml-0.5 h-4 w-4" /> : <Pause className="h-4 w-4" />}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => goToPhase(0)}
                  aria-label="Rejouer la boucle depuis le début"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-[#3A7D44]/15 bg-white/85 text-[#1A3A2A] shadow-sm transition hover:bg-[#3A7D44]/10 dark:border-white/15 dark:bg-[#1A3A2A] dark:text-white"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-1" role="group" aria-label="Choisir le modèle de maison">
              {HERO_MODELS.map((model, index) => (
                <button
                  key={model.name}
                  type="button"
                  onClick={() => {
                    setStyleIndex(index);
                    goToPhase(0);
                  }}
                  aria-pressed={styleIndex === index}
                  className={`rounded-full px-3 py-2 text-[9px] font-extrabold uppercase tracking-wide transition sm:text-[10px] ${
                    styleIndex === index
                      ? 'bg-[#3A7D44] text-white shadow'
                      : 'text-[#1A3A2A]/65 hover:bg-[#3A7D44]/10 dark:text-slate-300 dark:hover:bg-white/10'
                  }`}
                >
                  <span className="sm:hidden">{model.shortName}</span>
                  <span className="hidden sm:inline">{model.name}</span>
                </button>
              ))}
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#1A3A2A]/10 pt-2.5 text-[9px] font-bold uppercase tracking-[0.12em] text-[#1A3A2A]/55 dark:border-white/10 dark:text-slate-400 sm:text-[10px]">
              <span>Étape 0{phase + 1} · {HERO_PHASES[phase].title}</span>
              <span>Transformation en boucle · 16 secondes</span>
            </div>
          </div>
        </div>
      </section>

      {/* ══ PROJET À LA UNE ══ */}
      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <Link
          to="/plans/projet-logezi-1#plans-2d"
          className="group grid overflow-hidden rounded-[30px] border border-[#e9e6dc] bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl dark:border-[#2a352c] dark:bg-[#171f19] lg:grid-cols-2"
        >
          <div className="relative min-h-[280px] overflow-hidden bg-[#e8e8df] sm:min-h-[360px]">
            <img
              src="/plans/projet-logezi-1/vue-ensemble.png"
              alt="Vue 3D d’ensemble du projet LOGEZI 1"
              className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#101812]/75 via-transparent to-[#101812]/15" />
            <span className="absolute left-5 top-5 rounded-full border border-white/25 bg-black/25 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-white backdrop-blur-md">
              Projet à la une
            </span>
            <div className="absolute bottom-4 right-4 w-[38%] max-w-[180px] rounded-2xl border border-white/70 bg-[#fbfaf6]/95 p-2 shadow-2xl backdrop-blur-md transition-transform duration-500 group-hover:-translate-y-1 sm:bottom-5 sm:right-5 sm:p-2.5">
              <span className="mb-1.5 block text-center text-[9px] font-extrabold uppercase tracking-[0.12em] text-[#3A7D44]">
                Plan d’aménagement
              </span>
              <img
                src="/plans/projet-logezi-1/plan-architecture-preview.png"
                alt="Aperçu du plan 2D du projet LOGEZI 1"
                className="aspect-[3/4] w-full rounded-lg bg-white object-contain"
                loading="lazy"
              />
            </div>
            <span className="absolute bottom-5 left-5 font-display text-xl font-semibold text-white sm:text-2xl">
              Projet LOGEZI 1
            </span>
          </div>
          <div className="flex flex-col justify-center p-6 sm:p-9 lg:p-10">
            <span className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#3A7D44]">
              Maison contemporaine
            </span>
            <h2 className="mt-3 font-display text-2xl font-bold leading-tight text-slate-900 dark:text-white sm:text-3xl">
              Du jardin à la façade, découvrez le projet en 3D
            </h2>
            <p className="mt-3 text-sm leading-6 text-slate-500 dark:text-slate-400">
              Parcourez les rendus extérieurs et consultez les documents de conception de cette maison.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {['3 chambres', 'Garage', 'Terrasse'].map((feature) => (
                <span
                  key={feature}
                  className="rounded-full bg-[#3A7D44]/10 px-3 py-1.5 text-xs font-semibold text-[#2f6839] dark:bg-[#3A7D44]/20 dark:text-[#a6d39d]"
                >
                  {feature}
                </span>
              ))}
            </div>
            <span className="mt-7 inline-flex items-center gap-2 text-sm font-bold text-[#3A7D44] transition group-hover:gap-3 dark:text-[#a6d39d]">
              Voir le projet et les plans <ArrowRight size={16} />
            </span>
          </div>
        </Link>
      </section>

      {/* ══ STYLES ══ */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
            Parcourez par <span className="text-[#3A7D44]">style</span>
          </h2>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Trouvez le style qui correspond à votre projet.</p>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {STYLES.map(s => (
            <Link key={s.value} to={`/plans/annonces?style=${s.value}`}
              className="liquid-glass group flex flex-col items-center gap-3 rounded-[22px] p-5 text-center transition-all hover:-translate-y-1 dark:text-white">
              <div className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-[#3A7D44]/10 text-[#3A7D44] transition group-hover:bg-[#3A7D44] group-hover:text-white">
                <Layers size={20} />
              </div>
              <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">{s.label}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* ══ PLANS RÉCENTS ══ */}
      <section className="mx-auto max-w-6xl px-4 py-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex items-end justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
              Plans <span className="text-[#3A7D44]">récents</span>
            </h2>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Les dernières publications de nos architectes.</p>
          </div>
          <Link to="/plans/annonces" className="hidden items-center gap-1.5 text-sm font-semibold text-[#3A7D44] hover:underline sm:flex">
            Voir tout <ArrowRight size={15} />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3">
            {[...Array(6)].map((_, i) => <div key={i} className="aspect-[4/3] animate-pulse rounded-[26px] bg-slate-200 dark:bg-slate-800" />)}
          </div>
        ) : plans.length === 0 ? (
          <div className="liquid-glass rounded-[26px] p-10 text-center text-slate-500 dark:text-slate-400">
            Aucun plan disponible pour le moment.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3">
            {plans.map(p => <PlanPreviewCard key={p.id} plan={p} />)}
          </div>
        )}

        <Link to="/plans/annonces" className="mt-6 flex items-center justify-center gap-1.5 text-sm font-semibold text-[#3A7D44] hover:underline sm:hidden">
          Voir tous les plans <ArrowRight size={15} />
        </Link>
      </section>

      {/* ══ COMMENT ÇA MARCHE ══ */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
        <h2 className="mb-10 text-center font-display text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
          Comment ça marche
        </h2>
        <div className="grid gap-5 sm:grid-cols-3">
          {[
            { icon: Search, title: 'Parcourez ou décrivez', desc: 'Explorez notre catalogue ou décrivez le plan que vous avez en tête.' },
            { icon: MessageSquare, title: 'Échangez avec un architecte', desc: 'Contactez directement l\'architecte pour affiner les détails.' },
            { icon: CheckCircle, title: 'Recevez votre plan', desc: 'Obtenez votre plan 2D/3D complet, prêt pour la construction.' },
          ].map((step, i) => (
            <div key={i} className="liquid-glass rounded-[26px] p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-[#3A7D44]/10 text-[#3A7D44]">
                <step.icon size={20} />
              </div>
              <h3 className="mt-4 font-display font-bold text-slate-900 dark:text-white">{step.title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ══ CTA DOUBLE ══ */}
      <section className="mx-auto max-w-6xl px-4 py-4 sm:px-6 lg:px-8">
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="liquid-glass-dark relative overflow-hidden rounded-[26px] p-8">
            <ClipboardList size={28} className="text-[#4ade80]" />
            <h3 className="mt-4 font-display text-xl font-bold text-white">Un projet précis en tête ?</h3>
            <p className="mt-2 text-sm text-white/60">Décrivez votre projet, nos architectes vous recontactent avec une proposition adaptée.</p>
            <Link to="/demander-un-plan"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#3A7D44] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#2D6235]">
              Demander un plan sur mesure <ArrowRight size={15} />
            </Link>
          </div>
          <div className="liquid-glass relative overflow-hidden rounded-[26px] p-8">
            <UserRound size={28} className="text-[#3A7D44]" />
            <h3 className="mt-4 font-display text-xl font-bold text-slate-900 dark:text-white">Découvrez nos architectes</h3>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Des professionnels vérifiés, prêts à concevoir la maison de vos rêves.</p>
            <Link to="/architectes"
              className="mt-5 inline-flex items-center gap-2 rounded-xl border border-[#3A7D44]/30 bg-[#3A7D44]/10 px-5 py-2.5 text-sm font-bold text-[#3A7D44] transition hover:bg-[#3A7D44]/15">
              Voir l'annuaire <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </section>

      <div className="h-16" />
    </div>
  );
}