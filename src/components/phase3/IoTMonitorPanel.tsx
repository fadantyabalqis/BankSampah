'use client';

import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Cpu,
  Eye,
  EyeOff,
  Flame,
  Gauge,
  KeyRound,
  Link2,
  Plus,
  RefreshCw,
  Send,
  Thermometer,
  Wifi,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getInMemoryAuthHeaders } from '../../lib/apiClient';
import type { ServerTelemetrySnapshot } from '../../lib/iotServerBridge';
import type {
  HardwareTelemetryPayload,
  RecordEquipmentCheckInput,
  RegisterIotDeviceInput,
  UpdateIotDeviceConnectionPatch,
} from '../../lib/localMockStore';
import {
  equipmentCheckSchema,
  evaluateEquipmentAlert,
  iotDeviceRegistrationSchema,
} from '../../lib/validators';
import type {
  EquipmentStatus,
  IoTConnectionMode,
  IoTDeviceTelemetry,
  MaterialType,
  ProductionBatch,
  ProductionEquipmentCheck,
  TemperatureAlertLevel,
} from '../../types/bsb';

interface IoTMonitorPanelProps {
  devices: IoTDeviceTelemetry[];
  checks: ProductionEquipmentCheck[];
  batches: ProductionBatch[];
  operatorDisplayName: string;
  onRecordCheck: (
    input: RecordEquipmentCheckInput,
  ) => Promise<ProductionEquipmentCheck>;
  onPollDevice: (
    deviceId: string,
    patch?: Partial<
      Pick<
        IoTDeviceTelemetry,
        | 'status'
        | 'reactorTempC'
        | 'condenserTempC'
        | 'burnerTempC'
        | 'pressureBar'
        | 'currentMaterialType'
        | 'currentInputWeightKg'
        | 'cleanOutputLiters'
        | 'dirtyOutputLiters'
        | 'reprocessOutputLiters'
        | 'residueKg'
        | 'isOnline'
      >
    >,
  ) => Promise<IoTDeviceTelemetry>;
  onRegisterDevice: (input: RegisterIotDeviceInput) => Promise<IoTDeviceTelemetry>;
  onUpdateDeviceConnection: (
    deviceId: string,
    patch: UpdateIotDeviceConnectionPatch,
  ) => Promise<IoTDeviceTelemetry>;
  onApplyHardwareTelemetry: (
    deviceCode: string,
    payload: HardwareTelemetryPayload,
  ) => Promise<{ device: IoTDeviceTelemetry; createdCheck?: ProductionEquipmentCheck }>;
}

const MACHINE_STATUS_LABEL: Record<EquipmentStatus, { label: string; cls: string }> = {
  siaga: {
    label: 'Siaga',
    cls: 'bg-[var(--bg)] border-[2px] border-[var(--border)] text-[var(--text-primary)]',
  },
  pemanasan: {
    label: 'Pemanasan Awal',
    cls: 'ds-status-warn',
  },
  pirolisis_aktif: {
    label: 'Pirolisis Aktif',
    cls: 'ds-status-ok',
  },
  pendinginan: {
    label: 'Pendinginan',
    cls: 'ds-status-info',
  },
  perawatan: {
    label: 'Perawatan Alat',
    cls: 'ds-status-err',
  },
};

const ALERT_BADGE: Record<TemperatureAlertLevel, { label: string; cls: string }> = {
  normal: {
    label: 'Normal',
    cls: 'ds-status-ok',
  },
  waspada: {
    label: 'Waspada Suhu',
    cls: 'ds-status-warn',
  },
  kritis: {
    label: 'Kritis / Overheat',
    cls: 'ds-status-err',
  },
};

const CONNECTION_MODE_META: Record<
  IoTConnectionMode,
  { label: string; short: string; desc: string }
> = {
  http_push: {
    label: 'Kirim Langsung dari Alat (HTTP Push API)',
    short: 'HTTP Push API',
    desc: 'Mikrokontroler ESP32 / PLC / gateway mengirim pembacaan sensor ke endpoint BSB via HTTP POST.',
  },
  http_pull: {
    label: 'Tarik dari Gateway Eksternal (HTTP Pull)',
    short: 'HTTP Pull HTTPS',
    desc: 'Server BSB menarik data JSON terbaru secara berkala dari URL HTTPS gateway IoT lapangan.',
  },
  simulasi: {
    label: 'Simulasi Uji Coba Internal',
    short: 'Simulasi',
    desc: 'Menghasilkan variasi pembacaan sensor secara lokal untuk pelatihan & pengujian tanpa perangkat fisik.',
  },
};

export const IoTMonitorPanel: React.FC<IoTMonitorPanelProps> = ({
  devices,
  checks,
  batches,
  operatorDisplayName,
  onRecordCheck,
  onPollDevice,
  onRegisterDevice,
  onUpdateDeviceConnection,
  onApplyHardwareTelemetry,
}) => {
  const [panelView, setPanelView] = useState<'monitor' | 'connection'>('monitor');
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>(
    devices[0]?.id ?? 'dev-faspol-01',
  );
  const [autoStream, setAutoStream] = useState(false);
  const [polling, setPolling] = useState(false);
  const [originUrl, setOriginUrl] = useState(() =>
    typeof window !== 'undefined' ? window.location.origin : '',
  );

  // Connection & Registration UI state
  const [showAddDeviceForm, setShowAddDeviceForm] = useState(false);
  const [newDeviceCode, setNewDeviceCode] = useState('');
  const [newDeviceName, setNewDeviceName] = useState('');
  const [newDeviceLocation, setNewDeviceLocation] = useState('Workshop BSB · Desa Kasilib');
  const [newDeviceCapacity, setNewDeviceCapacity] = useState('50');
  const [newDeviceMode, setNewDeviceMode] = useState<IoTConnectionMode>('http_push');
  const [newDeviceExternalUrl, setNewDeviceExternalUrl] = useState('');
  const [registeringDevice, setRegisteringDevice] = useState(false);

  const [showToken, setShowToken] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [externalUrlInput, setExternalUrlInput] = useState('');
  const [testingApi, setTestingApi] = useState(false);
  const [snippetTab, setSnippetTab] = useState<'json' | 'esp32'>('esp32');
  const lastSyncedEventIdRef = useRef<Record<string, string>>({});
  const lastSyncedRegistryKeyRef = useRef<string>('');

  // Inspection / Check Form state
  const [formDeviceId, setFormDeviceId] = useState<string>(
    devices[0]?.id ?? 'dev-faspol-01',
  );
  const [batchCode, setBatchCode] = useState<string>(batches[0]?.batchCode ?? '');
  const [materialType, setMaterialType] = useState<MaterialType>(
    devices[0]?.currentMaterialType ?? 'PP',
  );
  const [inputWeightKg, setInputWeightKg] = useState<string>(
    String(devices[0]?.currentInputWeightKg ?? 50),
  );
  const [reactorTempC, setReactorTempC] = useState<string>(
    String(devices[0]?.reactorTempC ?? 450),
  );
  const [condenserTempC, setCondenserTempC] = useState<string>(
    String(devices[0]?.condenserTempC ?? 64),
  );
  const [burnerTempC, setBurnerTempC] = useState<string>(
    String(devices[0]?.burnerTempC ?? 520),
  );
  const [machineStatus, setMachineStatus] = useState<EquipmentStatus>(
    devices[0]?.status ?? 'pirolisis_aktif',
  );
  const [cleanOutputLiters, setCleanOutputLiters] = useState<string>(
    String(devices[0]?.cleanOutputLiters ?? 33),
  );
  const [dirtyOutputLiters, setDirtyOutputLiters] = useState<string>(
    String(devices[0]?.dirtyOutputLiters ?? 4),
  );
  const [reprocessOutputLiters, setReprocessOutputLiters] = useState<string>(
    String(devices[0]?.reprocessOutputLiters ?? 2.5),
  );
  const [residueKg, setResidueKg] = useState<string>(
    String(devices[0]?.residueKg ?? 4.5),
  );
  const [source, setSource] = useState<'iot_sensor' | 'inspeksi_lapangan'>(
    'iot_sensor',
  );
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );

  // History Filters
  const [historyDeviceFilter, setHistoryDeviceFilter] = useState<string>('all');
  const [historyAlertFilter, setHistoryAlertFilter] = useState<
    'all' | TemperatureAlertLevel
  >('all');

  const activeDevice = useMemo(
    () => devices.find((d) => d.id === selectedDeviceId) ?? devices[0],
    [devices, selectedDeviceId],
  );

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setOriginUrl(window.location.origin);
    }
  }, []);

  useEffect(() => {
    if (!activeDevice) return;
    setSelectedDeviceId(activeDevice.id);
    setExternalUrlInput(activeDevice.externalEndpointUrl ?? '');
  }, [activeDevice]);

  // Keep Express API server bridge synchronized only when device registry/tokens change
  useEffect(() => {
    if (devices.length === 0) return;
    const registryPayload = devices.map((d) => ({
      deviceCode: d.deviceCode,
      deviceName: d.deviceName,
      connectionMode: d.connectionMode,
      deviceToken: d.deviceToken,
      externalEndpointUrl: d.externalEndpointUrl,
    }));
    const signature = JSON.stringify(registryPayload);
    if (lastSyncedRegistryKeyRef.current === signature) return;
    lastSyncedRegistryKeyRef.current = signature;

    const syncRegistry = async () => {
      try {
        await fetch('/api/iot/devices', {
          method: 'POST',
          headers: getInMemoryAuthHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ devices: registryPayload }),
        });
      } catch {
        lastSyncedRegistryKeyRef.current = '';
      }
    };
    void syncRegistry();
  }, [devices]);

  const syncFromServerTelemetry = useCallback(
    async (targetDevice: IoTDeviceTelemetry, notifyIfEmpty = false) => {
      if (targetDevice.connectionMode === 'http_pull') {
        if (!targetDevice.externalEndpointUrl) {
          if (notifyIfEmpty) {
            setFeedback({
              type: 'err',
              text: `URL endpoint HTTPS belum diatur untuk unit ${targetDevice.deviceCode}. Buka tab Koneksi Alat IoT Lapangan.`,
            });
          }
          return false;
        }
        const pullRes = await fetch('/api/iot/pull', {
          method: 'POST',
          headers: getInMemoryAuthHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            deviceCode: targetDevice.deviceCode,
            externalEndpointUrl: targetDevice.externalEndpointUrl,
          }),
        });
        const pullJson = (await pullRes.json()) as {
          ok: boolean;
          error?: string;
          snapshot?: ServerTelemetrySnapshot;
        };
        if (!pullRes.ok || !pullJson.ok || !pullJson.snapshot) {
          if (notifyIfEmpty) {
            setFeedback({
              type: 'err',
              text: pullJson.error ?? 'Gagal menarik data dari gateway IoT eksternal.',
            });
          }
          return false;
        }
        const snap = pullJson.snapshot;
        lastSyncedEventIdRef.current[targetDevice.deviceCode] = snap.eventId;
        await onApplyHardwareTelemetry(targetDevice.deviceCode, {
          ...snap,
          sourceLabel: 'http_pull',
        });
        return true;
      }

      const res = await fetch(
        `/api/iot/telemetry?deviceCode=${encodeURIComponent(targetDevice.deviceCode)}`,
        {
          cache: 'no-store',
          headers: getInMemoryAuthHeaders(),
        },
      );
      if (!res.ok) return false;
      const data = (await res.json()) as {
        ok: boolean;
        latestByDevice?: Record<string, ServerTelemetrySnapshot>;
      };
      const snap = data.latestByDevice?.[targetDevice.deviceCode.toUpperCase()];
      if (!snap) {
        if (notifyIfEmpty) {
          setFeedback({
            type: 'ok',
            text: `Server siap menerima data dari ${targetDevice.deviceCode}. Kirim HTTP POST dari perangkat lapangan atau klik "Uji Kirim Data HTTP" di tab Koneksi Alat.`,
          });
        }
        return false;
      }
      if (lastSyncedEventIdRef.current[targetDevice.deviceCode] === snap.eventId) {
        if (notifyIfEmpty) {
          setFeedback({
            type: 'ok',
            text: `Pembacaan ${targetDevice.deviceCode} sudah tersinkron dengan paket API terbaru (${new Date(snap.receivedAt).toLocaleTimeString('id-ID')}).`,
          });
        }
        return false;
      }
      lastSyncedEventIdRef.current[targetDevice.deviceCode] = snap.eventId;
      await onApplyHardwareTelemetry(targetDevice.deviceCode, {
        ...snap,
        sourceLabel: snap.sourceLabel,
      });
      return true;
    },
    [onApplyHardwareTelemetry],
  );

  useEffect(() => {
    if (!autoStream || !activeDevice) return;
    const intervalMs = (activeDevice.pollIntervalSec ?? 4) * 1000;
    const timer = window.setInterval(() => {
      if (activeDevice.connectionMode === 'simulasi') {
        void onPollDevice(activeDevice.id);
      } else {
        void syncFromServerTelemetry(activeDevice, false);
      }
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [autoStream, activeDevice, onPollDevice, syncFromServerTelemetry]);

  const activeAlert = activeDevice
    ? evaluateEquipmentAlert({
        reactorTempC: activeDevice.reactorTempC,
        condenserTempC: activeDevice.condenserTempC,
        burnerTempC: activeDevice.burnerTempC,
        machineStatus: activeDevice.status,
      })
    : 'normal';

  const aggregateStats = useMemo(() => {
    const totalInput = checks.reduce((s, c) => s + c.inputWeightKg, 0);
    const totalClean = checks.reduce((s, c) => s + c.cleanOutputLiters, 0);
    const totalDirty = checks.reduce((s, c) => s + c.dirtyOutputLiters, 0);
    const totalReprocess = checks.reduce((s, c) => s + c.reprocessOutputLiters, 0);
    const totalLiquid = totalClean + totalDirty + totalReprocess;
    const cleanSharePct =
      totalLiquid > 0 ? Math.round((totalClean / totalLiquid) * 1000) / 10 : 0;
    const alertCount = checks.filter((c) => c.alertLevel !== 'normal').length;

    return {
      totalInput: Math.round(totalInput * 10) / 10,
      totalClean: Math.round(totalClean * 10) / 10,
      totalDirty: Math.round(totalDirty * 10) / 10,
      totalReprocess: Math.round(totalReprocess * 10) / 10,
      cleanSharePct,
      alertCount,
    };
  }, [checks]);

  // Device output breakdown percentages
  const deviceOutputBreakdown = useMemo(() => {
    if (!activeDevice) {
      return { total: 0, cleanPct: 0, dirtyPct: 0, reprocessPct: 0, yieldPct: 0 };
    }
    const total =
      activeDevice.cleanOutputLiters +
      activeDevice.dirtyOutputLiters +
      activeDevice.reprocessOutputLiters;
    const cleanPct =
      total > 0 ? Math.round((activeDevice.cleanOutputLiters / total) * 1000) / 10 : 0;
    const dirtyPct =
      total > 0 ? Math.round((activeDevice.dirtyOutputLiters / total) * 1000) / 10 : 0;
    const reprocessPct =
      total > 0
        ? Math.round((activeDevice.reprocessOutputLiters / total) * 1000) / 10
        : 0;
    const yieldPct =
      activeDevice.currentInputWeightKg > 0
        ? Math.round(
            (activeDevice.cleanOutputLiters / activeDevice.currentInputWeightKg) * 1000,
          ) / 10
        : 0;
    return {
      total: Math.round(total * 10) / 10,
      cleanPct,
      dirtyPct,
      reprocessPct,
      yieldPct,
    };
  }, [activeDevice]);

  // Chart series for selected device (oldest -> newest, up to 8 points)
  const chartPoints = useMemo(() => {
    const devChecks = checks
      .filter((c) => !activeDevice || c.deviceId === activeDevice.id)
      .slice(0, 7)
      .reverse();
    if (activeDevice) {
      devChecks.push({
        id: 'live-now',
        checkCode: 'LIVE',
        deviceId: activeDevice.id,
        deviceCode: activeDevice.deviceCode,
        deviceName: activeDevice.deviceName,
        materialType: activeDevice.currentMaterialType,
        inputWeightKg: activeDevice.currentInputWeightKg,
        reactorTempC: activeDevice.reactorTempC,
        condenserTempC: activeDevice.condenserTempC,
        burnerTempC: activeDevice.burnerTempC,
        machineStatus: activeDevice.status,
        alertLevel: activeAlert,
        cleanOutputLiters: activeDevice.cleanOutputLiters,
        dirtyOutputLiters: activeDevice.dirtyOutputLiters,
        reprocessOutputLiters: activeDevice.reprocessOutputLiters,
        residueKg: activeDevice.residueKg,
        source: 'iot_sensor',
        checkedBy: 'Sensor IoT Live',
        checkedAt: activeDevice.lastHeartbeatAt,
      });
    }
    return devChecks;
  }, [checks, activeDevice, activeAlert]);

  const filteredChecks = useMemo(
    () =>
      checks.filter((c) => {
        if (historyDeviceFilter !== 'all' && c.deviceId !== historyDeviceFilter) {
          return false;
        }
        if (historyAlertFilter !== 'all' && c.alertLevel !== historyAlertFilter) {
          return false;
        }
        return true;
      }),
    [checks, historyDeviceFilter, historyAlertFilter],
  );

  const formAlertPreview = evaluateEquipmentAlert({
    reactorTempC: Number(reactorTempC) || 0,
    condenserTempC: Number(condenserTempC) || 0,
    burnerTempC: Number(burnerTempC) || 0,
    machineStatus,
  });

  const handleManualPoll = async () => {
    if (!activeDevice) return;
    setPolling(true);
    setFeedback(null);
    try {
      if (activeDevice.connectionMode === 'simulasi') {
        await onPollDevice(activeDevice.id);
        setFeedback({
          type: 'ok',
          text: `Pembacaan simulasi sensor ${activeDevice.deviceCode} diperbarui.`,
        });
      } else {
        const applied = await syncFromServerTelemetry(activeDevice, true);
        if (applied) {
          setFeedback({
            type: 'ok',
            text: `Data telemetri langsung dari ${activeDevice.deviceCode} berhasil disinkronkan ke monitor.`,
          });
        }
      }
    } catch {
      setFeedback({
        type: 'err',
        text: 'Gagal mengambil pembacaan terbaru dari perangkat IoT.',
      });
    } finally {
      setPolling(false);
    }
  };

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(key);
      window.setTimeout(() => setCopiedField(null), 2000);
    } catch {
      setFeedback({
        type: 'err',
        text: 'Browser tidak mengizinkan salin otomatis. Silakan blok & salin teks secara manual.',
      });
    }
  };

  const handleRegisterNewDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const parsed = iotDeviceRegistrationSchema.safeParse({
      deviceCode: newDeviceCode,
      deviceName: newDeviceName,
      location: newDeviceLocation,
      capacityKg: newDeviceCapacity,
      connectionMode: newDeviceMode,
      externalEndpointUrl:
        newDeviceMode === 'http_pull' ? newDeviceExternalUrl : undefined,
    });

    if (!parsed.success) {
      setFeedback({
        type: 'err',
        text: parsed.error.issues[0]?.message ?? 'Periksa data unit alat IoT.',
      });
      return;
    }

    setRegisteringDevice(true);
    try {
      const created = await onRegisterDevice(parsed.data);
      setSelectedDeviceId(created.id);
      setFormDeviceId(created.id);
      setNewDeviceCode('');
      setNewDeviceName('');
      setNewDeviceExternalUrl('');
      setShowAddDeviceForm(false);
      setFeedback({
        type: 'ok',
        text: `Unit ${created.deviceCode} berhasil didaftarkan & token koneksi telah dibuat.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mendaftarkan unit alat IoT.',
      });
    } finally {
      setRegisteringDevice(false);
    }
  };

  const handleChangeConnectionMode = async (mode: IoTConnectionMode) => {
    if (!activeDevice) return;
    setFeedback(null);
    try {
      await onUpdateDeviceConnection(activeDevice.id, {
        connectionMode: mode,
        connectionStatus: mode === 'simulasi' ? 'terhubung' : 'menunggu_data',
      });
      setFeedback({
        type: 'ok',
        text: `Mode koneksi ${activeDevice.deviceCode} diubah ke ${CONNECTION_MODE_META[mode].short}.`,
      });
    } catch {
      setFeedback({ type: 'err', text: 'Gagal memperbarui mode koneksi.' });
    }
  };

  const handleSaveExternalUrl = async () => {
    if (!activeDevice) return;
    setFeedback(null);
    const trimmed = externalUrlInput.trim();
    if (!trimmed) {
      setFeedback({
        type: 'err',
        text: 'Masukkan URL HTTPS endpoint gateway IoT terlebih dahulu.',
      });
      return;
    }
    try {
      const u = new URL(trimmed);
      if (u.protocol !== 'https:') {
        setFeedback({
          type: 'err',
          text: 'URL endpoint eksternal wajib menggunakan protokol HTTPS.',
        });
        return;
      }
    } catch {
      setFeedback({ type: 'err', text: 'Format URL tidak valid.' });
      return;
    }

    try {
      await onUpdateDeviceConnection(activeDevice.id, {
        connectionMode: 'http_pull',
        externalEndpointUrl: trimmed,
      });
      setFeedback({
        type: 'ok',
        text: `URL endpoint gateway untuk ${activeDevice.deviceCode} tersimpan.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'Gagal menyimpan URL endpoint gateway IoT.',
      });
    }
  };

  const handleRotateToken = async () => {
    if (!activeDevice) return;
    setFeedback(null);
    try {
      const updated = await onUpdateDeviceConnection(activeDevice.id, {
        rotateToken: true,
      });
      setShowToken(true);
      setFeedback({
        type: 'ok',
        text: `Token perangkat baru untuk ${updated.deviceCode} berhasil dibuat. Perbarui token di firmware alat.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'Gagal membuat ulang token perangkat IoT.',
      });
    }
  };

  const handleTestHttpPush = async () => {
    if (!activeDevice) return;
    setTestingApi(true);
    setFeedback(null);
    try {
      await fetch('/api/iot/devices', {
        method: 'POST',
        headers: getInMemoryAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          devices: [
            {
              deviceCode: activeDevice.deviceCode,
              deviceName: activeDevice.deviceName,
              connectionMode: activeDevice.connectionMode,
              deviceToken: activeDevice.deviceToken,
              externalEndpointUrl: activeDevice.externalEndpointUrl,
            },
          ],
        }),
      });

      const testPayload = {
        deviceCode: activeDevice.deviceCode,
        machineStatus: 'pirolisis_aktif' as const,
        materialType: activeDevice.currentMaterialType,
        inputWeightKg: activeDevice.currentInputWeightKg || 50,
        reactorTempC: 458,
        condenserTempC: 66,
        burnerTempC: 528,
        pressureBar: 1.08,
        cleanOutputLiters: Math.round((activeDevice.cleanOutputLiters + 1.2) * 10) / 10,
        dirtyOutputLiters: Math.round((activeDevice.dirtyOutputLiters + 0.2) * 10) / 10,
        reprocessOutputLiters: activeDevice.reprocessOutputLiters,
        residueKg: activeDevice.residueKg,
        saveCheckLog: true,
        notes: 'Uji kirim paket HTTP POST ke endpoint /api/iot/telemetry.',
      };

      const res = await fetch('/api/iot/telemetry', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-device-token': activeDevice.deviceToken,
        },
        body: JSON.stringify(testPayload),
      });

      const json = (await res.json()) as {
        ok: boolean;
        error?: string;
        snapshot?: ServerTelemetrySnapshot;
      };

      if (!res.ok || !json.ok || !json.snapshot) {
        setFeedback({
          type: 'err',
          text: json.error ?? `Gagal mengirim data uji ke server (HTTP ${res.status}).`,
        });
        return;
      }

      lastSyncedEventIdRef.current[activeDevice.deviceCode] = json.snapshot.eventId;
      await onApplyHardwareTelemetry(activeDevice.deviceCode, {
        ...json.snapshot,
        sourceLabel: 'http_push',
      });
      setFeedback({
        type: 'ok',
        text: `Uji koneksi HTTP POST berhasil (200 OK). Telemetri ${activeDevice.deviceCode} (${json.snapshot.reactorTempC}°C) langsung tampil di monitor & log pengecekan.`,
      });
    } catch {
      setFeedback({
        type: 'err',
        text: 'Terjadi gangguan jaringan saat menguji endpoint /api/iot/telemetry.',
      });
    } finally {
      setTestingApi(false);
    }
  };

  const handleStatusChange = async (nextStatus: EquipmentStatus) => {
    if (!activeDevice) return;
    setFeedback(null);
    try {
      await onPollDevice(activeDevice.id, { status: nextStatus });
      setMachineStatus(nextStatus);
    } catch {
      setFeedback({
        type: 'err',
        text: 'Gagal mengubah mode status operasional mesin.',
      });
    }
  };

  const copySensorToForm = () => {
    if (!activeDevice) return;
    setFormDeviceId(activeDevice.id);
    setMaterialType(activeDevice.currentMaterialType);
    setInputWeightKg(String(activeDevice.currentInputWeightKg));
    setReactorTempC(String(activeDevice.reactorTempC));
    setCondenserTempC(String(activeDevice.condenserTempC));
    setBurnerTempC(String(activeDevice.burnerTempC));
    setMachineStatus(activeDevice.status);
    setCleanOutputLiters(String(activeDevice.cleanOutputLiters));
    setDirtyOutputLiters(String(activeDevice.dirtyOutputLiters));
    setReprocessOutputLiters(String(activeDevice.reprocessOutputLiters));
    setResidueKg(String(activeDevice.residueKg));
    setSource('iot_sensor');
    setFeedback({
      type: 'ok',
      text: `Data pembacaan sensor ${activeDevice.deviceCode} disalin ke formulir pengecekan di bawah.`,
    });
  };

  const handleSubmitCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const parsed = equipmentCheckSchema.safeParse({
      deviceId: formDeviceId,
      batchCode: batchCode || undefined,
      materialType,
      inputWeightKg,
      reactorTempC,
      condenserTempC,
      burnerTempC,
      machineStatus,
      cleanOutputLiters,
      dirtyOutputLiters,
      reprocessOutputLiters,
      residueKg,
      source,
      notes: notes || undefined,
    });

    if (!parsed.success) {
      setFeedback({
        type: 'err',
        text:
          parsed.error.issues[0]?.message ??
          'Periksa kembali parameter suhu, berat bahan baku, atau volume produk.',
      });
      return;
    }

    setSaving(true);
    try {
      const saved = await onRecordCheck(parsed.data);
      setNotes('');
      setFeedback({
        type: 'ok',
        text: `Log pengecekan ${saved.checkCode} (${saved.deviceCode}) tersimpan. Produk bersih ${saved.cleanOutputLiters} L · kotor ${saved.dirtyOutputLiters} L · masak ulang ${saved.reprocessOutputLiters} L.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'Gagal menyimpan catatan pengecekan alat produksi.',
      });
    } finally {
      setSaving(false);
    }
  };

  // SVG chart scaling helpers
  const chartW = 540;
  const chartH = 165;
  const padL = 38;
  const padR = 16;
  const padT = 16;
  const padB = 26;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const maxY = 550;

  const toX = (idx: number, count: number) => {
    if (count <= 1) return padL + plotW / 2;
    return padL + (idx / (count - 1)) * plotW;
  };
  const toY = (temp: number) => {
    const clamped = Math.max(0, Math.min(maxY, temp));
    return padT + plotH - (clamped / maxY) * plotH;
  };

  const reactorPath = chartPoints
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${toX(i, chartPoints.length)} ${toY(pt.reactorTempC)}`)
    .join(' ');
  const condenserPath = chartPoints
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${toX(i, chartPoints.length)} ${toY(pt.condenserTempC)}`)
    .join(' ');

  const telemetryEndpointUrl = `${originUrl}/api/iot/telemetry`;
  const sampleJsonPayload = activeDevice
    ? JSON.stringify(
        {
          deviceCode: activeDevice.deviceCode,
          machineStatus: 'pirolisis_aktif',
          materialType: activeDevice.currentMaterialType,
          inputWeightKg: activeDevice.currentInputWeightKg,
          reactorTempC: 454,
          condenserTempC: 64,
          burnerTempC: 522,
          pressureBar: 1.07,
          cleanOutputLiters: 33.5,
          dirtyOutputLiters: 4.0,
          reprocessOutputLiters: 2.5,
          residueKg: 4.5,
          saveCheckLog: true,
        },
        null,
        2,
      )
    : '';

  const esp32CodeSnippet = activeDevice
    ? `// Contoh Sketch ESP32 (Arduino) — Kirim Data Sensor FASPOL ke Website BSB
#include <WiFi.h>
#include <HTTPClient.h>

const char* WIFI_SSID = "NAMA_WIFI_WORKSHOP";
const char* WIFI_PASS = "PASSWORD_WIFI";
const char* API_URL   = "${telemetryEndpointUrl}";
const char* DEV_CODE  = "${activeDevice.deviceCode}";
const char* DEV_TOKEN = "${activeDevice.deviceToken}";

void kirimTelemetri(float tReaktor, float tKondensor, float tTungku, float bersihL, float kotorL, float ulangL) {
  if (WiFi.status() != WL_CONNECTED) return;
  HTTPClient http;
  http.begin(API_URL);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("x-device-token", DEV_TOKEN);

  String payload = "{";
  payload += "\\"deviceCode\\":\\"" + String(DEV_CODE) + "\\",";
  payload += "\\"machineStatus\\":\\"pirolisis_aktif\\",";
  payload += "\\"reactorTempC\\":" + String(tReaktor, 1) + ",";
  payload += "\\"condenserTempC\\":" + String(tKondensor, 1) + ",";
  payload += "\\"burnerTempC\\":" + String(tTungku, 1) + ",";
  payload += "\\"cleanOutputLiters\\":" + String(bersihL, 1) + ",";
  payload += "\\"dirtyOutputLiters\\":" + String(kotorL, 1) + ",";
  payload += "\\"reprocessOutputLiters\\":" + String(ulangL, 1);
  payload += "}";

  int httpCode = http.POST(payload);
  Serial.println("BSB Telemetry HTTP: " + String(httpCode));
  http.end();
}`
    : '';

  return (
    <div className="space-y-6">
      {/* Segmented Sub-Tab Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center border-[3px] border-[var(--border)] bg-[var(--bg)] divide-x-[2px] divide-[var(--border)]">
          <button
            type="button"
            onClick={() => setPanelView('monitor')}
            className={`inline-flex items-center gap-2 px-4 py-2 font-ui text-xs font-semibold uppercase tracking-wide transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              panelView === 'monitor'
                ? 'bg-[var(--surface-inverted)] text-[var(--on-inverted)]'
                : 'text-[var(--text-primary)] hover:bg-[var(--surface-inverted)] hover:text-[var(--on-inverted)]'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Monitor Sensor &amp; Pengecekan</span>
          </button>
          <button
            type="button"
            onClick={() => setPanelView('connection')}
            className={`inline-flex items-center gap-2 px-4 py-2 font-ui text-xs font-semibold uppercase tracking-wide transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              panelView === 'connection'
                ? 'bg-[var(--surface-inverted)] text-[var(--on-inverted)]'
                : 'text-[var(--text-primary)] hover:bg-[var(--surface-inverted)] hover:text-[var(--on-inverted)]'
            }`}
          >
            <Wifi className="w-3.5 h-3.5" />
            <span>Koneksi Alat IoT Lapangan</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setPanelView('connection');
            setShowAddDeviceForm(true);
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 cprep-btn-glass text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Tambah &amp; Hubungkan Unit Alat</span>
        </button>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="cprep-card p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="font-display text-xs uppercase tracking-wider text-[var(--text-muted)]">Suhu Reaktor Aktif</p>
            <span
              className={`px-2 py-0.5 font-ui text-[11px] font-semibold uppercase tracking-wide ${ALERT_BADGE[activeAlert].cls}`}
            >
              {ALERT_BADGE[activeAlert].label}
            </span>
          </div>
          <p className="font-mono text-2xl font-bold text-[var(--text-primary)] tabular-nums mt-1">
            {activeDevice ? `${activeDevice.reactorTempC}°C` : '—'}
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Optimal pirolisis: <span className="font-mono">420–480°C</span>
          </p>
        </div>

        <div className="cprep-card p-5">
          <p className="font-display text-xs uppercase tracking-wider text-[var(--text-muted)]">Total Bahan Baku Diperiksa</p>
          <p className="font-mono text-2xl font-bold text-[var(--text-primary)] tabular-nums mt-1">
            {aggregateStats.totalInput.toLocaleString('id-ID')} kg
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Muatan unit aktif:{' '}
            <span className="font-mono font-semibold text-[var(--text-primary)]">
              {activeDevice?.currentInputWeightKg ?? 0} kg ({activeDevice?.currentMaterialType ?? 'PP'})
            </span>
          </p>
        </div>

        <div className="cprep-card p-5">
          <p className="font-display text-xs uppercase tracking-wider text-[var(--text-muted)]">Output Produk Bersih</p>
          <p className="font-mono text-2xl font-bold text-[var(--ok-text)] tabular-nums mt-1">
            {aggregateStats.totalClean.toLocaleString('id-ID')} L
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Porsi jernih siap salur:{' '}
            <span className="font-mono font-bold text-[var(--ok-text)]">
              {aggregateStats.cleanSharePct}%
            </span>
          </p>
        </div>

        <div className="cprep-card p-5">
          <p className="font-display text-xs uppercase tracking-wider text-[var(--text-muted)]">Produk Kotor &amp; Masak Ulang</p>
          <p className="font-mono text-2xl font-bold text-[var(--warn-text)] tabular-nums mt-1">
            {(aggregateStats.totalDirty + aggregateStats.totalReprocess).toLocaleString('id-ID')} L
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1 font-mono tabular-nums">
            Kotor {aggregateStats.totalDirty} L · Masak ulang {aggregateStats.totalReprocess} L
          </p>
        </div>
      </div>

      {feedback && (
        <div
          role={feedback.type === 'err' ? 'alert' : 'status'}
          className={`p-3.5 text-sm flex items-center justify-between gap-2 ${
            feedback.type === 'err' ? 'ds-status-err' : 'ds-status-info'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'err' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[var(--ok-text)] shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 cprep-btn-glass cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Device Switcher & IoT Field Controls */}
      <div className="cprep-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {devices.map((dev) => {
            const isSelected = dev.id === activeDevice?.id;
            return (
              <button
                key={dev.id}
                type="button"
                onClick={() => setSelectedDeviceId(dev.id)}
                className={`px-3.5 py-2 border-[3px] text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[var(--surface-inverted)] text-[var(--on-inverted)] border-[var(--border)] font-bold'
                    : 'bg-[var(--bg)] border-[var(--border)] text-[var(--text-primary)] hover:bg-[var(--surface-inverted)] hover:text-[var(--on-inverted)]'
                }`}
              >
                <div className="flex items-center gap-2 text-xs">
                  <Cpu className="w-3.5 h-3.5" />
                  <span className="font-mono font-bold">
                    {dev.deviceCode}
                  </span>
                  <span className="font-mono tabular-nums opacity-80">
                    ({dev.capacityKg} kg)
                  </span>
                  <span>·</span>
                  <span className="text-[11px] font-ui uppercase font-semibold tracking-wide">
                    {CONNECTION_MODE_META[dev.connectionMode].short}
                  </span>
                </div>
                <p className="text-[11px] opacity-80 mt-0.5 truncate max-w-[260px]">
                  {dev.deviceName}
                </p>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={polling || !activeDevice}
            onClick={() => void handleManualPoll()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 cprep-btn-primary text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${polling ? 'animate-spin' : ''}`} />
            <span>
              {activeDevice?.connectionMode === 'simulasi'
                ? 'Uji Pembacaan Simulasi'
                : 'Sinkronkan Sensor IoT'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setAutoStream((prev) => !prev)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 border-[3px] text-xs font-bold uppercase cursor-pointer whitespace-nowrap ${
              autoStream ? 'ds-status-ok' : 'cprep-btn-glass'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>
              {autoStream
                ? 'Pantau Otomatis: Aktif'
                : `Pantau Otomatis (${activeDevice?.pollIntervalSec ?? 4} dtk)`}
            </span>
          </button>

          {panelView === 'monitor' ? (
            <button
              type="button"
              onClick={copySensorToForm}
              className="inline-flex items-center gap-1.5 px-3 py-2 cprep-btn-glass text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>Salin ke Form Cek</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setPanelView('monitor')}
              className="inline-flex items-center gap-1.5 px-3 py-2 cprep-btn-glass text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Activity className="w-3.5 h-3.5" />
              <span>Lihat Monitor Live</span>
            </button>
          )}
        </div>
      </div>

      {/* FIELD DEVICE CONNECTION PANEL */}
      {panelView === 'connection' && activeDevice && (
        <div className="space-y-6">
          {/* Register New Field Unit Form */}
          {showAddDeviceForm && (
            <form
              onSubmit={handleRegisterNewDevice}
              noValidate
              className="cprep-card p-6 space-y-4"
            >
              <div className="flex items-center justify-between gap-3 pb-3 border-b-[3px] border-[var(--border)]">
                <div>
                  <h2 className="font-display text-lg font-bold uppercase text-[var(--text-primary)]">
                    Daftarkan &amp; Hubungkan Unit Alat IoT Lapangan Baru
                  </h2>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    Buat identitas unit alat FASPOL atau gateway PLC lapangan untuk mendapatkan endpoint dan token koneksi.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddDeviceForm(false)}
                  className="p-1.5 cprep-btn-glass cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                <div>
                  <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                    Kode Unit Alat *
                  </label>
                  <input
                    type="text"
                    value={newDeviceCode}
                    onChange={(e) => setNewDeviceCode(e.target.value)}
                    placeholder="Contoh: FASPOL-IOT-03"
                    className="ds-input w-full px-3 py-2 text-sm font-mono uppercase"
                    required
                  />
                </div>
                <div>
                  <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                    Nama Unit Mesin *
                  </label>
                  <input
                    type="text"
                    value={newDeviceName}
                    onChange={(e) => setNewDeviceName(e.target.value)}
                    placeholder="Contoh: Reaktor FASPOL 50 Kg — Wonosobo"
                    className="ds-input w-full px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                    Lokasi Lapangan *
                  </label>
                  <input
                    type="text"
                    value={newDeviceLocation}
                    onChange={(e) => setNewDeviceLocation(e.target.value)}
                    className="ds-input w-full px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                    Kapasitas Muatan (kg) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={10000}
                    value={newDeviceCapacity}
                    onChange={(e) => setNewDeviceCapacity(e.target.value)}
                    className="ds-input w-full px-3 py-2 text-sm font-mono tabular-nums"
                    required
                  />
                </div>
                <div>
                  <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                    Metode Koneksi Alat *
                  </label>
                  <select
                    value={newDeviceMode}
                    onChange={(e) => setNewDeviceMode(e.target.value as IoTConnectionMode)}
                    className="ds-input w-full px-3 py-2 text-sm"
                  >
                    <option value="http_push">Kirim Langsung dari Alat (HTTP Push)</option>
                    <option value="http_pull">Tarik dari Gateway HTTPS (HTTP Pull)</option>
                    <option value="simulasi">Simulasi Uji Coba Internal</option>
                  </select>
                </div>
                {newDeviceMode === 'http_pull' && (
                  <div>
                    <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                      URL Gateway IoT (HTTPS) *
                    </label>
                    <input
                      type="url"
                      value={newDeviceExternalUrl}
                      onChange={(e) => setNewDeviceExternalUrl(e.target.value)}
                      placeholder="https://gateway-anda.example.com/telemetry.json"
                      className="ds-input w-full px-3 py-2 text-sm font-mono"
                      required
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddDeviceForm(false)}
                  className="px-4 py-2 cprep-btn-glass text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={registeringDevice}
                  className="px-4 py-2 cprep-btn-primary text-xs font-bold cursor-pointer"
                >
                  {registeringDevice ? 'Mendaftarkan...' : 'Simpan & Buat Koneksi Alat'}
                </button>
              </div>
            </form>
          )}

          {/* Active Device Connection Configuration & Live API Bridge */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-6 cprep-card p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b-[3px] border-[var(--border)]">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                    <span className="font-mono font-bold text-[var(--text-primary)]">
                      {activeDevice.deviceCode}
                    </span>
                    <span>·</span>
                    <span className="font-ui font-semibold uppercase tracking-wide text-[var(--ok-text)]">
                      {activeDevice.connectionStatus === 'terhubung'
                        ? 'Terhubung'
                        : activeDevice.connectionStatus === 'menunggu_data'
                          ? 'Menunggu Paket Pertama'
                          : 'Terputus'}
                    </span>
                  </div>
                  <h2 className="font-display text-xl font-bold uppercase text-[var(--text-primary)] mt-1">
                    Pengaturan Koneksi Alat Lapangan
                  </h2>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    Pilih cara sensor suhu &amp; panel lapangan terhubung ke dashboard {activeDevice.deviceName}.
                  </p>
                </div>
                {!showAddDeviceForm && (
                  <button
                    type="button"
                    onClick={() => setShowAddDeviceForm(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 cprep-btn-glass text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Unit Baru</span>
                  </button>
                )}
              </div>

              {/* Connection Mode Selector */}
              <div className="space-y-2">
                <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)]">
                  Pilih Metode Integrasi Perangkat
                </label>
                <div className="space-y-2">
                  {(['http_push', 'http_pull', 'simulasi'] as IoTConnectionMode[]).map(
                    (mode) => {
                      const active = activeDevice.connectionMode === mode;
                      const meta = CONNECTION_MODE_META[mode];
                      return (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => void handleChangeConnectionMode(mode)}
                          className={`w-full p-3.5 border-[3px] text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-[var(--surface-inverted)] text-[var(--on-inverted)] border-[var(--border)]'
                              : 'bg-[var(--bg)] border-[var(--border)] text-[var(--text-primary)] hover:bg-[var(--surface-inverted)] hover:text-[var(--on-inverted)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold uppercase">
                              {meta.label}
                            </span>
                            {active && (
                              <span className="text-[11px] font-ui font-semibold uppercase tracking-wide">
                                Aktif
                              </span>
                            )}
                          </div>
                          <p className="text-xs opacity-80 mt-1">{meta.desc}</p>
                        </button>
                      );
                    },
                  )}
                </div>
              </div>

              {/* Mode-Specific Configuration */}
              {activeDevice.connectionMode === 'http_push' && (
                <div className="space-y-4 pt-2 border-t-[3px] border-[var(--border)]">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                      Alamat Endpoint API Penerima (HTTP POST)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={telemetryEndpointUrl}
                        className="ds-input flex-1 px-3 py-2 text-xs font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => void handleCopyText('url', telemetryEndpointUrl)}
                        className="inline-flex items-center gap-1 px-3 py-2 cprep-btn-glass text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        {copiedField === 'url' ? (
                          <Check className="w-3.5 h-3.5 text-[var(--ok-text)]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                        )}
                        <span>{copiedField === 'url' ? 'Disalin' : 'Salin'}</span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="text-xs font-semibold text-[var(--text-muted)] flex items-center gap-1.5">
                        <KeyRound className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                        <span>Token Autentikasi Perangkat (Header: x-device-token)</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => void handleRotateToken()}
                        className="raw-link text-[11px] cursor-pointer"
                      >
                        Buat Ulang Token
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type={showToken ? 'text' : 'password'}
                        readOnly
                        value={activeDevice.deviceToken}
                        className="ds-input flex-1 px-3 py-2 text-xs font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setShowToken((prev) => !prev)}
                        className="p-2 cprep-btn-glass cursor-pointer"
                        title={showToken ? 'Sembunyikan token' : 'Tampilkan token'}
                      >
                        {showToken ? (
                          <EyeOff className="w-4 h-4 text-[var(--text-muted)]" />
                        ) : (
                          <Eye className="w-4 h-4 text-[var(--text-primary)]" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCopyText('token', activeDevice.deviceToken)}
                        className="inline-flex items-center gap-1 px-3 py-2 cprep-btn-glass text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        {copiedField === 'token' ? (
                          <Check className="w-3.5 h-3.5 text-[var(--ok-text)]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedField === 'token' ? 'Disalin' : 'Salin'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="pt-1 flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={testingApi}
                      onClick={() => void handleTestHttpPush()}
                      className="inline-flex items-center gap-2 px-4 py-2.5 cprep-btn-primary text-xs font-bold cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>
                        {testingApi
                          ? 'Mengirim Paket Uji...'
                          : 'Uji Kirim Data HTTP (Simulasi Perangkat Asli)'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPanelView('monitor')}
                      className="px-3.5 py-2.5 cprep-btn-glass text-xs font-semibold cursor-pointer"
                    >
                      Buka Grafik Monitor Live
                    </button>
                  </div>
                </div>
              )}

              {activeDevice.connectionMode === 'http_pull' && (
                <div className="space-y-3 pt-2 border-t-[3px] border-[var(--border)]">
                  <div>
                    <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                      URL Endpoint JSON Gateway Lapangan (HTTPS)
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="url"
                        value={externalUrlInput}
                        onChange={(e) => setExternalUrlInput(e.target.value)}
                        placeholder="https://iot-gateway-anda.example.com/api/faspol-01"
                        className="ds-input w-full sm:w-auto sm:flex-1 sm:min-w-[220px] px-3 py-2 text-xs font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => void handleSaveExternalUrl()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 cprep-btn-primary text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        <Link2 className="w-3.5 h-3.5" />
                        <span>Simpan URL</span>
                      </button>
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] mt-1">
                      Endpoint harus mengembalikan JSON berisi <span className="font-mono">reactorTempC</span>, <span className="font-mono">condenserTempC</span>, dan <span className="font-mono">burnerTempC</span> melalui koneksi HTTPS publik.
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={polling}
                    onClick={() => void handleManualPoll()}
                    className="inline-flex items-center gap-2 px-4 py-2 cprep-btn-secondary text-xs font-bold cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${polling ? 'animate-spin' : ''}`} />
                    <span>Tarik &amp; Sinkronkan Data Gateway Sekarang</span>
                  </button>
                </div>
              )}
            </div>

            {/* Right 6 Cols: Hardware Firmware & JSON Payload Guide */}
            <div className="lg:col-span-6 cprep-card p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b-[3px] border-[var(--border)]">
                <div>
                  <h3 className="font-display text-lg font-bold uppercase text-[var(--text-primary)]">
                    Panduan Payload &amp; Firmware Perangkat ({activeDevice.deviceCode})
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    Salin format JSON atau kode mikrokontroler untuk ditanam pada modul ESP32 / PLC di lapangan.
                  </p>
                </div>
                <div className="inline-flex items-center border-[3px] border-[var(--border)] bg-[var(--bg)] divide-x-[2px] divide-[var(--border)]">
                  <button
                    type="button"
                    onClick={() => setSnippetTab('esp32')}
                    className={`px-3 py-1 font-ui text-xs font-semibold uppercase tracking-wide cursor-pointer ${
                      snippetTab === 'esp32'
                        ? 'bg-[var(--surface-inverted)] text-[var(--on-inverted)]'
                        : 'text-[var(--text-primary)] hover:bg-[var(--surface-inverted)] hover:text-[var(--on-inverted)]'
                    }`}
                  >
                    Kode ESP32
                  </button>
                  <button
                    type="button"
                    onClick={() => setSnippetTab('json')}
                    className={`px-3 py-1 font-ui text-xs font-semibold uppercase tracking-wide cursor-pointer ${
                      snippetTab === 'json'
                        ? 'bg-[var(--surface-inverted)] text-[var(--on-inverted)]'
                        : 'text-[var(--text-primary)] hover:bg-[var(--surface-inverted)] hover:text-[var(--on-inverted)]'
                    }`}
                  >
                    Format JSON
                  </button>
                </div>
              </div>

              <div className="relative">
                <pre className="p-4 bg-[#000000] text-[#FFFFFF] border-[3px] border-[var(--border)] text-[11px] font-mono overflow-x-auto leading-relaxed max-h-[360px]">
                  {snippetTab === 'esp32' ? esp32CodeSnippet : sampleJsonPayload}
                </pre>
                <button
                  type="button"
                  onClick={() =>
                    void handleCopyText(
                      snippetTab,
                      snippetTab === 'esp32' ? esp32CodeSnippet : sampleJsonPayload,
                    )
                  }
                  className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-2 cprep-btn-glass text-xs font-semibold cursor-pointer"
                >
                  {copiedField === snippetTab ? (
                    <Check className="w-3.5 h-3.5 text-[var(--ok-text)]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {copiedField === snippetTab
                      ? 'Kode Disalin'
                      : `Salin ${snippetTab === 'esp32' ? 'Kode ESP32' : 'Payload JSON'}`}
                  </span>
                </button>
              </div>

              <div className="p-4 bg-[var(--bg)] border-[3px] border-[var(--border)] space-y-1.5 text-xs text-[var(--text-muted)]">
                <p className="font-display text-xs uppercase text-[var(--text-primary)]">
                  Alur Koneksi Otomatis Lapangan → Website BSB
                </p>
                <p>
                  1. Termokopel tipe-K (reaktor, kondensor, tungku) &amp; sensor aliran/timbangan terhubung ke ESP32/PLC.
                </p>
                <p>
                  2. Perangkat mengirim HTTP POST ke endpoint di atas sambil menyertakan header <span className="font-mono text-[var(--text-primary)]">x-device-token</span>.
                </p>
                <p>
                  3. Aktifkan <span className="font-semibold text-[var(--text-primary)]">Pantau Otomatis</span> pada tab Monitor Sensor agar grafik suhu &amp; pemisahan output terupdate otomatis setiap data masuk.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Live Monitor + Output Quality Breakdown */}
      {panelView === 'monitor' && activeDevice && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 7 Cols: Sensor Readings & Trend */}
          <div className="lg:col-span-7 cprep-card p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b-[3px] border-[var(--border)]">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono font-bold text-[var(--text-primary)]">
                    {activeDevice.deviceCode}
                  </span>
                  <span
                    className={`px-2 py-0.5 font-ui text-[11px] font-semibold uppercase tracking-wide ${MACHINE_STATUS_LABEL[activeDevice.status].cls}`}
                  >
                    {MACHINE_STATUS_LABEL[activeDevice.status].label}
                  </span>
                  <span className="font-ui text-[11px] text-[var(--text-muted)] tabular-nums">
                    Sinkron:{' '}
                    {new Date(activeDevice.lastHeartbeatAt).toLocaleTimeString('id-ID')}
                  </span>
                </div>
                <h2 className="font-display text-xl font-bold uppercase text-[var(--text-primary)] mt-1">
                  Monitor Sensor Lapangan — {activeDevice.deviceName}
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  {activeDevice.location} · Operator: {activeDevice.operatorName}
                </p>
              </div>

              <div>
                <label className="block font-ui text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                  Mode Operasi Unit
                </label>
                <select
                  value={activeDevice.status}
                  onChange={(e) =>
                    void handleStatusChange(e.target.value as EquipmentStatus)
                  }
                  className="ds-input px-2.5 py-1.5 text-xs font-semibold"
                >
                  <option value="siaga">Siaga</option>
                  <option value="pemanasan">Pemanasan Awal</option>
                  <option value="pirolisis_aktif">Pirolisis Aktif</option>
                  <option value="pendinginan">Pendinginan</option>
                  <option value="perawatan">Perawatan Alat</option>
                </select>
              </div>
            </div>

            {activeAlert !== 'normal' && (
              <div
                className={`p-3.5 flex items-start gap-2.5 text-xs ${
                  activeAlert === 'kritis' ? 'ds-status-err' : 'ds-status-warn'
                }`}
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">
                    {activeAlert === 'kritis'
                      ? 'Peringatan Suhu Kritis: Periksa Pendingin & Pembakar Segera'
                      : 'Peringatan Suhu Waspada: Pantau Debit Air Kondensor & Suhu Reaktor'}
                  </p>
                  <p className="mt-0.5">
                    Suhu reaktor {activeDevice.reactorTempC}°C / kondensor{' '}
                    {activeDevice.condenserTempC}°C berada di luar zona kerja ideal (Reaktor 420–480°C, Kondensor 55–85°C).
                  </p>
                </div>
              </div>
            )}

            {/* 3 Temperature Gauges */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="p-4 bg-[var(--surface-strong)] border-[3px] border-[var(--border)] space-y-2">
                <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                  <span className="font-semibold flex items-center gap-1">
                    <Thermometer className="w-3.5 h-3.5 text-[var(--text-primary)]" />
                    Suhu Reaktor
                  </span>
                  <span className="font-mono text-[11px]">Ideal 420–480°C</span>
                </div>
                <p className="font-mono text-2xl font-bold text-[var(--text-primary)] tabular-nums">
                  {activeDevice.reactorTempC}°C
                </p>
                <div className="h-3 bg-[var(--bg)] border-[2px] border-[var(--border)] overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      activeDevice.reactorTempC >= 510
                        ? 'bg-[var(--chart-err)]'
                        : activeDevice.reactorTempC >= 485
                          ? 'bg-[var(--chart-warn)]'
                          : 'bg-[var(--chart-primary)]'
                    }`}
                    style={{
                      width: `${Math.min(100, Math.round((activeDevice.reactorTempC / 550) * 100))}%`,
                    }}
                  />
                </div>
              </div>

              <div className="p-4 bg-[var(--surface-strong)] border-[3px] border-[var(--border)] space-y-2">
                <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                  <span className="font-semibold flex items-center gap-1">
                    <Gauge className="w-3.5 h-3.5 text-[var(--text-primary)]" />
                    Suhu Kondensor
                  </span>
                  <span className="font-mono text-[11px]">Ideal 55–85°C</span>
                </div>
                <p className="font-mono text-2xl font-bold text-[var(--text-primary)] tabular-nums">
                  {activeDevice.condenserTempC}°C
                </p>
                <div className="h-3 bg-[var(--bg)] border-[2px] border-[var(--border)] overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      activeDevice.condenserTempC >= 110
                        ? 'bg-[var(--chart-err)]'
                        : activeDevice.condenserTempC >= 88
                          ? 'bg-[var(--chart-warn)]'
                          : 'bg-[var(--chart-secondary)]'
                    }`}
                    style={{
                      width: `${Math.min(100, Math.round((activeDevice.condenserTempC / 140) * 100))}%`,
                    }}
                  />
                </div>
              </div>

              <div className="p-4 bg-[var(--surface-strong)] border-[3px] border-[var(--border)] space-y-2">
                <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                  <span className="font-semibold flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 text-[var(--warn-text)]" />
                    Suhu Tungku
                  </span>
                  <span className="font-mono text-[11px]">Batas &lt;650°C</span>
                </div>
                <p className="font-mono text-2xl font-bold text-[var(--warn-text)] tabular-nums">
                  {activeDevice.burnerTempC}°C
                </p>
                <div className="h-3 bg-[var(--bg)] border-[2px] border-[var(--border)] overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      activeDevice.burnerTempC >= 650 ? 'bg-[var(--chart-err)]' : 'bg-[var(--chart-warn)]'
                    }`}
                    style={{
                      width: `${Math.min(100, Math.round((activeDevice.burnerTempC / 700) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Secondary Telemetry Row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 bg-[var(--bg)] border-[3px] border-[var(--border)]">
                <span className="text-[var(--text-muted)] block">Bahan Baku Masuk</span>
                <span className="font-mono font-bold text-sm text-[var(--text-primary)] tabular-nums">
                  {activeDevice.currentInputWeightKg} kg
                </span>
              </div>
              <div className="p-3 bg-[var(--bg)] border-[3px] border-[var(--border)]">
                <span className="text-[var(--text-muted)] block">Fraksi Polimer</span>
                <span className="font-mono font-bold text-sm text-[var(--text-primary)]">
                  {activeDevice.currentMaterialType}
                </span>
              </div>
              <div className="p-3 bg-[var(--bg)] border-[3px] border-[var(--border)]">
                <span className="text-[var(--text-muted)] block">Tekanan Reaktor</span>
                <span className="font-mono font-bold text-sm text-[var(--text-primary)] tabular-nums">
                  {activeDevice.pressureBar.toFixed(2)} bar
                </span>
              </div>
              <div className="p-3 bg-[var(--bg)] border-[3px] border-[var(--border)]">
                <span className="text-[var(--text-muted)] block">Residu Arang</span>
                <span className="font-mono font-bold text-sm text-[var(--text-secondary)] tabular-nums">
                  {activeDevice.residueKg} kg
                </span>
              </div>
            </div>

            {/* Temperature Trend SVG Chart */}
            <div className="p-4 bg-[var(--bg)] border-[3px] border-[var(--border)] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-display uppercase text-[var(--text-primary)]">
                  Grafik Tren Suhu Reaktor &amp; Kondensor ({activeDevice.deviceCode})
                </span>
                <div className="flex items-center gap-3 text-[11px] text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-3 h-1 bg-[var(--chart-primary)] inline-block" />
                    Reaktor (°C)
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-3 h-1 bg-[var(--chart-secondary)] inline-block" />
                    Kondensor (°C)
                  </span>
                </div>
              </div>

              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="w-full h-44 overflow-visible"
                role="img"
                aria-label="Grafik tren suhu reaktor dan kondensor"
              >
                {/* Reference horizontal grid lines */}
                {[100, 250, 420, 480].map((val) => {
                  const y = toY(val);
                  const isThreshold = val === 480 || val === 420;
                  return (
                    <g key={val}>
                      <line
                        x1={padL}
                        x2={chartW - padR}
                        y1={y}
                        y2={y}
                        stroke={isThreshold ? 'var(--chart-warn)' : 'var(--border)'}
                        strokeDasharray={isThreshold ? '4 4' : undefined}
                        strokeWidth={1}
                      />
                      <text
                        x={padL - 6}
                        y={y + 3}
                        textAnchor="end"
                        className="fill-[var(--text-muted)] text-[10px] font-mono"
                      >
                        {val}°
                      </text>
                    </g>
                  );
                })}

                {chartPoints.length > 1 && (
                  <>
                    <path
                      d={reactorPath}
                      fill="none"
                      stroke="var(--chart-primary)"
                      strokeWidth={2.5}
                      strokeLinecap="square"
                      strokeLinejoin="miter"
                    />
                    <path
                      d={condenserPath}
                      fill="none"
                      stroke="var(--chart-secondary)"
                      strokeWidth={2}
                      strokeLinecap="square"
                      strokeLinejoin="miter"
                    />
                  </>
                )}

                {chartPoints.map((pt, i) => {
                  const cx = toX(i, chartPoints.length);
                  const cyR = toY(pt.reactorTempC);
                  const cyC = toY(pt.condenserTempC);
                  const shortCode =
                    pt.checkCode === 'LIVE'
                      ? 'LIVE'
                      : pt.checkCode.replace('BSB-IOT-', '');
                  return (
                    <g key={pt.id}>
                      <circle cx={cx} cy={cyR} r={4} fill="var(--chart-primary)" stroke="var(--surface)" strokeWidth={1.5} />
                      <circle cx={cx} cy={cyC} r={3.5} fill="var(--chart-secondary)" stroke="var(--surface)" strokeWidth={1.5} />
                      <text
                        x={cx}
                        y={chartH - 6}
                        textAnchor="middle"
                        className="fill-[var(--text-muted)] text-[9px] font-mono"
                      >
                        {shortCode}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Right 5 Cols: Output Product Separation Breakdown */}
          <div className="lg:col-span-5 cprep-card p-6 space-y-5">
            <div>
              <h3 className="font-display text-xl font-bold uppercase text-[var(--text-primary)]">
                Pemisahan Hasil Produk Keluar
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Klasifikasi hasil keluaran {activeDevice.deviceCode} menjadi Produk Bersih, Produk Kotor, dan fraksi yang masih harus dimasak ulang.
              </p>
            </div>

            <div className="p-4 cprep-surface-strong flex items-center justify-between gap-3">
              <div>
                <p className="text-xs text-[var(--text-muted)]">Total Cairan Keluar Unit</p>
                <p className="font-mono text-2xl font-bold text-[var(--text-primary)] tabular-nums">
                  {deviceOutputBreakdown.total.toLocaleString('id-ID')} L
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-[var(--text-muted)]">Rendemen Bersih</p>
                <p className="font-mono text-xl font-bold text-[var(--ok-text)] tabular-nums">
                  {deviceOutputBreakdown.yieldPct}%
                </p>
              </div>
            </div>

            {/* Stacked Visual Split Bar */}
            <div className="space-y-1.5">
              <div className="h-4 overflow-hidden flex bg-[var(--bg)] border-[3px] border-[var(--border)]">
                {deviceOutputBreakdown.cleanPct > 0 && (
                  <div
                    style={{ width: `${deviceOutputBreakdown.cleanPct}%` }}
                    className="bg-[var(--chart-secondary)]"
                    title={`Produk Bersih ${deviceOutputBreakdown.cleanPct}%`}
                  />
                )}
                {deviceOutputBreakdown.dirtyPct > 0 && (
                  <div
                    style={{ width: `${deviceOutputBreakdown.dirtyPct}%` }}
                    className="bg-[var(--chart-warn)]"
                    title={`Produk Kotor ${deviceOutputBreakdown.dirtyPct}%`}
                  />
                )}
                {deviceOutputBreakdown.reprocessPct > 0 && (
                  <div
                    style={{ width: `${deviceOutputBreakdown.reprocessPct}%` }}
                    className="bg-[var(--chart-err)]"
                    title={`Masak Ulang ${deviceOutputBreakdown.reprocessPct}%`}
                  />
                )}
              </div>
              <div className="flex justify-between text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                <span>Bersih {deviceOutputBreakdown.cleanPct}%</span>
                <span>Kotor {deviceOutputBreakdown.dirtyPct}%</span>
                <span>Masak Ulang {deviceOutputBreakdown.reprocessPct}%</span>
              </div>
            </div>

            {/* 3 Explicit Classification Cards */}
            <div className="space-y-3">
              <div className="p-4 ds-status-ok flex items-center justify-between gap-3">
                <div>
                  <p className="font-display text-xs uppercase">
                    1. Produk Bersih (Siap Salur)
                  </p>
                  <p className="text-xs mt-0.5">
                    Petasol jernih CN 54 siap dikemas &amp; dijual ke pembeli.
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-mono text-lg font-bold tabular-nums">
                    {activeDevice.cleanOutputLiters} L
                  </p>
                  <p className="font-mono text-[11px] tabular-nums">
                    {deviceOutputBreakdown.cleanPct}%
                  </p>
                </div>
              </div>

              <div className="p-4 ds-status-warn flex items-center justify-between gap-3">
                <div>
                  <p className="font-display text-xs uppercase">
                    2. Produk Kotor (Keruh / Endapan)
                  </p>
                  <p className="text-xs mt-0.5">
                    Fraksi minyak keruh/kotor, perlu filtrasi &amp; penyaringan bertahap.
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-mono text-lg font-bold tabular-nums">
                    {activeDevice.dirtyOutputLiters} L
                  </p>
                  <p className="font-mono text-[11px] tabular-nums">
                    {deviceOutputBreakdown.dirtyPct}%
                  </p>
                </div>
              </div>

              <div className="p-4 ds-status-err flex items-center justify-between gap-3">
                <div>
                  <p className="font-display text-xs uppercase">
                    3. Produk Harus Masak Ulang
                  </p>
                  <p className="text-xs mt-0.5">
                    Fraksi berat / lilin cair belum terpecah sempurna, masuk reaktor ulang.
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-mono text-lg font-bold tabular-nums">
                    {activeDevice.reprocessOutputLiters} L
                  </p>
                  <p className="font-mono text-[11px] tabular-nums">
                    {deviceOutputBreakdown.reprocessPct}%
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={copySensorToForm}
              className="w-full py-2.5 cprep-btn-secondary text-xs font-bold cursor-pointer"
            >
              Catat &amp; Simpan Hasil Pembacaan Ini ke Log Pemeriksaan
            </button>
          </div>
        </div>
      )}

      {/* Field Equipment Check & Product Separation Entry Form */}
      <form
        onSubmit={handleSubmitCheck}
        noValidate
        className="cprep-card p-6 space-y-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b-[3px] border-[var(--border)]">
          <div>
            <h3 className="font-display text-xl font-bold uppercase text-[var(--text-primary)]">
              Catat Pengecekan Alat Produksi &amp; Pemisahan Output Lapangan
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Simpan hasil pengecekan suhu sensor IoT, berat bahan baku yang dimasukkan, serta jumlah produk bersih, kotor, dan masak ulang.
            </p>
          </div>
          <span
            className={`px-2.5 py-1 font-ui text-xs font-semibold uppercase tracking-wide ${ALERT_BADGE[formAlertPreview].cls}`}
          >
            Pratinjau Status Suhu: {ALERT_BADGE[formAlertPreview].label}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label className="block font-ui text-xs font-medium text-[var(--text-secondary)] mb-1">
              Unit Alat Produksi *
            </label>
            <select
              value={formDeviceId}
              onChange={(e) => setFormDeviceId(e.target.value)}
              className="ds-input w-full px-3 py-2 text-sm"
            >
              {devices.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.deviceCode} ({d.capacityKg} kg)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-ui text-xs font-medium text-[var(--text-secondary)] mb-1">
              Status Mesin *
            </label>
            <select
              value={machineStatus}
              onChange={(e) => setMachineStatus(e.target.value as EquipmentStatus)}
              className="ds-input w-full px-3 py-2 text-sm"
            >
              <option value="siaga">Siaga</option>
              <option value="pemanasan">Pemanasan Awal</option>
              <option value="pirolisis_aktif">Pirolisis Aktif</option>
              <option value="pendinginan">Pendinginan</option>
              <option value="perawatan">Perawatan Alat</option>
            </select>
          </div>

          <div>
            <label className="block font-ui text-xs font-medium text-[var(--text-secondary)] mb-1">
              Sumber Pengecekan *
            </label>
            <select
              value={source}
              onChange={(e) =>
                setSource(e.target.value as 'iot_sensor' | 'inspeksi_lapangan')
              }
              className="ds-input w-full px-3 py-2 text-sm"
            >
              <option value="iot_sensor">Sensor Monitor IoT</option>
              <option value="inspeksi_lapangan">Inspeksi Manual Lapangan</option>
            </select>
          </div>

          <div>
            <label className="block font-ui text-xs font-medium text-[var(--text-secondary)] mb-1">
              Kode Batch (Opsional)
            </label>
            <input
              type="text"
              list="iot-batch-options"
              value={batchCode}
              onChange={(e) => setBatchCode(e.target.value)}
              placeholder="Contoh: FSP-2612-03"
              className="ds-input w-full px-3 py-2 text-sm font-mono"
            />
            <datalist id="iot-batch-options">
              {batches.map((b) => (
                <option key={b.id} value={b.batchCode} />
              ))}
            </datalist>
          </div>
        </div>

        {/* Raw Material + Temperatures */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          <div>
            <label className="block font-ui text-xs font-medium text-[var(--text-secondary)] mb-1">
              Fraksi Bahan Baku *
            </label>
            <select
              value={materialType}
              onChange={(e) => setMaterialType(e.target.value as MaterialType)}
              className="ds-input w-full px-3 py-2 text-sm"
            >
              <option value="PP">PP (Polipropilena)</option>
              <option value="HDPE">HDPE</option>
              <option value="PE">PE / LDPE</option>
              <option value="Campuran">Campuran Terpilah</option>
            </select>
          </div>

          <div>
            <label className="block font-ui text-xs font-medium text-[var(--text-secondary)] mb-1">
              Berat Bahan Masuk (kg) *
            </label>
            <input
              type="number"
              min={0.5}
              step="0.5"
              value={inputWeightKg}
              onChange={(e) => setInputWeightKg(e.target.value)}
              className="ds-input w-full px-3 py-2 text-sm font-mono tabular-nums"
              required
            />
          </div>

          <div>
            <label className="block font-ui text-xs font-medium text-[var(--text-secondary)] mb-1">
              Suhu Reaktor (°C) *
            </label>
            <input
              type="number"
              min={0}
              step="1"
              value={reactorTempC}
              onChange={(e) => setReactorTempC(e.target.value)}
              className="ds-input w-full px-3 py-2 text-sm font-mono tabular-nums"
              required
            />
          </div>

          <div>
            <label className="block font-ui text-xs font-medium text-[var(--text-secondary)] mb-1">
              Suhu Kondensor (°C) *
            </label>
            <input
              type="number"
              min={0}
              step="1"
              value={condenserTempC}
              onChange={(e) => setCondenserTempC(e.target.value)}
              className="ds-input w-full px-3 py-2 text-sm font-mono tabular-nums"
              required
            />
          </div>

          <div>
            <label className="block font-ui text-xs font-medium text-[var(--text-secondary)] mb-1">
              Suhu Tungku (°C) *
            </label>
            <input
              type="number"
              min={0}
              step="1"
              value={burnerTempC}
              onChange={(e) => setBurnerTempC(e.target.value)}
              className="ds-input w-full px-3 py-2 text-sm font-mono tabular-nums"
              required
            />
          </div>
        </div>

        {/* Separated Output Fields */}
        <div className="p-4 bg-[var(--bg)] border-[3px] border-[var(--border)] space-y-3">
          <p className="font-display text-xs uppercase tracking-wider text-[var(--text-primary)]">
            Hasil Produk Keluar (Dipisah Berdasarkan Kualitas)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="block font-display text-xs uppercase text-[var(--ok-text)] mb-1">
                Produk Bersih (Liter) *
              </label>
              <input
                type="number"
                min={0}
                step="0.1"
                value={cleanOutputLiters}
                onChange={(e) => setCleanOutputLiters(e.target.value)}
                className="ds-input w-full px-3 py-2 text-sm font-mono font-bold tabular-nums text-[var(--ok-text)] border-[var(--ok-border)]"
                required
              />
            </div>

            <div>
              <label className="block font-display text-xs uppercase text-[var(--warn-text)] mb-1">
                Produk Kotor / Keruh (Liter) *
              </label>
              <input
                type="number"
                min={0}
                step="0.1"
                value={dirtyOutputLiters}
                onChange={(e) => setDirtyOutputLiters(e.target.value)}
                className="ds-input w-full px-3 py-2 text-sm font-mono font-bold tabular-nums text-[var(--warn-text)] border-[var(--warn-border)]"
                required
              />
            </div>

            <div>
              <label className="block font-display text-xs uppercase text-[var(--err-text)] mb-1">
                Masak Ulang / Fraksi Berat (Liter) *
              </label>
              <input
                type="number"
                min={0}
                step="0.1"
                value={reprocessOutputLiters}
                onChange={(e) => setReprocessOutputLiters(e.target.value)}
                className="ds-input w-full px-3 py-2 text-sm font-mono font-bold tabular-nums text-[var(--err-text)] border-[var(--err-border)]"
                required
              />
            </div>

            <div>
              <label className="block font-display text-xs uppercase text-[var(--text-primary)] mb-1">
                Residu Arang Padat (kg) *
              </label>
              <input
                type="number"
                min={0}
                step="0.1"
                value={residueKg}
                onChange={(e) => setResidueKg(e.target.value)}
                className="ds-input w-full px-3 py-2 text-sm font-mono tabular-nums"
                required
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-end">
          <div className="lg:col-span-8">
            <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
              Catatan Kondisi Alat / Penanganan Lapangan (Opsional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={`Dicatat oleh ${operatorDisplayName} · misal: tekanan kondensor normal, fraksi kotor dialirkan ke filter 2`}
              className="ds-input w-full px-3 py-2 text-sm"
            />
          </div>
          <div className="lg:col-span-4">
            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 cprep-btn-primary text-sm font-bold cursor-pointer"
            >
              {saving ? 'Menyimpan Log...' : 'Simpan Log Pengecekan Alat'}
            </button>
          </div>
        </div>
      </form>

      {/* Inspection History Log Table */}
      <div className="cprep-card overflow-hidden">
        <div className="px-6 py-4 border-b-[3px] border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-bold uppercase text-[var(--text-primary)]">
              Riwayat Pengecekan Alat &amp; Pemisahan Produk
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Rekam suhu alat, berat bahan baku masuk, serta klasifikasi produk bersih, kotor, dan masak ulang.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={historyDeviceFilter}
              onChange={(e) => setHistoryDeviceFilter(e.target.value)}
              className="ds-input px-3 py-1.5 text-xs font-semibold"
            >
              <option value="all">Semua Unit Alat</option>
              {devices.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.deviceCode}
                </option>
              ))}
            </select>

            <select
              value={historyAlertFilter}
              onChange={(e) =>
                setHistoryAlertFilter(
                  e.target.value as 'all' | TemperatureAlertLevel,
                )
              }
              className="ds-input px-3 py-1.5 text-xs font-semibold"
            >
              <option value="all">Semua Status Suhu</option>
              <option value="normal">Normal</option>
              <option value="waspada">Waspada Suhu</option>
              <option value="kritis">Kritis</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="ds-table-head">
              <tr>
                <th className="px-5 py-3 font-semibold">Kode &amp; Unit</th>
                <th className="px-4 py-3 font-semibold text-right">Bahan Baku</th>
                <th className="px-4 py-3 font-semibold">Suhu (Reaktor / Kond. / Tungku)</th>
                <th className="px-4 py-3 font-semibold text-right">Produk Bersih</th>
                <th className="px-4 py-3 font-semibold text-right">Produk Kotor</th>
                <th className="px-4 py-3 font-semibold text-right">Masak Ulang</th>
                <th className="px-5 py-3 font-semibold">Pemeriksa &amp; Catatan</th>
              </tr>
            </thead>
            <tbody className="divide-y-[2px] divide-[var(--border)]">
              {filteredChecks.map((chk) => {
                const alertMeta = ALERT_BADGE[chk.alertLevel];
                const stMeta = MACHINE_STATUS_LABEL[chk.machineStatus];
                return (
                  <tr key={chk.id} className="hover:bg-[var(--surface-hover)] transition-colors">
                    <td className="px-5 py-3.5 align-top">
                      <span className="font-mono font-bold text-[var(--accent-text)] block">
                        {chk.checkCode}
                      </span>
                      <span className="font-semibold text-[var(--text-primary)] block mt-0.5">
                        {chk.deviceCode}
                        {chk.batchCode ? ` · ${chk.batchCode}` : ''}
                      </span>
                      <span className="font-mono text-[11px] text-[var(--text-muted)] block mt-0.5">
                        {new Date(chk.checkedAt).toLocaleString('id-ID')}
                      </span>
                    </td>

                    <td className="px-4 py-3.5 align-top text-right whitespace-nowrap">
                      <span className="font-mono font-bold text-[var(--text-primary)] tabular-nums block">
                        {chk.inputWeightKg} kg
                      </span>
                      <span className="text-[11px] font-mono text-[var(--text-muted)]">
                        {chk.materialType}
                      </span>
                    </td>

                    <td className="px-4 py-3.5 align-top">
                      <div className="flex flex-wrap items-center gap-1.5 font-mono tabular-nums text-[var(--text-primary)]">
                        <span className="font-bold">{chk.reactorTempC}°C</span>
                        <span className="text-[var(--text-muted)]">/ {chk.condenserTempC}°C</span>
                        <span className="text-[var(--text-muted)]">/ {chk.burnerTempC}°C</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        <span
                          className={`px-2 py-0.5 font-ui text-[11px] font-semibold uppercase tracking-wide ${alertMeta.cls}`}
                        >
                          {alertMeta.label}
                        </span>
                        <span
                          className={`px-2 py-0.5 font-ui text-[11px] font-semibold uppercase tracking-wide ${stMeta.cls}`}
                        >
                          {stMeta.label}
                        </span>
                      </div>
                    </td>

                    <td className="px-4 py-3.5 align-top text-right font-mono font-bold text-[var(--ok-text)] tabular-nums whitespace-nowrap">
                      {chk.cleanOutputLiters} L
                    </td>

                    <td className="px-4 py-3.5 align-top text-right font-mono font-bold text-[var(--warn-text)] tabular-nums whitespace-nowrap">
                      {chk.dirtyOutputLiters} L
                    </td>

                    <td className="px-4 py-3.5 align-top text-right font-mono font-bold text-[var(--err-text)] tabular-nums whitespace-nowrap">
                      {chk.reprocessOutputLiters} L
                      <span className="block font-normal text-[11px] text-[var(--text-muted)]">
                        Arang: {chk.residueKg} kg
                      </span>
                    </td>

                    <td className="px-5 py-3.5 align-top text-[var(--text-muted)]">
                      <span className="font-semibold text-[var(--text-primary)] block">
                        {chk.checkedBy} (
                        {chk.source === 'iot_sensor' ? 'Sensor IoT' : 'Inspeksi'})
                      </span>
                      {chk.notes && <p className="mt-0.5">{chk.notes}</p>}
                    </td>
                  </tr>
                );
              })}
              {filteredChecks.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-sm text-[var(--text-muted)]">
                    Belum ada log pengecekan alat pada filter ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
