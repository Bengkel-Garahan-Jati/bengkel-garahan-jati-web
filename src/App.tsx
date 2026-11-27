import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { ArrowDownRight, MessageCircle, Wrench } from 'lucide-react';
import {
  DEFAULT_WORKSHOP_PROFILE,
  INITIAL_REPAIR_CASES,
  WORKSHOP_IMAGES,
  type MachineId,
  type RepairCase,
  type WorkshopProfile,
} from './data/workshopData';
import { checkIsUserAdmin } from './services/firebaseClient';
import { initDriveAuth } from './services/googleDriveService';
import {
  saveWorkshopProfile,
  subscribePublishedRepairCases,
  subscribeWorkshopProfile,
} from './services/workshopFirestoreService';
import { normalizeIndonesianPhone } from './utils/workshopLogic';
import { Navbar } from './components/Navbar';
import { MachineBento } from './components/MachineBento';
import { RepairShowcase } from './components/RepairShowcase';
import { DriveGalleryPanel } from './components/DriveGalleryPanel';
import { WhatsAppBooking } from './components/WhatsAppBooking';
import { LocationMapSection } from './components/LocationMapSection';

export default function App() {
  const [cloudCases, setCloudCases] = useState<RepairCase[]>([]);
  const [isLoadingCloud, setIsLoadingCloud] = useState(true);
  const [profile, setProfile] = useState<WorkshopProfile>(DEFAULT_WORKSHOP_PROFILE);

  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const [preselectedMachines, setPreselectedMachines] = useState<MachineId[]>([]);
  const [preselectedToolHint, setPreselectedToolHint] = useState('');
  const [heroImageError, setHeroImageError] = useState(false);

  // Subscribe to Firebase Auth state & resolve admin privilege
  useEffect(() => {
    const unsubscribe = initDriveAuth((signedInUser) => {
      setUser(signedInUser);
      if (signedInUser) {
        void checkIsUserAdmin(signedInUser).then((adminStatus) => {
          setIsAdmin(adminStatus);
        });
      } else {
        setIsAdmin(false);
      }
    });
    return () => unsubscribe();
  }, []);

  // Subscribe to permanently published Firestore Before & After gallery (public read)
  useEffect(() => {
    const unsubscribeCases = subscribePublishedRepairCases(
      (cases) => {
        setCloudCases(cases);
        setIsLoadingCloud(false);
      },
      () => {
        setIsLoadingCloud(false);
      }
    );

    const unsubscribeProfile = subscribeWorkshopProfile((savedProfile) => {
      if (savedProfile) {
        setProfile(savedProfile);
      }
    });

    return () => {
      unsubscribeCases();
      unsubscribeProfile();
    };
  }, []);

  const allRepairCases: RepairCase[] = [...cloudCases, ...INITIAL_REPAIR_CASES];

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleSelectMachineForBooking = (machineId: MachineId) => {
    setPreselectedMachines([machineId]);
    setPreselectedToolHint('');
    scrollToSection('pemesanan');
  };

  const handleRequestSimilarRepair = (machines: MachineId[], toolSuggestion: string) => {
    setPreselectedMachines(machines);
    setPreselectedToolHint(toolSuggestion);
    scrollToSection('pemesanan');
  };

  const handleUpdateLocation = async (
    nextAddress: string,
    nextLandmark: string,
    nextLat: number,
    nextLng: number,
    nextWhatsappNumber: string
  ) => {
    const normalizedWa = normalizeIndonesianPhone(nextWhatsappNumber || profile.whatsappNumber);
    const formattedDisplay = normalizedWa.startsWith('62')
      ? `+62 ${normalizedWa.slice(2, 5)}-${normalizedWa.slice(5, 9)}-${normalizedWa.slice(9)}`
      : `+${normalizedWa}`;

    const nextProfile: WorkshopProfile = {
      ...profile,
      address: nextAddress,
      landmark: nextLandmark,
      whatsappNumber: normalizedWa,
      whatsappDisplay: formattedDisplay,
      coordinates: { lat: nextLat, lng: nextLng },
    };

    if (user && isAdmin) {
      await saveWorkshopProfile(nextProfile, user.uid);
    }
    setProfile(nextProfile);
  };

  return (
    <div id="beranda" className="min-h-screen flex flex-col bg-[#F7F8FA] text-[#0F172A]">
      <Navbar onOrderClick={() => scrollToSection('pemesanan')} />

      <main className="flex-1">
        {/* Hero Section: 2-column architectural split with items-stretch */}
        <section className="py-12 sm:py-16 lg:py-20 bg-[#F7F8FA]">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-between gap-8">
                <div className="space-y-5">
                  <p className="text-sm font-semibold text-[#B45309]">
                    Bengkel Bubut, Las &amp; Reparasi Alat Teknik
                  </p>
                  <h1 className="text-[clamp(2.25rem,4vw,3.5rem)] leading-[1.08] font-bold tracking-tight text-slate-900 [text-wrap:balance]">
                    Reparasi presisi segala macam alat kerja, dibuktikan sebelum dan sesudah
                  </h1>
                  <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                    Bengkel Garahan Jati melayani perbaikan komponen mesin, poros, blok silinder,
                    dan konstruksi logam menggunakan mesin bubut, las listrik, alat kolter silinder,
                    bor duduk presisi, serta plasma cutter.
                  </p>
                </div>

                <div className="space-y-5">
                  <div className="flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      onClick={() => scrollToSection('pemesanan')}
                      className="inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm sm:text-base font-semibold text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D97706]"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Pesan Layanan via WhatsApp</span>
                    </button>

                    <a
                      href="#sebelum-sesudah"
                      className="inline-flex items-center gap-1.5 px-2 py-3 text-sm font-semibold text-slate-700 hover:text-slate-900 underline-offset-4 hover:underline transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>Lihat Bukti Perbaikan</span>
                      <ArrowDownRight className="w-4 h-4" />
                    </a>
                  </div>

                  <p className="text-xs text-slate-500">
                    {profile.hoursWeekday} <span aria-hidden="true">·</span> {profile.address}
                  </p>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="relative w-full aspect-[16/10] lg:aspect-auto lg:h-full min-h-[280px] rounded-xl overflow-hidden bg-slate-900 border border-slate-200">
                  {!heroImageError ? (
                    <img
                      src={WORKSHOP_IMAGES.heroWorkshop}
                      alt="Suasana ruang kerja Bengkel Garahan Jati dengan mesin bubut, bor duduk, dan peralatan las"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImageError(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-slate-300 p-8 text-center">
                      <Wrench className="w-10 h-10 mb-3 text-amber-500" />
                      <p className="font-semibold text-base">Bengkel Garahan Jati</p>
                      <p className="text-xs text-slate-400 mt-1">
                        Mesin Bubut · Las Listrik · Kolter Silinder · Bor Duduk · Plasma Cutter
                      </p>
                    </div>
                  )}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-slate-950/80 via-slate-950/30 to-transparent" />
                  <p className="pointer-events-none absolute bottom-4 left-4 right-4 text-xs sm:text-sm font-medium text-white">
                    Pengerjaan langsung di bengkel dengan pemeriksaan ukur sebelum serah terima.
                  </p>
                </div>
              </div>
            </div>

            {/* Full-width 4-column workshop factual strip below hero split */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 pt-8 border-t border-slate-200">
              <div>
                <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900">
                  5 Mesin
                </p>
                <p className="mt-1 text-xs sm:text-sm text-slate-600">
                  Bubut, Las Listrik, Kolter, Bor Duduk &amp; Plasma Cutter
                </p>
              </div>
              <div>
                <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900">
                  ±0.02 mm
                </p>
                <p className="mt-1 text-xs sm:text-sm text-slate-600">
                  Toleransi pengerjaan bubut dan kolter silinder terukur
                </p>
              </div>
              <div>
                <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900">
                  100%
                </p>
                <p className="mt-1 text-xs sm:text-sm text-slate-600">
                  Transparansi foto kondisi sebelum &amp; sesudah perbaikan
                </p>
              </div>
              <div>
                <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900">
                  Langsung
                </p>
                <p className="mt-1 text-xs sm:text-sm text-slate-600">
                  Konsultasi estimasi via WhatsApp &amp; arah Google Maps
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 5 Precision Machines Bento Grid */}
        <MachineBento onSelectMachine={handleSelectMachineForBooking} />

        {/* Interactive Before & After Proof Gallery (Cloud + Curated) */}
        <RepairShowcase
          cases={allRepairCases}
          isLoadingCloud={isLoadingCloud}
          onRequestSimilarRepair={handleRequestSimilarRepair}
        />

        {/* Admin Panel & Google Drive Documentation Archive */}
        <DriveGalleryPanel
          user={user}
          isAdmin={isAdmin}
          publishedCloudCases={cloudCases}
          onAuthChanged={(nextUser, nextAdmin) => {
            setUser(nextUser);
            setIsAdmin(nextAdmin);
          }}
          onPublishedNewCase={() => scrollToSection('sebelum-sesudah')}
        />

        {/* WhatsApp Service Booking Form */}
        <WhatsAppBooking
          profile={profile}
          preselectedMachines={preselectedMachines}
          preselectedToolHint={preselectedToolHint}
        />

        {/* Google Maps Location & Navigation */}
        <LocationMapSection
          profile={profile}
          isAdmin={isAdmin}
          onUpdateLocation={handleUpdateLocation}
        />
      </main>

      {/* Quiet Industrial Footer */}
      <footer className="border-t border-slate-200 bg-white py-10">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <p
              className="text-base font-bold text-slate-900"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {profile.name}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {profile.address} <span aria-hidden="true">·</span> {profile.hoursWeekday}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-slate-600">
            <a href="#fasilitas-mesin" className="hover:text-slate-900">
              Fasilitas Mesin
            </a>
            <a href="#sebelum-sesudah" className="hover:text-slate-900">
              Sebelum &amp; Sesudah
            </a>
            <a href="#galeri-drive" className="hover:text-slate-900">
              Panel Admin
            </a>
            <a href="#pemesanan" className="hover:text-slate-900">
              Pemesanan WhatsApp
            </a>
            <a href="#lokasi" className="hover:text-slate-900">
              Lokasi Maps
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
