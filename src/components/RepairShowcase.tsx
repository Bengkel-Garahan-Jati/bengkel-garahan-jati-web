import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import {
  REPAIR_CATEGORIES,
  type MachineId,
  type RepairCase,
  type RepairCategory,
} from '../data/workshopData';
import { filterRepairCases } from '../utils/workshopLogic';
import { BeforeAfterSlider } from './BeforeAfterSlider';

interface RepairShowcaseProps {
  cases: RepairCase[];
  isLoadingCloud?: boolean;
  onRequestSimilarRepair: (machines: MachineId[], toolSuggestion: string) => void;
}

export function RepairShowcase({
  cases,
  isLoadingCloud = false,
  onRequestSimilarRepair,
}: RepairShowcaseProps) {
  const [activeCategory, setActiveCategory] = useState<RepairCategory>('semua');
  const filteredCases = filterRepairCases(cases, activeCategory);

  return (
    <section
      id="sebelum-sesudah"
      className="py-20 sm:py-24 border-t border-slate-200 bg-[#F7F8FA]"
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-[#B45309] mb-2">
              Bukti Nyata Perbaikan
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
              Foto sebelum dan sesudah pengerjaan bengkel
            </h2>
            <p className="mt-3 text-base text-slate-600 leading-relaxed">
              Geser garis tengah pada setiap foto untuk membandingkan kondisi komponen saat masuk
              bengkel dan hasil akhir setelah proses reparasi.
              {isLoadingCloud ? ' Memuat pembaruan galeri terbaru...' : ''}
            </p>
          </div>

          {/* Interactive category filter controls */}
          <div
            role="tablist"
            aria-label="Filter kategori perbaikan"
            className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/80 rounded-lg self-start lg:self-auto"
          >
            {REPAIR_CATEGORIES.map((cat) => {
              const isSelected = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        {filteredCases.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
            <p className="text-base font-semibold text-slate-900">
              Belum ada dokumentasi untuk kategori ini.
            </p>
            <p className="mt-1 text-sm text-slate-600">
              Pilih kategori lain atau tambahkan dokumentasi baru melalui panel Admin di bawah.
            </p>
            <button
              type="button"
              onClick={() => setActiveCategory('semua')}
              className="mt-4 px-4 py-2 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              Tampilkan Semua Pekerjaan
            </button>
          </div>
        ) : (
          <div
            data-testid="repair-cases-grid"
            className="grid grid-cols-1 lg:grid-cols-2 gap-8"
          >
            {filteredCases.map((item) => (
              <article
                key={item.id}
                className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-6"
              >
                <div className="space-y-5">
                  <BeforeAfterSlider
                    id={item.id}
                    title={item.title}
                    beforeImage={item.beforeImage}
                    afterImage={item.afterImage}
                    beforeAlt={item.beforeAlt}
                    afterAlt={item.afterAlt}
                  />

                  <div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                      <span className="font-medium text-slate-700">{item.categoryLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">Toleransi {item.toleranceAchieved}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.turnaroundTime}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.completedDate}</span>
                      {item.source === 'drive' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-[#B45309]">Galeri Permanen</span>
                        </>
                      )}
                    </div>

                    <h3 className="mt-2 text-lg sm:text-xl font-bold tracking-tight text-slate-900">
                      {item.title}
                    </h3>

                    <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 text-sm">
                      <div>
                        <p className="text-xs font-semibold text-slate-500 mb-1">
                          Kondisi Awal
                        </p>
                        <p className="text-slate-600 leading-relaxed">
                          {item.beforeCondition}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-[#B45309] mb-1">
                          Hasil Perbaikan
                        </p>
                        <p className="text-slate-700 leading-relaxed">
                          {item.afterResult}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
                  <p className="text-xs text-slate-500">
                    Mesin: <span className="text-slate-700 font-medium">{item.machineLabels.join(' · ')}</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => onRequestSimilarRepair(item.machinesUsed, item.title)}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 hover:text-[#B45309] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Pesan Perbaikan Serupa</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
