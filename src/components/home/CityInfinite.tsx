import type { CSSProperties } from 'react';

/* Ville moderne infinie : 3 plans en parallaxe qui défilent en boucle.
   Chaque tuile fait 2040 px et est répétée 3 fois ; le défilement
   translate de -33,333 % (une tuile) puis boucle sans couture. */

const TILE = 2040;

const litWindows = (base: string, size = '34px 46px', alpha = 0.9): CSSProperties => ({
  backgroundColor: base,
  backgroundImage:
    `radial-gradient(circle 2.3px at 10px 12px, rgba(255,196,115,${alpha}) 2px, transparent 2.8px),` +
    `radial-gradient(circle 2.3px at 24px 32px, rgba(255,220,160,${alpha * 0.65}) 2px, transparent 2.8px)`,
  backgroundSize: size,
});

/* ---------- plans lointains ---------- */

const FAR = [
  { w: 160, h: 38, c: '#121a2e' }, { w: 120, h: 30, c: '#0f1626' },
  { w: 190, h: 48, c: '#141c31' }, { w: 140, h: 34, c: '#101827' },
  { w: 230, h: 52, c: '#121a2e' }, { w: 150, h: 36, c: '#0f1626' },
  { w: 170, h: 42, c: '#141c31' }, { w: 210, h: 46, c: '#101827' },
  { w: 130, h: 32, c: '#121a2e' }, { w: 200, h: 44, c: '#0f1626' },
  { w: 160, h: 37, c: '#141c31' }, { w: 180, h: 40, c: '#101827' },
];

const MID = [
  { w: 180, h: 42, c: '#2c3549', antenna: false },
  { w: 140, h: 30, c: '#3d3a33', antenna: false },
  { w: 220, h: 48, c: '#232b3d', antenna: true },
  { w: 160, h: 34, c: '#4a3f36', antenna: false },
  { w: 200, h: 40, c: '#2f3a4d', antenna: false },
  { w: 150, h: 28, c: '#3a3230', antenna: false },
  { w: 240, h: 46, c: '#263044', antenna: true },
  { w: 170, h: 36, c: '#443830', antenna: false },
  { w: 190, h: 32, c: '#2c3648', antenna: false },
  { w: 210, h: 44, c: '#332e3a', antenna: true },
  { w: 180, h: 30, c: '#3d3a33', antenna: false },
];

/* ---------- premier plan : les maisons ---------- */

type HouseSpec = {
  w: number; bodyH: number; roofH: number; color: string; roof: string;
};

const HOUSES: HouseSpec[] = [
  { w: 240, bodyH: 178, roofH: 54, color: '#e8dcc8', roof: '#43313e' },
  { w: 210, bodyH: 158, roofH: 48, color: '#c96f4a', roof: '#2f2a33' },
  { w: 270, bodyH: 196, roofH: 58, color: '#d9c8a9', roof: '#503a30' },
  { w: 220, bodyH: 166, roofH: 50, color: '#9db08c', roof: '#33402f' },
  { w: 250, bodyH: 184, roofH: 56, color: '#e3d3b8', roof: '#3b2f3a' },
  { w: 240, bodyH: 172, roofH: 52, color: '#b98a5e', roof: '#463233' },
  { w: 150, bodyH: 210, roofH: 44, color: '#cbb59a', roof: '#2f2a33' },
];

function House({ spec }: { spec: HouseSpec }) {
  return (
    <div className="relative flex-none" style={{ width: spec.w }}>
      {/* cheminée */}
      <div className="absolute right-[16%] -top-2 h-9 w-3.5 bg-[#6b4a3a]" />
      {/* toit */}
      <div
        className="relative z-10 mx-[-7px]"
        style={{ height: spec.roofH, background: spec.roof, clipPath: 'polygon(50% 0, 100% 100%, 0 100%)' }}
      />
      {/* façade */}
      <div className="relative" style={{ height: spec.bodyH, background: spec.color }}>
        <div className="absolute inset-x-0 top-0 h-1.5 bg-black/15" />
        {/* fenêtres chaudes */}
        <div className="absolute left-[11%] top-[20%] h-[36%] w-[24%] border-2 border-black/35 bg-amber-200 shadow-[0_0_18px_rgba(255,190,100,0.65)]">
          <div className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-black/35" />
        </div>
        <div className="absolute right-[11%] top-[20%] h-[36%] w-[24%] border-2 border-black/35 bg-amber-100/95 shadow-[0_0_18px_rgba(255,190,100,0.55)]">
          <div className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-black/35" />
        </div>
        {/* porte */}
        <div className="absolute bottom-0 left-1/2 h-[54%] w-[21%] -translate-x-1/2 rounded-t-[3px] bg-[#2e2018]">
          <div className="absolute right-[18%] top-1/2 h-1.5 w-1.5 rounded-full bg-amber-300" />
          <div className="absolute inset-x-[-30%] bottom-[-5px] h-[5px] bg-black/30" />
        </div>
        {/* buissons */}
        <div className="absolute -bottom-1 left-[4%] h-5 w-9 rounded-full bg-[#2c4a2e]" />
        <div className="absolute -bottom-1 right-[5%] h-4 w-7 rounded-full bg-[#35573a]" />
      </div>
    </div>
  );
}

function Tree({ w }: { w: number }) {
  return (
    <div className="relative flex-none" style={{ width: w }}>
      <div className="absolute bottom-0 left-1/2 h-16 w-2 -translate-x-1/2 bg-[#3a2a22]" />
      <div className="relative mx-auto h-28 w-[86%]">
        <div className="absolute left-1/2 top-0 h-16 w-16 -translate-x-1/2 rounded-full bg-[#2c4a2e]" />
        <div className="absolute bottom-2 left-[8%] h-12 w-12 rounded-full bg-[#35573a]" />
        <div className="absolute bottom-2 right-[8%] h-12 w-12 rounded-full bg-[#243d28]" />
        <div className="absolute left-[30%] top-[18%] h-5 w-5 rounded-full bg-[#4a7a4a]/70" />
      </div>
    </div>
  );
}

function Lamp({ w, delay }: { w: number; delay: number }) {
  return (
    <div className="relative flex-none self-end" style={{ width: w, height: 150 }}>
      <div className="absolute bottom-0 left-1/2 h-[118px] w-[3px] -translate-x-1/2 bg-[#1c2233]" />
      <div
        className="lamp-pulse absolute left-1/2 top-0 h-4 w-4 -translate-x-1/2 rounded-full bg-amber-200 shadow-[0_0_26px_8px_rgba(255,196,110,0.55)]"
        style={{ animationDelay: `${delay}s` }}
      />
    </div>
  );
}

/* une tuile complète du premier plan : 2040 px, maison après maison */
function ForegroundTile() {
  return (
    <div className="flex flex-none items-end" style={{ width: TILE }}>
      <House spec={HOUSES[0]} />
      <Tree w={100} />
      <House spec={HOUSES[1]} />
      <Lamp w={70} delay={0} />
      <House spec={HOUSES[2]} />
      <Tree w={120} />
      <House spec={HOUSES[3]} />
      <House spec={HOUSES[4]} />
      <Lamp w={70} delay={1.4} />
      <Tree w={100} />
      <House spec={HOUSES[5]} />
      <House spec={HOUSES[6]} />
    </div>
  );
}

function Car({ color, flip = false }: { color: string; flip?: boolean }) {
  return (
    <div style={{ transform: flip ? 'scaleX(-1)' : undefined }}>
      <div className="relative h-[26px] w-[124px] rounded-[9px]" style={{ background: color }}>
        <div className="absolute -top-[15px] left-[24%] h-[17px] w-[50%] rounded-t-[10px] bg-[#141926]">
          <div className="absolute inset-x-[14%] top-[3px] h-[8px] rounded-sm bg-amber-100/80" />
        </div>
        <div className="absolute -bottom-[7px] left-[16%] h-4 w-4 rounded-full border-2 border-slate-500 bg-[#0b0e16]" />
        <div className="absolute -bottom-[7px] right-[16%] h-4 w-4 rounded-full border-2 border-slate-500 bg-[#0b0e16]" />
        <div className="absolute right-[-3px] top-[7px] h-2 w-2 rounded-full bg-amber-200 shadow-[0_0_10px_3px_rgba(255,210,120,0.8)]" />
        <div className="absolute left-[-3px] top-[8px] h-1.5 w-1.5 rounded-full bg-red-400 shadow-[0_0_8px_2px_rgba(248,113,113,0.7)]" />
      </div>
    </div>
  );
}

const STARS = Array.from({ length: 30 }, (_, i) => ({
  left: `${(i * 37.7 + 11) % 100}%`,
  top: `${(i * 13.3 + 3) % 30}%`,
  size: i % 3 === 0 ? 2.4 : 1.4,
  opacity: 0.35 + ((i * 7) % 10) / 18,
}));

export default function CityInfinite() {
  return (
    <div
      className="absolute inset-0 overflow-hidden"
      style={{
        background:
          'linear-gradient(to bottom, #0c1711 0%, #1b3024 36%, #465741 56%, #786c4d 70%, #b89063 82%, #332d25 100%)',
      }}
    >
      {/* étoiles + lune */}
      {STARS.map((s, i) => (
        <div
          key={i}
          className="absolute rounded-full bg-white"
          style={{ left: s.left, top: s.top, width: s.size, height: s.size, opacity: s.opacity }}
        />
      ))}
      <div className="absolute right-[12%] top-[7%] h-12 w-12 rounded-full bg-[#f3e9cf] shadow-[0_0_40px_10px_rgba(243,233,207,0.25)]" />
      <div className="absolute right-[13.2%] top-[6%] h-10 w-10 rounded-full bg-[#1b2947]/35" />

      {/* nuages */}
      <div className="cloud-drift absolute left-[6%] top-[13%] h-[5%] w-[34%] rounded-full bg-white/10 blur-xl" />
      <div className="cloud-drift-2 absolute left-[52%] top-[20%] h-[4%] w-[28%] rounded-full bg-[#ffd9b0]/15 blur-xl" />
      <div className="cloud-drift absolute left-[30%] top-[27%] h-[3.5%] w-[22%] rounded-full bg-white/10 blur-lg" />

      {/* soleil couchant à l'horizon */}
      <div
        className="absolute left-[58%] top-[62%] h-[38%] w-[46%] -translate-x-1/2 rounded-full blur-2xl"
        style={{ background: 'radial-gradient(ellipse at center, rgba(255,178,96,0.55) 0%, rgba(255,150,80,0.18) 55%, transparent 75%)' }}
      />

      {/* plan lointain — skyline */}
      <div className="absolute bottom-[11%] left-0 flex items-end" style={{ width: TILE * 3 }}>
        <div className="scroll-loop flex items-end">
          {[0, 1, 2].map((copy) => (
            <div key={copy} className="flex flex-none items-end" style={{ width: TILE }}>
              {FAR.map((b, i) => (
                <div key={i} style={{ ...litWindows(b.c, '30px 40px', 0.55), width: b.w, height: `${b.h}vh` }} className="relative flex-none border-t border-white/5" />
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* plan médian — immeubles modernes */}
      <div className="absolute bottom-[7.5%] left-0 flex items-end" style={{ width: TILE * 3 }}>
        <div className="scroll-loop-mid flex items-end">
          {[0, 1, 2].map((copy) => (
            <div key={copy} className="flex flex-none items-end" style={{ width: TILE }}>
              {MID.map((b, i) => (
                <div
                  key={i}
                  className="relative flex-none border-t-2 border-white/10"
                  style={{ ...litWindows(b.c), width: b.w, height: `${b.h}vh` }}
                >
                  {b.antenna && (
                    <>
                      <div className="absolute -top-7 left-1/2 h-7 w-[3px] -translate-x-1/2 bg-[#1a2133]" />
                      <div className="absolute -top-[30px] left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-red-400 shadow-[0_0_8px_2px_rgba(248,113,113,0.8)]" />
                    </>
                  )}
                  {i % 3 === 0 && <div className="absolute -top-2.5 left-[18%] h-2.5 w-[38%] bg-black/30" />}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* trottoir */}
      <div className="absolute bottom-[4.6%] h-[1.5%] w-full bg-gradient-to-b from-[#4a4258] to-[#332c42]" />

      {/* premier plan — les maisons défilent */}
      <div className="absolute bottom-[6%] left-0 flex items-end" style={{ width: TILE * 3 }}>
        <div className="scroll-loop-fast flex items-end">
          {[0, 1, 2].map((copy) => (
            <ForegroundTile key={copy} />
          ))}
        </div>
      </div>

      {/* route */}
      <div className="absolute bottom-0 h-[6%] w-full bg-gradient-to-b from-[#1b1e2b] to-[#0a0c13]">
        <div className="absolute inset-x-0 top-0 h-[3px] bg-white/10" />
        <div className="absolute left-0" style={{ width: TILE * 3 }}>
          <div className="scroll-loop-fast flex w-max">
            {[0, 1, 2].map((copy) => (
              <div
                key={copy}
                className="h-[5px] flex-none rounded-full"
                style={{
                  width: TILE,
                  background: 'repeating-linear-gradient(90deg, rgba(166,211,157,0.85) 0 36px, transparent 36px 68px)',
                }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* voitures */}
      <div className="car-right absolute bottom-[1.6%] left-0" style={{ animationDelay: '-3s' }}>
        <Car color="#7a3b2e" />
      </div>
      <div className="car-left absolute bottom-[3.4%] left-0 opacity-90" style={{ animationDelay: '-8s' }}>
        <div className="scale-[0.78]">
          <Car color="#33506e" flip />
        </div>
      </div>
      <div className="car-right absolute bottom-[2%] left-0" style={{ animationDelay: '-8.5s' }}>
        <div className="scale-[0.62] opacity-80">
          <Car color="#4a4a55" />
        </div>
      </div>

      {/* voile bas pour la lisibilité du texte */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[34%] bg-gradient-to-t from-black/55 to-transparent" />
    </div>
  );
}
