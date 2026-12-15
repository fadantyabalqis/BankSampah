'use client';

import {
  AlertCircle,
  BadgeCheck,
  Briefcase,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  ExternalLink,
  Lock,
  MapPin,
  Phone,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  User,
  UserCheck,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import type { WorkerInputPayload } from '../../lib/localMockStore';
import {
  BSB_WORKER_POSITIONS,
  bsbWorkerSchema,
  compressProfilePhotoToDataUrl,
  getDateISO,
} from '../../lib/validators';
import type {
  BsbWorker,
  UserRole,
  WorkerVerificationStatus,
  WorkerWorkStatus,
} from '../../types/bsb';

interface WorkersManagerPanelProps {
  workers: BsbWorker[];
  staffRole: UserRole;
  onCreateWorker: (input: WorkerInputPayload) => Promise<BsbWorker>;
  onUpdateWorker: (
    workerId: string,
    patch: Partial<WorkerInputPayload>,
  ) => Promise<BsbWorker>;
  onVerifyWorker: (workerId: string) => Promise<BsbWorker>;
  onDeleteWorker?: (workerId: string) => Promise<void>;
  onOpenPublicForm?: () => void;
}

export const WorkersManagerPanel: React.FC<WorkersManagerPanelProps> = ({
  workers,
  staffRole,
  onCreateWorker,
  onUpdateWorker,
  onVerifyWorker,
  onDeleteWorker,
  onOpenPublicForm,
}) => {
  const isAdmin = staffRole === 'admin';

  const [search, setSearch] = useState('');
  const [workFilter, setWorkFilter] = useState<'all' | WorkerWorkStatus>('all');
  const [verifyFilter, setVerifyFilter] = useState<
    'all' | WorkerVerificationStatus
  >('all');

  const [copiedLink, setCopiedLink] = useState(false);
  const [actingId, setActingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Modal state for Add / Edit worker
  const [modalOpen, setModalOpen] = useState(false);
  const [editingWorker, setEditingWorker] = useState<BsbWorker | null>(null);
  const [formFullName, setFormFullName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formAddress, setFormAddress] = useState('');
  const [formPositionSelect, setFormPositionSelect] = useState<string>(
    BSB_WORKER_POSITIONS[0],
  );
  const [formCustomPosition, setFormCustomPosition] = useState('');
  const [formJoinDate, setFormJoinDate] = useState(() => getDateISO(0));
  const [formWorkStatus, setFormWorkStatus] =
    useState<WorkerWorkStatus>('aktif');
  const [formVerificationStatus, setFormVerificationStatus] =
    useState<WorkerVerificationStatus>('terverifikasi');
  const [formEmergencyName, setFormEmergencyName] = useState('');
  const [formEmergencyPhone, setFormEmergencyPhone] = useState('');
  const [formPhotoUrl, setFormPhotoUrl] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [formNotes, setFormNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [savingForm, setSavingForm] = useState(false);

  const publicFormPath = '/form-pekerja-bsb';
  const publicFormUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${publicFormPath}`
      : publicFormPath;

  const stats = useMemo(() => {
    const activeCount = workers.filter((w) => w.workStatus === 'aktif').length;
    const inactiveCount = workers.filter(
      (w) => w.workStatus === 'nonaktif',
    ).length;
    const pendingVerifyCount = workers.filter(
      (w) => w.verificationStatus === 'menunggu_verifikasi',
    ).length;
    return {
      total: workers.length,
      activeCount,
      inactiveCount,
      pendingVerifyCount,
    };
  }, [workers]);

  const filteredWorkers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workers.filter((w) => {
      if (workFilter !== 'all' && w.workStatus !== workFilter) return false;
      if (verifyFilter !== 'all' && w.verificationStatus !== verifyFilter)
        return false;
      if (q) {
        return (
          w.fullName.toLowerCase().includes(q) ||
          w.position.toLowerCase().includes(q) ||
          w.phone.toLowerCase().includes(q) ||
          w.address.toLowerCase().includes(q) ||
          w.workerCode.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [workers, workFilter, verifyFilter, search]);

  const handleCopyPublicLink = async () => {
    setFeedback(null);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(publicFormUrl);
      } else {
        const el = document.createElement('textarea');
        el.value = publicFormUrl;
        el.setAttribute('readonly', '');
        el.style.position = 'absolute';
        el.style.left = '-9999px';
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
      }
      setCopiedLink(true);
      setFeedback({
        type: 'ok',
        text: `Link form pengisian mandiri pekerja (${publicFormUrl}) berhasil disalin.`,
      });
      window.setTimeout(() => setCopiedLink(false), 3000);
    } catch {
      setFeedback({
        type: 'err',
        text: `Salin manual tautan ini: ${publicFormUrl}`,
      });
    }
  };

  const openAddModal = () => {
    setEditingWorker(null);
    setFormFullName('');
    setFormPhone('');
    setFormAddress('');
    setFormPositionSelect(BSB_WORKER_POSITIONS[0]);
    setFormCustomPosition('');
    setFormJoinDate(getDateISO(0));
    setFormWorkStatus('aktif');
    setFormVerificationStatus('terverifikasi');
    setFormEmergencyName('');
    setFormEmergencyPhone('');
    setFormPhotoUrl('');
    setFormNotes('');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (worker: BsbWorker) => {
    setEditingWorker(worker);
    setFormFullName(worker.fullName);
    setFormPhone(worker.phone);
    setFormAddress(worker.address);
    const matchesPreset = (BSB_WORKER_POSITIONS as readonly string[]).includes(
      worker.position,
    );
    if (matchesPreset) {
      setFormPositionSelect(worker.position);
      setFormCustomPosition('');
    } else {
      setFormPositionSelect('Staf Umum / Lainnya');
      setFormCustomPosition(worker.position);
    }
    setFormJoinDate(worker.joinDate || getDateISO(0));
    setFormWorkStatus(worker.workStatus);
    setFormVerificationStatus(worker.verificationStatus);
    setFormEmergencyName(worker.emergencyContactName);
    setFormEmergencyPhone(worker.emergencyContactPhone);
    setFormPhotoUrl(worker.photoUrl ?? '');
    setFormNotes(worker.notes ?? '');
    setFormError('');
    setModalOpen(true);
  };

  const handleUploadModalPhoto = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError('');
    setUploadingPhoto(true);
    try {
      const compressed = await compressProfilePhotoToDataUrl(file);
      setFormPhotoUrl(compressed);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Gagal mengunggah foto profil pekerja.',
      );
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleSaveWorkerForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const resolvedPosition =
      formPositionSelect === 'Staf Umum / Lainnya' &&
      formCustomPosition.trim().length > 0
        ? formCustomPosition.trim()
        : formPositionSelect;

    const parsed = bsbWorkerSchema.safeParse({
      fullName: formFullName,
      phone: formPhone,
      address: formAddress,
      position: resolvedPosition,
      joinDate: formJoinDate || getDateISO(0),
      emergencyContactName: formEmergencyName,
      emergencyContactPhone: formEmergencyPhone,
      photoUrl: formPhotoUrl || undefined,
      notes: formNotes || undefined,
    });

    if (!parsed.success) {
      setFormError(
        parsed.error.issues[0]?.message ?? 'Periksa kembali biodata pekerja.',
      );
      return;
    }

    setSavingForm(true);
    try {
      if (editingWorker) {
        await onUpdateWorker(editingWorker.id, {
          ...parsed.data,
          photoUrl: formPhotoUrl,
          workStatus: formWorkStatus,
          verificationStatus: formVerificationStatus,
        });
        setFeedback({
          type: 'ok',
          text: `Biodata pekerja "${parsed.data.fullName}" berhasil diperbarui.`,
        });
      } else {
        await onCreateWorker({
          ...parsed.data,
          workStatus: formWorkStatus,
          verificationStatus: formVerificationStatus,
        });
        setFeedback({
          type: 'ok',
          text: `Pekerja baru "${parsed.data.fullName}" berhasil ditambahkan ke Data Pekerja BSB.`,
        });
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal menyimpan data pekerja.',
      );
    } finally {
      setSavingForm(false);
    }
  };

  const handleVerify = async (worker: BsbWorker) => {
    setFeedback(null);
    setActingId(worker.id);
    try {
      await onVerifyWorker(worker.id);
      setFeedback({
        type: 'ok',
        text: `Data pekerja "${worker.fullName}" (${worker.workerCode}) telah diverifikasi dan disetujui.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'Gagal memverifikasi data pekerja.',
      });
    } finally {
      setActingId(null);
    }
  };

  const handleToggleWorkStatus = async (worker: BsbWorker) => {
    setFeedback(null);
    setActingId(worker.id);
    const nextStatus: WorkerWorkStatus =
      worker.workStatus === 'aktif' ? 'nonaktif' : 'aktif';
    try {
      await onUpdateWorker(worker.id, { workStatus: nextStatus });
      setFeedback({
        type: 'ok',
        text: `Status kerja "${worker.fullName}" diubah menjadi ${
          nextStatus === 'aktif' ? 'Aktif' : 'Nonaktif'
        }.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'Gagal mengubah status kerja pekerja.',
      });
    } finally {
      setActingId(null);
    }
  };

  const handleDeletePermanent = async (worker: BsbWorker) => {
    if (!isAdmin || !onDeleteWorker) return;
    setFeedback(null);
    setActingId(worker.id);
    try {
      await onDeleteWorker(worker.id);
      setConfirmDeleteId(null);
      setFeedback({
        type: 'ok',
        text: `Data pekerja "${worker.fullName}" (${worker.workerCode}) dihapus permanen oleh Admin.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text:
          err instanceof Error ? err.message : 'Gagal menghapus data pekerja.',
      });
    } finally {
      setActingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="cprep-card p-5">
          <p className="text-xs text-[var(--text-muted)]">Total Pekerja BSB</p>
          <p className="font-mono text-2xl font-bold text-[var(--text-primary)] tabular-nums mt-1">
            {stats.total}
          </p>
        </div>
        <div className="cprep-card p-5">
          <p className="text-xs text-[var(--text-muted)]">Status Kerja Aktif</p>
          <p className="font-mono text-2xl font-bold text-[var(--ok-text)] tabular-nums mt-1">
            {stats.activeCount}
          </p>
        </div>
        <div className="cprep-card p-5">
          <p className="text-xs text-[var(--text-muted)]">Status Nonaktif</p>
          <p className="font-mono text-2xl font-bold text-[var(--text-muted)] tabular-nums mt-1">
            {stats.inactiveCount}
          </p>
        </div>
        <div className="cprep-card p-5">
          <p className="text-xs text-[var(--text-muted)]">Menunggu Verifikasi</p>
          <p className="font-mono text-2xl font-bold text-[var(--warn-text)] tabular-nums mt-1">
            {stats.pendingVerifyCount}
          </p>
        </div>
      </div>

      {/* Action Toolbar: Self-service link & Manual Add */}
      <div className="cprep-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-[var(--accent-text)] shrink-0" />
            <h2 className="font-display text-lg font-bold uppercase text-[var(--text-primary)]">
              Manajemen Data Pekerja &amp; Tautan Form Mandiri
            </h2>
          </div>
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            Bagikan link{' '}
            <code className="px-1.5 py-0.5 rounded bg-[var(--surface-strong)] font-mono text-[var(--accent-text)]">
              {publicFormPath}
            </code>{' '}
            ke grup WhatsApp pekerja agar dapat mengisi biodata sendiri dari HP tanpa login.
            {!isAdmin &&
              ' (Sekretaris dapat menambah, mengubah biodata, memverifikasi, serta mengatur aktif/nonaktif; hapus permanen khusus Admin).'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => void handleCopyPublicLink()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 cprep-btn-secondary text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            {copiedLink ? (
              <>
                <Check className="w-3.5 h-3.5 text-[var(--ok-text)]" />
                <span>Link Form Disalin</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Salin Link Form Pekerja</span>
              </>
            )}
          </button>

          {onOpenPublicForm && (
            <button
              type="button"
              onClick={onOpenPublicForm}
              className="inline-flex items-center gap-1.5 px-3 py-2.5 cprep-btn-glass text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Buka Form</span>
            </button>
          )}

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 cprep-btn-primary text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Pekerja</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role={feedback.type === 'err' ? 'alert' : 'status'}
          className={`p-3.5 text-xs sm:text-sm flex items-center justify-between gap-3 ${
            feedback.type === 'err' ? 'ds-status-err' : 'ds-status-ok'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'err' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 cprep-btn-glass cursor-pointer"
            aria-label="Tutup pesan"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Search & Filters + Workers List */}
      <div className="cprep-card overflow-hidden">
        <div className="px-5 py-4 border-b-[3px] border-[var(--border)] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, posisi, HP, atau kode..."
              className="ds-input w-full pl-9 pr-3 py-2 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter status kerja"
              value={workFilter}
              onChange={(e) =>
                setWorkFilter(e.target.value as 'all' | WorkerWorkStatus)
              }
              className="ds-input px-3 py-2 text-xs font-semibold"
            >
              <option value="all">Semua Status Kerja</option>
              <option value="aktif">Kerja: Aktif</option>
              <option value="nonaktif">Kerja: Nonaktif</option>
            </select>

            <select
              aria-label="Filter status verifikasi"
              value={verifyFilter}
              onChange={(e) =>
                setVerifyFilter(
                  e.target.value as 'all' | WorkerVerificationStatus,
                )
              }
              className="ds-input px-3 py-2 text-xs font-semibold"
            >
              <option value="all">Semua Status Data</option>
              <option value="menunggu_verifikasi">Menunggu Verifikasi</option>
              <option value="terverifikasi">Terverifikasi</option>
            </select>
          </div>
        </div>

        {filteredWorkers.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="font-display text-base uppercase text-[var(--text-primary)]">
              Belum Ada Data Pekerja yang Cocok
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              Tambahkan pekerja secara manual atau bagikan link form mandiri ke grup pekerja BSB.
            </p>
          </div>
        ) : (
          <div className="divide-y-[2px] divide-[var(--border)]">
            {filteredWorkers.map((worker) => {
              const isPendingVerify =
                worker.verificationStatus === 'menunggu_verifikasi';
              const isActiveWork = worker.workStatus === 'aktif';
              const isBusy = actingId === worker.id;
              return (
                <div
                  key={worker.id}
                  className="p-5 flex flex-col xl:flex-row xl:items-start justify-between gap-4 hover:bg-[var(--surface-hover)] transition-colors"
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    {worker.photoUrl ? (
                      <img
                        src={worker.photoUrl}
                        alt={worker.fullName}
                        className="w-12 h-12 rounded-full object-cover border border-[var(--border)] shrink-0 mt-0.5"
                      />
                    ) : (
                      <div
                        aria-hidden="true"
                        className="w-12 h-12 rounded-full bg-[var(--surface-strong)] border border-[var(--border)] flex items-center justify-center font-display text-sm font-bold text-[var(--accent-text)] shrink-0 mt-0.5"
                      >
                        {worker.fullName
                          .split(' ')
                          .slice(0, 2)
                          .map((part) => part[0]?.toUpperCase() ?? '')
                          .join('') || 'PK'}
                      </div>
                    )}

                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[var(--accent-text)]">
                        {worker.workerCode}
                      </span>
                      <span
                        className={`px-2 py-0.5 text-[11px] font-ui font-semibold uppercase tracking-wide ${
                          isActiveWork ? 'ds-status-ok' : 'ds-status-err'
                        }`}
                      >
                        {isActiveWork ? 'Aktif' : 'Nonaktif'}
                      </span>
                      <span
                        className={`px-2 py-0.5 text-[11px] font-ui font-semibold uppercase tracking-wide ${
                          isPendingVerify ? 'ds-status-warn' : 'ds-status-info'
                        }`}
                      >
                        {isPendingVerify
                          ? 'Menunggu Verifikasi'
                          : 'Terverifikasi'}
                      </span>
                      <span className="px-2 py-0.5 text-[11px] font-ui bg-[var(--surface-strong)] border border-[var(--border)] text-[var(--text-muted)]">
                        {worker.submissionSource === 'form_mandiri'
                          ? 'Form Mandiri Pekerja'
                          : 'Input Manual Staf'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <h3 className="font-display text-base sm:text-lg font-bold text-[var(--text-primary)]">
                        {worker.fullName}
                      </h3>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-text)]">
                        <Briefcase className="w-3.5 h-3.5" />
                        {worker.position}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-1.5 text-xs text-[var(--text-muted)]">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[var(--text-primary)]">
                        <Phone className="w-3.5 h-3.5 text-[var(--accent-text)] shrink-0" />
                        {worker.phone}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[var(--accent-text)] shrink-0" />
                        Bergabung: <strong className="font-mono text-[var(--text-primary)]">{worker.joinDate}</strong>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <ShieldAlert className="w-3.5 h-3.5 text-[var(--warn-text)] shrink-0" />
                        Darurat: {worker.emergencyContactName} ({worker.emergencyContactPhone})
                      </span>
                      <span className="inline-flex items-start gap-1.5 sm:col-span-2 lg:col-span-3">
                        <MapPin className="w-3.5 h-3.5 text-[var(--accent-text)] shrink-0 mt-0.5" />
                        <span>{worker.address}</span>
                      </span>
                    </div>

                    {worker.notes && (
                      <p className="text-xs text-[var(--text-muted)] italic">
                        Catatan: {worker.notes}
                      </p>
                    )}

                    {worker.verifiedBy && (
                      <p className="text-[11px] font-ui text-[var(--text-muted)]">
                        Diverifikasi oleh {worker.verifiedBy}
                      </p>
                    )}
                  </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {isPendingVerify && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleVerify(worker)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 cprep-btn-primary text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        <BadgeCheck className="w-3.5 h-3.5" />
                        <span>Verifikasi Data</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => openEditModal(worker)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 cprep-btn-secondary text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleToggleWorkStatus(worker)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 cprep-btn-glass text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      {isActiveWork ? (
                        <>
                          <UserMinus className="w-3.5 h-3.5 text-[var(--warn-text)]" />
                          <span>Nonaktifkan</span>
                        </>
                      ) : (
                        <>
                          <UserCheck className="w-3.5 h-3.5 text-[var(--ok-text)]" />
                          <span>Aktifkan</span>
                        </>
                      )}
                    </button>

                    {isAdmin ? (
                      confirmDeleteId === worker.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDeletePermanent(worker)}
                            className="px-2.5 py-2 text-xs raw-btn-destructive font-bold cursor-pointer whitespace-nowrap"
                          >
                            Ya, Hapus Permanen
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-2 text-xs cprep-btn-glass cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(worker.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-2 text-xs raw-btn-destructive cursor-pointer whitespace-nowrap"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Hapus</span>
                        </button>
                      )
                    ) : (
                      <span
                        title="Penghapusan permanen data pekerja hanya tersedia untuk Admin Utama"
                        className="inline-flex items-center gap-1 px-2.5 py-2 text-[11px] font-ui text-[var(--text-muted)] border border-[var(--border)] rounded"
                      >
                        <Lock className="w-3 h-3" />
                        <span>Hapus: Admin</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Worker Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#000000]/75 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
        >
          <form
            onSubmit={handleSaveWorkerForm}
            noValidate
            className="w-full max-w-xl cprep-card-elevated p-5 sm:p-6 space-y-4 my-auto max-h-[92dvh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg sm:text-xl font-bold uppercase text-[var(--text-primary)]">
                  {editingWorker
                    ? `Edit Biodata Pekerja (${editingWorker.workerCode})`
                    : 'Tambah Data Pekerja BSB'}
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Diinput langsung oleh {isAdmin ? 'Admin' : 'Sekretaris'} BSB Kasilib.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 cprep-btn-glass cursor-pointer"
                aria-label="Tutup form pekerja"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div role="alert" className="p-3 ds-status-err text-xs">
                {formError}
              </div>
            )}

            {/* Foto Profil Pekerja */}
            <div className="p-3.5 cprep-surface-strong flex items-center gap-3.5">
              <div className="w-14 h-14 rounded-full border border-[var(--border)] bg-[var(--surface)] overflow-hidden flex items-center justify-center shrink-0">
                {formPhotoUrl ? (
                  <img
                    src={formPhotoUrl}
                    alt="Foto profil pekerja"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="w-6 h-6 text-[var(--text-muted)]" />
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 cprep-btn-secondary text-xs font-semibold cursor-pointer">
                  <Camera className="w-3.5 h-3.5" />
                  <span>
                    {uploadingPhoto
                      ? 'Memproses...'
                      : formPhotoUrl
                        ? 'Ganti Foto Profil'
                        : 'Unggah Foto Profil'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingPhoto}
                    onChange={handleUploadModalPhoto}
                    className="sr-only"
                  />
                </label>
                {formPhotoUrl && (
                  <button
                    type="button"
                    onClick={() => setFormPhotoUrl('')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs raw-btn-destructive cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus Foto</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                  Nama Lengkap *
                </label>
                <input
                  type="text"
                  value={formFullName}
                  onChange={(e) => setFormFullName(e.target.value)}
                  placeholder="Nama sesuai KTP"
                  className="ds-input w-full px-3 py-2 text-sm"
                  required
                />
              </div>

              <div>
                <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                  No. WhatsApp / HP *
                </label>
                <input
                  type="tel"
                  value={formPhone}
                  onChange={(e) => setFormPhone(e.target.value)}
                  placeholder="0812xxxxxxxx"
                  className="ds-input w-full px-3 py-2 text-sm font-mono tabular-nums"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                  Posisi / Divisi Kerja *
                </label>
                <select
                  value={formPositionSelect}
                  onChange={(e) => setFormPositionSelect(e.target.value)}
                  className="ds-input w-full px-3 py-2 text-sm"
                >
                  {BSB_WORKER_POSITIONS.map((pos) => (
                    <option key={pos} value={pos}>
                      {pos}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                  Tanggal Bergabung *
                </label>
                <input
                  type="date"
                  value={formJoinDate}
                  onChange={(e) => setFormJoinDate(e.target.value)}
                  className="ds-input w-full px-3 py-2 text-sm font-mono"
                  required
                />
              </div>
            </div>

            {formPositionSelect === 'Staf Umum / Lainnya' && (
              <div>
                <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                  Posisi / Bagian Kerja Kustom
                </label>
                <input
                  type="text"
                  value={formCustomPosition}
                  onChange={(e) => setFormCustomPosition(e.target.value)}
                  placeholder="Masukkan nama posisi kerja..."
                  className="ds-input w-full px-3 py-2 text-sm"
                />
              </div>
            )}

            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                Alamat / Domisili Lengkap *
              </label>
              <input
                type="text"
                value={formAddress}
                onChange={(e) => setFormAddress(e.target.value)}
                placeholder="Desa/Kelurahan, Kecamatan, Kab. Banjarnegara"
                className="ds-input w-full px-3 py-2 text-sm"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                  Nama Kontak Darurat *
                </label>
                <input
                  type="text"
                  value={formEmergencyName}
                  onChange={(e) => setFormEmergencyName(e.target.value)}
                  placeholder="Nama keluarga/kerabat"
                  className="ds-input w-full px-3 py-2 text-sm"
                  required
                />
              </div>

              <div>
                <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                  No. Telepon Darurat *
                </label>
                <input
                  type="tel"
                  value={formEmergencyPhone}
                  onChange={(e) => setFormEmergencyPhone(e.target.value)}
                  placeholder="0813xxxxxxxx"
                  className="ds-input w-full px-3 py-2 text-sm font-mono tabular-nums"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                  Status Kerja
                </label>
                <select
                  value={formWorkStatus}
                  onChange={(e) =>
                    setFormWorkStatus(e.target.value as WorkerWorkStatus)
                  }
                  className="ds-input w-full px-3 py-2 text-sm"
                >
                  <option value="aktif">Aktif</option>
                  <option value="nonaktif">Nonaktif</option>
                </select>
              </div>

              <div>
                <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                  Status Verifikasi Data
                </label>
                <select
                  value={formVerificationStatus}
                  onChange={(e) =>
                    setFormVerificationStatus(
                      e.target.value as WorkerVerificationStatus,
                    )
                  }
                  className="ds-input w-full px-3 py-2 text-sm"
                >
                  <option value="terverifikasi">Terverifikasi</option>
                  <option value="menunggu_verifikasi">
                    Menunggu Verifikasi
                  </option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                Catatan Tambahan (Opsional)
              </label>
              <input
                type="text"
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
                placeholder="Shift kerja, keahlian alat, atau keterangan lain..."
                className="ds-input w-full px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold cprep-btn-glass cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingForm || uploadingPhoto}
                className="px-4 py-2 text-xs font-bold cprep-btn-primary cursor-pointer"
              >
                {savingForm
                  ? 'Menyimpan...'
                  : editingWorker
                    ? 'Simpan Perubahan'
                    : 'Simpan Pekerja Baru'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
