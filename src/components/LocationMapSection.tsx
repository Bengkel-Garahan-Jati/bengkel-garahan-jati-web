import { useState } from 'react';
import { Check, Compass, Copy, ExternalLink, MapPin, Navigation, Pencil } from 'lucide-react';
import type { WorkshopProfile } from '../data/workshopData';
import {
  buildGoogleMapsDirectionsUrl,
  buildGoogleMapsPlaceUrl,
  type MapTravelMode,
} from '../utils/workshopLogic';

interface LocationMapSectionProps {
  profile: WorkshopProfile;
  isAdmin: boolean;
  onUpdateLocation: (
    nextAddress: string,
    nextLandmark: string,
    nextLat: number,
    nextLng: number,
    nextWhatsappNumber: string
  ) => Promise<void>;
}


export function LocationMapSection({
  profile,
  isAdmin,
  onUpdateLocation,
}: LocationMapSectionProps) {
  const [originInput, setOriginInput] = useState('');
  const [travelMode, setTravelMode] = useState<MapTravelMode>('driving');
  const [copiedAddress, setCopiedAddress] = useState(false);

  // Admin-only editable workshop pin & WhatsApp settings (persisted to Firestore)
  const [editingLocation, setEditingLocation] = useState(false);
  const [draftAddress, setDraftAddress] = useState(profile.address);
  const [draftLandmark, setDraftLandmark] = useState(profile.landmark);
  const [draftLat, setDraftLat] = useState(String(profile.coordinates.lat));
  const [draftLng, setDraftLng] = useState(String(profile.coordinates.lng));
  const [draftWhatsapp, setDraftWhatsapp] = useState(profile.whatsappNumber);
  const [editError, setEditError] = useState<string | null>(null);
  const [isSavingLocation, setIsSavingLocation] = useState(false);

  const directionsUrl = buildGoogleMapsDirectionsUrl(
    profile.coordinates,
    originInput,
    travelMode
  );
  const placeUrl = buildGoogleMapsPlaceUrl(profile.coordinates);

  const handleCopyAddress = async () => {
    try {
      await navigator.clipboard.writeText(
        `${profile.name} — ${profile.address} (${profile.coordinates.lat.toFixed(5)}, ${profile.coordinates.lng.toFixed(5)})`
      );
      setCopiedAddress(true);
      window.setTimeout(() => setCopiedAddress(false), 2500);
    } catch {
      setCopiedAddress(false);
    }
  };

  const handleSaveLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedLat = Number(draftLat);
    const parsedLng = Number(draftLng);
    if (!draftAddress.trim()) {
      setEditError('Alamat bengkel tidak boleh kosong.');
      return;
    }
    if (
      Number.isNaN(parsedLat) ||
      Number.isNaN(parsedLng) ||
      parsedLat < -90 ||
      parsedLat > 90 ||
      parsedLng < -180 ||
      parsedLng > 180
    ) {
      setEditError('Koordinat GPS tidak valid. Masukkan lintang (-90 s.d. 90) dan bujur (-180 s.d. 180).');
      return;
    }

    setEditError(null);
    setIsSavingLocation(true);
    try {
      await onUpdateLocation(
        draftAddress.trim(),
        draftLandmark.trim(),
        parsedLat,
        parsedLng,
        draftWhatsapp.trim()
      );
      setEditingLocation(false);
    } catch (err) {
      setEditError(
        err instanceof Error ? err.message : 'Gagal menyimpan profil bengkel ke database.'
      );
    } finally {
      setIsSavingLocation(false);
    }
  };

  return (
    <section id="lokasi" className="py-20 sm:py-24 border-t border-slate-200 bg-[#F7F8FA]">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-[#B45309] mb-2">
              Lokasi &amp; Navigasi Google Maps
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
              Temukan lokasi {profile.name} dengan mudah
            </h2>
            <p className="mt-3 text-base text-slate-600 leading-relaxed">
              Masukkan titik keberangkatan Anda atau langsung buka petunjuk arah di Google Maps
              untuk mengantar komponen yang akan diperbaiki.
            </p>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setDraftAddress(profile.address);
                setDraftLandmark(profile.landmark);
                setDraftLat(String(profile.coordinates.lat));
                setDraftLng(String(profile.coordinates.lng));
                setDraftWhatsapp(profile.whatsappNumber);
                setEditingLocation((prev) => !prev);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors self-start md:self-auto whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>{editingLocation ? 'Tutup Editor Admin' : 'Ubah Lokasi & WhatsApp'}</span>
            </button>
          )}
        </div>

        {isAdmin && editingLocation && (
          <form
            onSubmit={handleSaveLocation}
            className="mb-8 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <h3 className="text-base font-bold text-slate-900">
              Sesuaikan Alamat, Koordinat GPS &amp; Nomor WhatsApp Bengkel (Tersimpan Permanen)
            </h3>
            {editError && (
              <p role="alert" className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
                {editError}
              </p>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="edit-address" className="block text-xs font-semibold text-slate-700 mb-1">
                  Alamat Lengkap Bengkel
                </label>
                <input
                  id="edit-address"
                  type="text"
                  maxLength={300}
                  value={draftAddress}
                  onChange={(e) => setDraftAddress(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="edit-landmark" className="block text-xs font-semibold text-slate-700 mb-1">
                  Patokan Lokasi
                </label>
                <input
                  id="edit-landmark"
                  type="text"
                  maxLength={250}
                  value={draftLandmark}
                  onChange={(e) => setDraftLandmark(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="edit-whatsapp" className="block text-xs font-semibold text-slate-700 mb-1">
                  Nomor WhatsApp Bengkel
                </label>
                <input
                  id="edit-whatsapp"
                  type="text"
                  maxLength={20}
                  value={draftWhatsapp}
                  onChange={(e) => setDraftWhatsapp(e.target.value)}
                  placeholder="081234567890"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="edit-lat" className="block text-xs font-semibold text-slate-700 mb-1">
                    Lintang (Latitude)
                  </label>
                  <input
                    id="edit-lat"
                    type="text"
                    value={draftLat}
                    onChange={(e) => setDraftLat(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="edit-lng" className="block text-xs font-semibold text-slate-700 mb-1">
                    Bujur (Longitude)
                  </label>
                  <input
                    id="edit-lng"
                    type="text"
                    value={draftLng}
                    onChange={(e) => setDraftLng(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                disabled={isSavingLocation}
                onClick={() => setEditingLocation(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSavingLocation}
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg cursor-pointer"
              >
                {isSavingLocation ? 'Menyimpan...' : 'Simpan Permanen'}
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left: Address & Route Planner Controls */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <div>
                <p className="text-xs font-semibold text-slate-500 mb-1">Alamat Bengkel</p>
                <p className="text-lg font-bold text-slate-900 leading-snug">
                  {profile.address}
                </p>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Patokan: {profile.landmark}
                </p>
                <p className="mt-2 text-xs font-mono tabular-nums text-slate-500">
                  Koordinat GPS: {profile.coordinates.lat.toFixed(5)}, {profile.coordinates.lng.toFixed(5)}
                </p>
              </div>

              <div className="pt-4 border-t border-slate-100 space-y-3">
                <label
                  htmlFor="route-origin"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Titik Asal Anda (Opsional)
                </label>
                <input
                  id="route-origin"
                  type="text"
                  value={originInput}
                  onChange={(e) => setOriginInput(e.target.value)}
                  placeholder="Contoh: Alun-Alun Jember, Kalibaru, Mayang"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                />

                <div>
                  <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Mode Perjalanan
                  </span>
                  <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg">
                    {[
                      { id: 'driving' as const, label: 'Kendaraan' },
                      { id: 'transit' as const, label: 'Transportasi' },
                      { id: 'walking' as const, label: 'Jalan Kaki' },
                    ].map((mode) => (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => setTravelMode(mode.id)}
                        className={`px-2 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          travelMode === mode.id
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {mode.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t border-slate-100">
              <a
                href={directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="google-maps-directions-link"
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-lg transition-colors whitespace-nowrap"
              >
                <Navigation className="w-4 h-4" />
                <span>Buka Navigasi Google Maps</span>
              </a>

              <div className="grid grid-cols-2 gap-2.5">
                <a
                  href={placeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Lihat Pin Maps</span>
                </a>
                <button
                  type="button"
                  onClick={handleCopyAddress}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  {copiedAddress ? (
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedAddress ? 'Alamat Tersalin' : 'Salin Alamat'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Right: Free Google Maps Public Embed (0 biaya, tanpa API key) */}
          <div className="lg:col-span-7 bg-[#0F172A] border border-slate-200 rounded-xl overflow-hidden flex flex-col min-h-[420px]">
            <div className="px-5 py-3.5 bg-[#0F172A] border-b border-slate-800 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-xs font-medium text-amber-400">
                <Compass className="w-4 h-4" />
                <span>Peta Lokasi Bengkel</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs font-mono tabular-nums text-slate-300">
                  {profile.coordinates.lat.toFixed(5)}°, {profile.coordinates.lng.toFixed(5)}°
                </span>
                <a
                  href={directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-white hover:text-amber-300 transition-colors"
                >
                  <span>Arahkan</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

            <div className="relative flex-1 min-h-[340px] bg-slate-100">
              <iframe
                title={`Peta lokasi ${profile.name}`}
                src={`https://maps.google.com/maps?q=${encodeURIComponent(
                  `${profile.coordinates.lat},${profile.coordinates.lng}`
                )}&hl=id&z=16&output=embed`}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="w-full h-full min-h-[340px] border-0"
              />
            </div>

            <div className="px-5 py-3.5 bg-[#0F172A] border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span>Akses kendaraan roda dua, mobil pikap, dan angkutan komponen berat.</span>
              <span>Tersedia area bongkar muat alat.</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
