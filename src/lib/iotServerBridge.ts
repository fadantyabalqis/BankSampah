import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { INITIAL_IOT_DEVICES } from '../data/bsbInitialData';
import type {
  EquipmentStatus,
  IoTConnectionMode,
  MaterialType,
  TemperatureAlertLevel,
} from '../types/bsb';
import { evaluateEquipmentAlert } from './validators';

export interface ServerBridgeDeviceEntry {
  deviceCode: string;
  deviceName: string;
  connectionMode: IoTConnectionMode;
  deviceToken: string;
  externalEndpointUrl?: string;
  updatedAt: string;
}

export interface ServerTelemetrySnapshot {
  eventId: string;
  deviceCode: string;
  reactorTempC: number;
  condenserTempC: number;
  burnerTempC: number;
  pressureBar?: number;
  machineStatus?: EquipmentStatus;
  materialType?: MaterialType;
  inputWeightKg?: number;
  cleanOutputLiters?: number;
  dirtyOutputLiters?: number;
  reprocessOutputLiters?: number;
  residueKg?: number;
  batchCode?: string;
  notes?: string;
  saveCheckLog: boolean;
  alertLevel: TemperatureAlertLevel;
  receivedAt: string;
  sourceLabel: string;
}

interface IoTBridgeFileState {
  devices: Record<string, ServerBridgeDeviceEntry>;
  latestByDevice: Record<string, ServerTelemetrySnapshot>;
  events: ServerTelemetrySnapshot[];
}

const STATE_FILE_PATH = path.join(os.tmpdir(), 'bsb-iot-bridge-v1.json');

declare global {
  var __bsbIotBridgeState: IoTBridgeFileState | undefined;
}

function buildInitialBridgeState(): IoTBridgeFileState {
  const devices: Record<string, ServerBridgeDeviceEntry> = {};
  for (const dev of INITIAL_IOT_DEVICES) {
    const code = dev.deviceCode.toUpperCase();
    devices[code] = {
      deviceCode: code,
      deviceName: dev.deviceName,
      connectionMode: dev.connectionMode,
      deviceToken: dev.deviceToken,
      externalEndpointUrl: dev.externalEndpointUrl,
      updatedAt: dev.lastHeartbeatAt,
    };
  }
  return {
    devices,
    latestByDevice: {},
    events: [],
  };
}

function loadBridgeState(): IoTBridgeFileState {
  if (globalThis.__bsbIotBridgeState) {
    return globalThis.__bsbIotBridgeState;
  }

  let loaded: IoTBridgeFileState | null = null;
  try {
    if (fs.existsSync(STATE_FILE_PATH)) {
      const raw = fs.readFileSync(STATE_FILE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<IoTBridgeFileState>;
      if (parsed && typeof parsed === 'object' && parsed.devices) {
        loaded = {
          devices: parsed.devices,
          latestByDevice: parsed.latestByDevice ?? {},
          events: Array.isArray(parsed.events) ? parsed.events.slice(0, 40) : [],
        };
      }
    }
  } catch {
    loaded = null;
  }

  const state = loaded ?? buildInitialBridgeState();
  // Ensure seeded defaults are always present if missing
  for (const dev of INITIAL_IOT_DEVICES) {
    const code = dev.deviceCode.toUpperCase();
    if (!state.devices[code]) {
      state.devices[code] = {
        deviceCode: code,
        deviceName: dev.deviceName,
        connectionMode: dev.connectionMode,
        deviceToken: dev.deviceToken,
        externalEndpointUrl: dev.externalEndpointUrl,
        updatedAt: dev.lastHeartbeatAt,
      };
    }
  }

  globalThis.__bsbIotBridgeState = state;
  return state;
}

function persistBridgeState(state: IoTBridgeFileState): void {
  globalThis.__bsbIotBridgeState = state;
  try {
    fs.writeFileSync(STATE_FILE_PATH, JSON.stringify(state), 'utf8');
  } catch {
    // Non-fatal in read-only or ephemeral environments; in-memory global remains active
  }
}

export function safeTokenMatches(expectedToken: string, providedToken: string): boolean {
  if (!expectedToken || !providedToken) return false;
  const expectedDigest = crypto.createHash('sha256').update(expectedToken).digest();
  const providedDigest = crypto.createHash('sha256').update(providedToken).digest();
  return crypto.timingSafeEqual(expectedDigest, providedDigest);
}

export function upsertBridgeDevices(
  entries: Array<{
    deviceCode: string;
    deviceName: string;
    connectionMode: IoTConnectionMode;
    deviceToken: string;
    externalEndpointUrl?: string;
  }>,
): void {
  const state = loadBridgeState();
  const nowIso = new Date().toISOString();
  for (const entry of entries) {
    const code = entry.deviceCode.trim().toUpperCase();
    if (!code || !entry.deviceToken || entry.deviceToken.length < 6) continue;
    state.devices[code] = {
      deviceCode: code,
      deviceName: entry.deviceName.trim(),
      connectionMode: entry.connectionMode,
      deviceToken: entry.deviceToken.trim(),
      externalEndpointUrl: entry.externalEndpointUrl?.trim() || undefined,
      updatedAt: nowIso,
    };
  }
  persistBridgeState(state);
}

export function getBridgeDeviceEntry(
  deviceCode: string,
): ServerBridgeDeviceEntry | undefined {
  const state = loadBridgeState();
  return state.devices[deviceCode.trim().toUpperCase()];
}

export function listSanitizedBridgeDevices(): Array<{
  deviceCode: string;
  deviceName: string;
  connectionMode: IoTConnectionMode;
  hasExternalEndpoint: boolean;
  updatedAt: string;
  lastTelemetryAt?: string;
}> {
  const state = loadBridgeState();
  return Object.values(state.devices).map((d) => ({
    deviceCode: d.deviceCode,
    deviceName: d.deviceName,
    connectionMode: d.connectionMode,
    hasExternalEndpoint: Boolean(d.externalEndpointUrl),
    updatedAt: d.updatedAt,
    lastTelemetryAt: state.latestByDevice[d.deviceCode]?.receivedAt,
  }));
}

export function recordBridgeTelemetry(
  input: {
    deviceCode: string;
    reactorTempC: number;
    condenserTempC: number;
    burnerTempC: number;
    pressureBar?: number;
    machineStatus?: EquipmentStatus;
    materialType?: MaterialType;
    inputWeightKg?: number;
    cleanOutputLiters?: number;
    dirtyOutputLiters?: number;
    reprocessOutputLiters?: number;
    residueKg?: number;
    batchCode?: string;
    notes?: string;
    saveCheckLog?: boolean;
  },
  sourceLabel: string,
): ServerTelemetrySnapshot {
  const state = loadBridgeState();
  const code = input.deviceCode.trim().toUpperCase();
  const nowIso = new Date().toISOString();
  const alertLevel = evaluateEquipmentAlert({
    reactorTempC: input.reactorTempC,
    condenserTempC: input.condenserTempC,
    burnerTempC: input.burnerTempC,
    machineStatus: input.machineStatus ?? 'pirolisis_aktif',
  });

  const snapshot: ServerTelemetrySnapshot = {
    eventId: `evt-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    deviceCode: code,
    reactorTempC: input.reactorTempC,
    condenserTempC: input.condenserTempC,
    burnerTempC: input.burnerTempC,
    pressureBar: input.pressureBar,
    machineStatus: input.machineStatus,
    materialType: input.materialType,
    inputWeightKg: input.inputWeightKg,
    cleanOutputLiters: input.cleanOutputLiters,
    dirtyOutputLiters: input.dirtyOutputLiters,
    reprocessOutputLiters: input.reprocessOutputLiters,
    residueKg: input.residueKg,
    batchCode: input.batchCode,
    notes: input.notes,
    saveCheckLog: Boolean(input.saveCheckLog || alertLevel !== 'normal'),
    alertLevel,
    receivedAt: nowIso,
    sourceLabel,
  };

  state.latestByDevice[code] = snapshot;
  state.events = [snapshot, ...state.events].slice(0, 40);
  persistBridgeState(state);
  return snapshot;
}

export function queryBridgeTelemetry(params: {
  deviceCode?: string;
  since?: string;
}): {
  latestByDevice: Record<string, ServerTelemetrySnapshot>;
  events: ServerTelemetrySnapshot[];
} {
  const state = loadBridgeState();
  const codeFilter = params.deviceCode?.trim().toUpperCase();
  const sinceIso = params.since?.trim();

  const latestByDevice: Record<string, ServerTelemetrySnapshot> = {};
  if (codeFilter) {
    if (state.latestByDevice[codeFilter]) {
      latestByDevice[codeFilter] = state.latestByDevice[codeFilter];
    }
  } else {
    Object.assign(latestByDevice, state.latestByDevice);
  }

  const events = state.events.filter((ev) => {
    if (codeFilter && ev.deviceCode !== codeFilter) return false;
    if (sinceIso && ev.receivedAt <= sinceIso) return false;
    return true;
  });

  return { latestByDevice, events };
}
