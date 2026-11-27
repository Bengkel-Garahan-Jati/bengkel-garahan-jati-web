import { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, MessageCircle } from 'lucide-react';
import {
  WORKSHOP_MACHINES,
  type MachineId,
  type WorkshopProfile,
} from '../data/workshopData';
import {
  buildWhatsAppOrderUrl,
  formatWhatsAppOrderMessage,
  validateBookingForm,
  type BookingFormData,
  type BookingValidationErrors,
} from '../utils/workshopLogic';

interface WhatsAppBookingProps {
  profile: WorkshopProfile;
  preselectedMachines: MachineId[];
  preselectedToolHint: string;
}

export function WhatsAppBooking({
  profile,
  preselectedMachines,
  preselectedToolHint,
}: WhatsAppBookingProps) {
  const [formData, setFormData] = useState<BookingFormData>({
    customerName: '',
    customerPhone: '',
    toolName: '',
    selectedMachines: ['mesin-bubut'],
    damageDescription: '',
    preferredDate: '',
  });
  const [errors, setErrors] = useState<BookingValidationErrors>({});
  const [submittedOrder, setSubmittedOrder] = useState<{
    url: string;
    message: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (preselectedMachines.length > 0) {
      setFormData((prev) => ({
        ...prev,
        selectedMachines: preselectedMachines,
        toolName: preselectedToolHint ? preselectedToolHint : prev.toolName,
      }));
      setErrors((prev) => ({ ...prev, selectedMachines: undefined }));
    }
  }, [preselectedMachines, preselectedToolHint]);

  const toggleMachine = (id: MachineId) => {
    setFormData((prev) => {
      const next = prev.selectedMachines.includes(id)
        ? prev.selectedMachines.filter((item) => item !== id)
        : [...prev.selectedMachines, id];
      return { ...prev, selectedMachines: next };
    });
    setErrors((prev) => ({ ...prev, selectedMachines: undefined }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validateBookingForm(formData);
    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      setSubmittedOrder(null);
      return;
    }

    const result = buildWhatsAppOrderUrl(
      profile.whatsappNumber,
      profile.name,
      formData
    );
    setSubmittedOrder(result);
    setCopied(false);
  };

  const handleCopyMessage = async () => {
    const text =
      submittedOrder?.message ??
      formatWhatsAppOrderMessage(profile.name, formData);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const previewMessage = formatWhatsAppOrderMessage(profile.name, {
    ...formData,
    customerName: formData.customerName || '[Nama Anda]',
    customerPhone: formData.customerPhone || '[No. WhatsApp Anda]',
    toolName: formData.toolName || '[Nama Alat / Komponen]',
    damageDescription:
      formData.damageDescription || '[Uraian kerusakan atau ukuran yang diinginkan]',
  });

  return (
    <section
      id="pemesanan"
      className="py-20 sm:py-24 border-t border-slate-200 bg-[#0F172A] text-slate-100"
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
        <div className="max-w-2xl mb-12">
          <p className="text-sm font-semibold text-amber-400 mb-2">
            Pemesanan Layanan via WhatsApp
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white [text-wrap:balance]">
            Kirim detail kerusakan alat, langsung terhubung dengan teknisi kami
          </h2>
          <p className="mt-3 text-base text-slate-300 leading-relaxed">
            Isi jenis alat dan layanan mesin yang diperlukan. Sistem akan menyusun pesan terstruktur
            yang siap dikirim ke WhatsApp {profile.name} ({profile.whatsappDisplay}) untuk estimasi
            biaya dan jadwal pengerjaan.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Booking Form */}
          <form
            onSubmit={handleSubmit}
            noValidate
            className="lg:col-span-7 bg-[#1E293B] border border-slate-700/80 rounded-xl p-6 sm:p-8 space-y-5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label
                  htmlFor="booking-name"
                  className="block text-sm font-medium text-slate-200 mb-1.5"
                >
                  Nama Lengkap
                </label>
                <input
                  id="booking-name"
                  type="text"
                  value={formData.customerName}
                  onChange={(e) => {
                    setFormData((prev) => ({ ...prev, customerName: e.target.value }));
                    setErrors((prev) => ({ ...prev, customerName: undefined }));
                  }}
                  placeholder="Contoh: Budi Santoso"
                  aria-invalid={Boolean(errors.customerName)}
                  className="w-full rounded-lg border border-slate-600 bg-slate-900/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-400 focus:border-amber-400 focus:outline-none"
                />
                {errors.customerName && (
                  <p role="alert" className="mt-1.5 text-xs text-amber-300">
                    {errors.customerName}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="booking-phone"
                  className="block text-sm font-medium text-slate-200 mb-1.5"
                >
                  Nomor WhatsApp Anda
                </label>
                <input
                  id="booking-phone"
                  type="tel"
                  value={formData.customerPhone}
                  onChange={(e) => {
                    setFormData((prev) => ({ ...prev, customerPhone: e.target.value }));
                    setErrors((prev) => ({ ...prev, customerPhone: undefined }));
                  }}
                  placeholder="Contoh: 081234567890"
                  aria-invalid={Boolean(errors.customerPhone)}
                  className="w-full rounded-lg border border-slate-600 bg-slate-900/80 px-3.5 py-2.5 text-sm font-mono text-white placeholder:text-slate-400 focus:border-amber-400 focus:outline-none"
                />
                {errors.customerPhone && (
                  <p role="alert" className="mt-1.5 text-xs text-amber-300">
                    {errors.customerPhone}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label
                  htmlFor="booking-tool"
                  className="block text-sm font-medium text-slate-200 mb-1.5"
                >
                  Nama Alat / Komponen
                </label>
                <input
                  id="booking-tool"
                  type="text"
                  value={formData.toolName}
                  onChange={(e) => {
                    setFormData((prev) => ({ ...prev, toolName: e.target.value }));
                    setErrors((prev) => ({ ...prev, toolName: undefined }));
                  }}
                  placeholder="Contoh: Poros pompa, blok silinder genset"
                  aria-invalid={Boolean(errors.toolName)}
                  className="w-full rounded-lg border border-slate-600 bg-slate-900/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-400 focus:border-amber-400 focus:outline-none"
                />
                {errors.toolName && (
                  <p role="alert" className="mt-1.5 text-xs text-amber-300">
                    {errors.toolName}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="booking-date"
                  className="block text-sm font-medium text-slate-200 mb-1.5"
                >
                  Rencana Tanggal Antar (Opsional)
                </label>
                <input
                  id="booking-date"
                  type="date"
                  value={formData.preferredDate}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, preferredDate: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-600 bg-slate-900/80 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                />
              </div>
            </div>

            <fieldset>
              <legend className="block text-sm font-medium text-slate-200 mb-2">
                Pilih Layanan Mesin yang Dibutuhkan
              </legend>
              <div className="flex flex-wrap gap-2">
                {WORKSHOP_MACHINES.map((machine) => {
                  const selected = formData.selectedMachines.includes(machine.id);
                  return (
                    <button
                      key={machine.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleMachine(machine.id)}
                      className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        selected
                          ? 'bg-[#D97706] border-[#D97706] text-white'
                          : 'bg-slate-900/70 border-slate-600 text-slate-200 hover:border-slate-400'
                      }`}
                    >
                      {machine.name}
                    </button>
                  );
                })}
              </div>
              {errors.selectedMachines && (
                <p role="alert" className="mt-1.5 text-xs text-amber-300">
                  {errors.selectedMachines}
                </p>
              )}
            </fieldset>

            <div>
              <label
                htmlFor="booking-description"
                className="block text-sm font-medium text-slate-200 mb-1.5"
              >
                Detail Kerusakan atau Spesifikasi Pekerjaan
              </label>
              <textarea
                id="booking-description"
                rows={4}
                value={formData.damageDescription}
                onChange={(e) => {
                  setFormData((prev) => ({ ...prev, damageDescription: e.target.value }));
                  setErrors((prev) => ({ ...prev, damageDescription: undefined }));
                }}
                placeholder="Ceritakan kondisi kerusakan, ukuran diameter/ulir bila ada, atau bahan logamnya."
                aria-invalid={Boolean(errors.damageDescription)}
                className="w-full rounded-lg border border-slate-600 bg-slate-900/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-400 focus:border-amber-400 focus:outline-none"
              />
              {errors.damageDescription && (
                <p role="alert" className="mt-1.5 text-xs text-amber-300">
                  {errors.damageDescription}
                </p>
              )}
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-4">
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#D97706] hover:bg-[#B45309] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Siapkan Pesan WhatsApp</span>
              </button>
              <span className="text-xs text-slate-400">
                Gratis konsultasi kerusakan sebelum pengerjaan dimulai.
              </span>
            </div>
          </form>

          {/* Right column: Live WhatsApp Preview & Direct Launch */}
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-[#1E293B] border border-slate-700/80 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-bold text-white">
                  Pratinjau Pesan WhatsApp
                </h3>
                <span className="text-xs font-mono text-slate-400 tabular-nums">
                  {profile.whatsappDisplay}
                </span>
              </div>

              <pre
                data-testid="whatsapp-message-preview"
                className="whitespace-pre-wrap break-words rounded-lg bg-slate-950/70 border border-slate-700/70 p-4 text-xs sm:text-sm text-slate-200 font-sans leading-relaxed"
              >
                {submittedOrder ? submittedOrder.message : previewMessage}
              </pre>

              {submittedOrder ? (
                <div
                  data-testid="whatsapp-ready-panel"
                  className="rounded-lg border border-emerald-500/40 bg-emerald-950/50 p-4 space-y-3"
                >
                  <p className="text-sm font-semibold text-emerald-200">
                    Pesanan siap dikirim ke WhatsApp Bengkel Garahan Jati.
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    <a
                      href={submittedOrder.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>Kirim via WhatsApp Sekarang</span>
                      <ExternalLink className="w-4 h-4" />
                    </a>
                    <button
                      type="button"
                      onClick={handleCopyMessage}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                      <span>{copied ? 'Pesan Tersalin' : 'Salin Pesan'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-400 leading-relaxed">
                  Lengkapi formulir di sebelah kiri lalu klik{' '}
                  <strong className="text-slate-200">Siapkan Pesan WhatsApp</strong> untuk membuka
                  tautan chat langsung bersama teknisi.
                </p>
              )}
            </div>

            <div className="border border-slate-700/70 rounded-xl p-5 space-y-2 text-sm text-slate-300">
              <p className="font-semibold text-white">Jam Layanan Bengkel</p>
              <p>{profile.hoursWeekday}</p>
              <p className="text-xs text-slate-400">{profile.hoursWeekend}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
