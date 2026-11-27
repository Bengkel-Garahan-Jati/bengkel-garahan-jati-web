import { useState } from 'react';
import { ArrowRight, Wrench } from 'lucide-react';
import { WORKSHOP_MACHINES, type MachineId } from '../data/workshopData';

interface MachineBentoProps {
  onSelectMachine: (machineId: MachineId) => void;
}

export function MachineBento({ onSelectMachine }: MachineBentoProps) {
  const [featuredImageError, setFeaturedImageError] = useState(false);

  return (
    <section id="fasilitas-mesin" className="py-20 sm:py-24 border-t border-slate-200 bg-white">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
        <div className="max-w-2xl mb-12">
          <p className="text-sm font-semibold text-[#B45309] mb-2">
            Fasilitas Mesin Bengkel
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
            Lima mesin presisi untuk memperbaiki segala jenis alat kerja
          </h2>
          <p className="mt-4 text-base text-slate-600 leading-relaxed">
            Seluruh pekerjaan bubut, kolter silinder, pengelasan struktur, pengeboran tegak lurus,
            hingga pemotongan pelat baja dikerjakan langsung di bengkel kami dengan pengukuran ketat.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {WORKSHOP_MACHINES.map((machine) => {
            const isFeatured = Boolean(machine.featured);
            return (
              <article
                key={machine.id}
                className={`flex flex-col justify-between bg-[#F8FAFC] border border-slate-200 rounded-xl p-6 sm:p-8 ${
                  isFeatured ? 'md:col-span-2' : ''
                }`}
              >
                <div className={isFeatured ? 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch' : 'space-y-4'}>
                  <div className={isFeatured ? 'lg:col-span-7 flex flex-col justify-between space-y-4' : 'space-y-4'}>
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums mb-2">
                        <span>{machine.precisionMetric}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{machine.englishName}</span>
                      </div>
                      <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                        {machine.index} {machine.name}
                      </h3>
                    </div>

                    <p className="text-sm sm:text-[15px] text-slate-600 leading-relaxed">
                      {machine.summary}
                    </p>

                    <div className="pt-3 border-t border-slate-200/80 space-y-2">
                      <p className="text-xs font-mono tabular-nums text-slate-500">
                        {machine.capacitySpec}
                      </p>
                      <ul className="space-y-1.5 text-sm text-slate-700">
                        {machine.applications.map((app) => (
                          <li key={app} className="flex items-start gap-2">
                            <span className="text-[#B45309] font-semibold mt-0.5" aria-hidden="true">
                              –
                            </span>
                            <span>{app}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {isFeatured && machine.image && (
                    <div className="lg:col-span-5 flex flex-col">
                      <div className="relative w-full h-56 lg:h-full min-h-[220px] rounded-lg overflow-hidden bg-slate-900">
                        {!featuredImageError ? (
                          <img
                            src={machine.image}
                            alt={machine.imageAlt ?? machine.name}
                            referrerPolicy="no-referrer"
                            onError={() => setFeaturedImageError(true)}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center text-slate-300 p-4 text-center">
                            <Wrench className="w-8 h-8 mb-2 text-amber-500" />
                            <span className="text-sm font-medium">{machine.name}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-6 pt-4 border-t border-slate-200/80 flex items-center justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => onSelectMachine(machine.id)}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 hover:text-[#B45309] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-slate-900"
                  >
                    <span>Pesan layanan {machine.name}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
