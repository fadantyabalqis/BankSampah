'use client';

import writeXlsxFile, {
  type Cell,
  type FileContent,
  type Row,
  type Sheet,
  type SheetOptions,
} from 'write-excel-file/browser';
import { PAYMENT_METHOD_LABEL } from '../data/bsbInitialData';
import type {
  FinancialLedgerEntry,
  Order,
  ProductionBatch,
  VisitBooking,
} from '../types/bsb';
import { escapeCsvCell, getDateISO } from './validators';

export interface LedgerExportInput {
  ledger: FinancialLedgerEntry[];
  orders: Order[];
  batches: ProductionBatch[];
  visits: VisitBooking[];
  recorderName: string;
}

const CURRENCY_FORMAT = '"Rp "#,##0';
const BORDER_COLOR = '#B7E6EC';
const HEADER_BG = '#076E78';
const SUBHEADER_BG = '#DCF3F6';
const ZEBRA_BG = '#F4FBFC';
const TEXT_DARK = '#0C3A3F';
const TEXT_MUTED = '#3F6C70';
const INCOME_COLOR = '#0C6B3B';
const EXPENSE_COLOR = '#991B1B';

function titleBannerRow(title: string, colSpan: number): Row {
  const row: Row = [
    {
      value: title,
      type: String,
      fontWeight: 'bold',
      fontSize: 13,
      textColor: '#FFFFFF',
      backgroundColor: HEADER_BG,
      alignVertical: 'center',
      height: 26,
      columnSpan: colSpan,
    },
  ];
  for (let i = 1; i < colSpan; i += 1) {
    row.push(null);
  }
  return row;
}

function subtitleBannerRow(subtitle: string, colSpan: number): Row {
  const row: Row = [
    {
      value: subtitle,
      type: String,
      fontSize: 10,
      textColor: TEXT_DARK,
      backgroundColor: SUBHEADER_BG,
      alignVertical: 'center',
      height: 20,
      bottomBorderColor: HEADER_BG,
      bottomBorderStyle: 'thin',
      columnSpan: colSpan,
    },
  ];
  for (let i = 1; i < colSpan; i += 1) {
    row.push(null);
  }
  return row;
}

function headerCell(label: string, align: 'left' | 'center' | 'right' = 'left'): Cell {
  return {
    value: label,
    type: String,
    fontWeight: 'bold',
    fontSize: 10,
    textColor: TEXT_DARK,
    backgroundColor: SUBHEADER_BG,
    align,
    alignVertical: 'center',
    height: 22,
    borderColor: BORDER_COLOR,
    borderStyle: 'thin',
    bottomBorderColor: HEADER_BG,
    bottomBorderStyle: 'medium',
  };
}

function dataTextCell(
  value: string,
  options?: {
    align?: 'left' | 'center' | 'right';
    bg?: string;
    bold?: boolean;
    color?: string;
    wrap?: boolean;
  },
): Cell {
  return {
    value,
    type: String,
    align: options?.align ?? 'left',
    alignVertical: 'center',
    backgroundColor: options?.bg,
    fontWeight: options?.bold ? 'bold' : undefined,
    textColor: options?.color ?? TEXT_DARK,
    wrap: options?.wrap ?? false,
    borderColor: BORDER_COLOR,
    borderStyle: 'thin',
  };
}

function dataNumberCell(
  value: number,
  options?: {
    format?: string;
    bg?: string;
    bold?: boolean;
    color?: string;
    align?: 'left' | 'center' | 'right';
  },
): Cell {
  return {
    value,
    type: Number,
    format: options?.format ?? '#,##0',
    align: options?.align ?? 'right',
    alignVertical: 'center',
    backgroundColor: options?.bg,
    fontWeight: options?.bold ? 'bold' : undefined,
    textColor: options?.color ?? TEXT_DARK,
    borderColor: BORDER_COLOR,
    borderStyle: 'thin',
  };
}

function buildRingkasanSheet(input: LedgerExportInput, today: string): Sheet<FileContent> {
  const totalIncome = input.ledger
    .filter((e) => e.type === 'pemasukan')
    .reduce((s, e) => s + e.amount, 0);
  const totalExpense = input.ledger
    .filter((e) => e.type === 'pengeluaran')
    .reduce((s, e) => s + e.amount, 0);
  const balance = totalIncome - totalExpense;
  const completedOrders = input.orders.filter((o) => o.status === 'selesai').length;
  const confirmedOrdersRp = input.orders
    .filter((o) => o.status !== 'dibatalkan' && o.paymentStatus === 'terkonfirmasi')
    .reduce((s, o) => s + o.totalAmount, 0);
  const totalPetasolLiters = input.batches.reduce(
    (s, b) => s + b.outputPetasolLiters,
    0,
  );
  const totalInputPlasticKg = input.batches.reduce(
    (s, b) => s + b.inputWeightKg,
    0,
  );

  const data: Row[] = [
    titleBannerRow('BANK SAMPAH BANJARNEGARA (BSB KASILIB) — LAPORAN KEUANGAN & OPERASIONAL', 4),
    subtitleBannerRow(
      `Workshop Desa Kasilib, Kec. Wanadadi, Kab. Banjarnegara | Dicetak: ${today} | Petugas: ${input.recorderName}`,
      4,
    ),
    [],
    [
      headerCell('No', 'center'),
      headerCell('Indikator Laporan Keuangan & Operasional'),
      headerCell('Nilai / Jumlah', 'right'),
      headerCell('Keterangan'),
    ],
    [
      dataNumberCell(1, { align: 'center' }),
      dataTextCell('Total Pemasukan Buku Kas', { bold: true }),
      dataNumberCell(totalIncome, {
        format: CURRENCY_FORMAT,
        bold: true,
        color: INCOME_COLOR,
      }),
      dataTextCell(
        `${input.ledger.filter((e) => e.type === 'pemasukan').length} transaksi masuk`,
        { color: TEXT_MUTED },
      ),
    ],
    [
      dataNumberCell(2, { align: 'center', bg: ZEBRA_BG }),
      dataTextCell('Total Pengeluaran Buku Kas', { bold: true, bg: ZEBRA_BG }),
      dataNumberCell(totalExpense, {
        format: CURRENCY_FORMAT,
        bold: true,
        color: EXPENSE_COLOR,
        bg: ZEBRA_BG,
      }),
      dataTextCell(
        `${input.ledger.filter((e) => e.type === 'pengeluaran').length} transaksi keluar`,
        { color: TEXT_MUTED, bg: ZEBRA_BG },
      ),
    ],
    [
      dataNumberCell(3, { align: 'center' }),
      dataTextCell('Saldo Kas Berjalan BSB', { bold: true }),
      dataNumberCell(balance, {
        format: CURRENCY_FORMAT,
        bold: true,
        color: balance >= 0 ? INCOME_COLOR : EXPENSE_COLOR,
        bg: SUBHEADER_BG,
      }),
      dataTextCell('Selisih pemasukan dikurangi pengeluaran', { color: TEXT_MUTED }),
    ],
    [
      dataNumberCell(4, { align: 'center', bg: ZEBRA_BG }),
      dataTextCell('Total Pesanan Produk Masuk', { bg: ZEBRA_BG }),
      dataNumberCell(input.orders.length, { bg: ZEBRA_BG }),
      dataTextCell(`${completedOrders} pesanan selesai`, {
        color: TEXT_MUTED,
        bg: ZEBRA_BG,
      }),
    ],
    [
      dataNumberCell(5, { align: 'center' }),
      dataTextCell('Nilai Pesanan Terkonfirmasi Lunas'),
      dataNumberCell(confirmedOrdersRp, { format: CURRENCY_FORMAT }),
      dataTextCell('Total nominal pesanan produk berstatus lunas', { color: TEXT_MUTED }),
    ],
    [
      dataNumberCell(6, { align: 'center', bg: ZEBRA_BG }),
      dataTextCell('Batch Produksi FASPOL Tercatat', { bg: ZEBRA_BG }),
      dataNumberCell(input.batches.length, { bg: ZEBRA_BG }),
      dataTextCell(`${totalInputPlasticKg.toLocaleString('id-ID')} kg bahan baku diolah`, {
        color: TEXT_MUTED,
        bg: ZEBRA_BG,
      }),
    ],
    [
      dataNumberCell(7, { align: 'center' }),
      dataTextCell('Total Output Petasol Tercatat'),
      dataNumberCell(totalPetasolLiters, { format: '#,##0" L"' }),
      dataTextCell('Akumulasi produksi batch FASPOL aktif', { color: TEXT_MUTED }),
    ],
    [
      dataNumberCell(8, { align: 'center', bg: ZEBRA_BG }),
      dataTextCell('Booking Kunjungan Edukasi', { bg: ZEBRA_BG }),
      dataNumberCell(input.visits.length, { bg: ZEBRA_BG }),
      dataTextCell(
        `${input.visits.filter((v) => v.status === 'disetujui' || v.status === 'selesai').length} kunjungan disetujui/selesai`,
        { color: TEXT_MUTED, bg: ZEBRA_BG },
      ),
    ],
  ];

  const columns: NonNullable<SheetOptions<FileContent>['columns']> = [
    { width: 6 },
    { width: 38 },
    { width: 22 },
    { width: 42 },
  ];

  return {
    sheet: 'Ringkasan Laporan',
    data,
    columns,
    orientation: 'landscape',
    stickyRowsCount: 4,
  };
}

function buildBukuKasSheet(input: LedgerExportInput, today: string): Sheet<FileContent> {
  const totalIncome = input.ledger
    .filter((e) => e.type === 'pemasukan')
    .reduce((s, e) => s + e.amount, 0);
  const totalExpense = input.ledger
    .filter((e) => e.type === 'pengeluaran')
    .reduce((s, e) => s + e.amount, 0);
  const balance = totalIncome - totalExpense;

  const data: Row[] = [
    titleBannerRow('BUKU KAS PEMASUKAN & PENGELUARAN — BANK SAMPAH BANJARNEGARA', 9),
    subtitleBannerRow(
      `Periode s.d. ${today} | Petugas Ekspor: ${input.recorderName} | Total: ${input.ledger.length} Transaksi`,
      9,
    ),
    [],
    [
      headerCell('No', 'center'),
      headerCell('Tanggal', 'center'),
      headerCell('Jenis', 'center'),
      headerCell('Kategori'),
      headerCell('Keterangan Transaksi'),
      headerCell('Kode Referensi', 'center'),
      headerCell('Pemasukan (Rp)', 'right'),
      headerCell('Pengeluaran (Rp)', 'right'),
      headerCell('Dicatat Oleh'),
    ],
  ];

  input.ledger.forEach((entry, idx) => {
    const bg = idx % 2 === 1 ? ZEBRA_BG : undefined;
    const isIncome = entry.type === 'pemasukan';
    data.push([
      dataNumberCell(idx + 1, { align: 'center', bg }),
      dataTextCell(entry.entryDate, { align: 'center', bg }),
      dataTextCell(isIncome ? 'Pemasukan' : 'Pengeluaran', {
        align: 'center',
        bg,
        bold: true,
        color: isIncome ? INCOME_COLOR : EXPENSE_COLOR,
      }),
      dataTextCell(entry.category, { bg, bold: true }),
      dataTextCell(entry.description, { bg, wrap: true }),
      dataTextCell(entry.referenceCode || '-', { align: 'center', bg, color: TEXT_MUTED }),
      dataNumberCell(isIncome ? entry.amount : 0, {
        format: CURRENCY_FORMAT,
        bg,
        color: isIncome ? INCOME_COLOR : TEXT_MUTED,
        bold: isIncome,
      }),
      dataNumberCell(!isIncome ? entry.amount : 0, {
        format: CURRENCY_FORMAT,
        bg,
        color: !isIncome ? EXPENSE_COLOR : TEXT_MUTED,
        bold: !isIncome,
      }),
      dataTextCell(entry.recordedBy, { bg }),
    ]);
  });

  data.push([
    {
      value: 'TOTAL MUTASI BUKU KAS',
      type: String,
      fontWeight: 'bold',
      textColor: TEXT_DARK,
      backgroundColor: SUBHEADER_BG,
      align: 'right',
      alignVertical: 'center',
      borderColor: HEADER_BG,
      borderStyle: 'thin',
      columnSpan: 6,
      height: 22,
    },
    null,
    null,
    null,
    null,
    null,
    dataNumberCell(totalIncome, {
      format: CURRENCY_FORMAT,
      bg: SUBHEADER_BG,
      bold: true,
      color: INCOME_COLOR,
    }),
    dataNumberCell(totalExpense, {
      format: CURRENCY_FORMAT,
      bg: SUBHEADER_BG,
      bold: true,
      color: EXPENSE_COLOR,
    }),
    dataTextCell('', { bg: SUBHEADER_BG }),
  ]);

  data.push([
    {
      value: 'SALDO KAS BERJALAN (PEMASUKAN - PENGELUARAN)',
      type: String,
      fontWeight: 'bold',
      textColor: TEXT_DARK,
      backgroundColor: '#E6F9EE',
      align: 'right',
      alignVertical: 'center',
      borderColor: HEADER_BG,
      borderStyle: 'thin',
      columnSpan: 6,
      height: 22,
    },
    null,
    null,
    null,
    null,
    null,
    {
      value: balance,
      type: Number,
      format: CURRENCY_FORMAT,
      fontWeight: 'bold',
      textColor: balance >= 0 ? INCOME_COLOR : EXPENSE_COLOR,
      backgroundColor: '#E6F9EE',
      align: 'right',
      alignVertical: 'center',
      borderColor: HEADER_BG,
      borderStyle: 'thin',
      columnSpan: 2,
    },
    null,
    dataTextCell(today, { align: 'center', bg: '#E6F9EE', color: TEXT_MUTED }),
  ]);

  const columns: NonNullable<SheetOptions<FileContent>['columns']> = [
    { width: 6 },
    { width: 13 },
    { width: 14 },
    { width: 26 },
    { width: 46 },
    { width: 18 },
    { width: 18 },
    { width: 18 },
    { width: 22 },
  ];

  return {
    sheet: 'Buku Kas BSB',
    data,
    columns,
    orientation: 'landscape',
    stickyRowsCount: 4,
  };
}

function buildOrdersAndProductionSheet(
  input: LedgerExportInput,
  today: string,
): Sheet<FileContent> {
  const data: Row[] = [
    titleBannerRow('REKAP PESANAN PRODUK & BATCH PRODUKSI FASPOL — BSB KASILIB', 8),
    subtitleBannerRow(`Tanggal Ekspor: ${today} | Petugas: ${input.recorderName}`, 8),
    [],
    [
      headerCell('No', 'center'),
      headerCell('Kode Pesanan', 'center'),
      headerCell('Pembeli'),
      headerCell('Rincian Item Produk'),
      headerCell('Metode Bayar', 'center'),
      headerCell('Status Bayar', 'center'),
      headerCell('Status Pesanan', 'center'),
      headerCell('Total Nominal (Rp)', 'right'),
    ],
  ];

  input.orders.forEach((ord, idx) => {
    const bg = idx % 2 === 1 ? ZEBRA_BG : undefined;
    data.push([
      dataNumberCell(idx + 1, { align: 'center', bg }),
      dataTextCell(ord.orderCode, { align: 'center', bg, bold: true }),
      dataTextCell(ord.buyerName, { bg }),
      dataTextCell(
        ord.items.map((i) => `${i.productName} (${i.quantity} ${i.unit})`).join(', '),
        { bg, wrap: true },
      ),
      dataTextCell(PAYMENT_METHOD_LABEL[ord.paymentMethod ?? 'cod'], {
        align: 'center',
        bg,
      }),
      dataTextCell(ord.paymentStatus ?? 'menunggu_verifikasi', {
        align: 'center',
        bg,
      }),
      dataTextCell(ord.status, { align: 'center', bg }),
      dataNumberCell(ord.totalAmount, { format: CURRENCY_FORMAT, bg, bold: true }),
    ]);
  });

  data.push([]);
  data.push([]);
  data.push([
    headerCell('No', 'center'),
    headerCell('Kode Batch', 'center'),
    headerCell('Fraksi Plastik', 'center'),
    headerCell('Input Bahan Baku (kg)', 'right'),
    headerCell('Output Petasol (L)', 'right'),
    headerCell('Residu (kg)', 'right'),
    headerCell('Operator'),
    headerCell('Catatan Produksi'),
  ]);

  input.batches.forEach((bat, idx) => {
    const bg = idx % 2 === 1 ? ZEBRA_BG : undefined;
    data.push([
      dataNumberCell(idx + 1, { align: 'center', bg }),
      dataTextCell(bat.batchCode, { align: 'center', bg, bold: true }),
      dataTextCell(bat.materialType, { align: 'center', bg }),
      dataNumberCell(bat.inputWeightKg, { format: '#,##0.0', bg }),
      dataNumberCell(bat.outputPetasolLiters, {
        format: '#,##0.0',
        bg,
        bold: true,
        color: INCOME_COLOR,
      }),
      dataNumberCell(bat.outputResidueKg, { format: '#,##0.0', bg }),
      dataTextCell(bat.operatorName, { bg }),
      dataTextCell(bat.notes || '-', { bg, wrap: true }),
    ]);
  });

  const columns: NonNullable<SheetOptions<FileContent>['columns']> = [
    { width: 6 },
    { width: 18 },
    { width: 24 },
    { width: 38 },
    { width: 18 },
    { width: 18 },
    { width: 16 },
    { width: 22 },
  ];

  return {
    sheet: 'Pesanan & Produksi',
    data,
    columns,
    orientation: 'landscape',
  };
}

export async function exportAdminLedgerToExcel(
  input: LedgerExportInput,
): Promise<void> {
  const today = getDateISO(0);
  const sheets = [
    buildRingkasanSheet(input, today),
    buildBukuKasSheet(input, today),
    buildOrdersAndProductionSheet(input, today),
  ];
  await writeXlsxFile(sheets, {
    fontFamily: 'Calibri',
    fontSize: 10,
  }).toFile(`template-laporan-keuangan-bsb-${today}.xlsx`);
}

export function exportAdminLedgerToCleanCsv(input: LedgerExportInput): void {
  const today = getDateISO(0);
  const totalIncome = input.ledger
    .filter((e) => e.type === 'pemasukan')
    .reduce((s, e) => s + e.amount, 0);
  const totalExpense = input.ledger
    .filter((e) => e.type === 'pengeluaran')
    .reduce((s, e) => s + e.amount, 0);
  const runningBalance = totalIncome - totalExpense;

  const lines: string[] = [
    ['BANK SAMPAH BANJARNEGARA (BSB KASILIB)'].map(escapeCsvCell).join(','),
    ['LAPORAN BUKU KAS & OPERASIONAL', `Tanggal: ${today}`, `Petugas: ${input.recorderName}`]
      .map(escapeCsvCell)
      .join(','),
    '',
    [
      'No',
      'Tanggal',
      'Jenis',
      'Kategori',
      'Keterangan',
      'Kode Referensi',
      'Pemasukan (Rp)',
      'Pengeluaran (Rp)',
      'Dicatat Oleh',
    ]
      .map(escapeCsvCell)
      .join(','),
  ];

  input.ledger.forEach((entry, index) => {
    const isIncome = entry.type === 'pemasukan';
    lines.push(
      [
        index + 1,
        entry.entryDate,
        isIncome ? 'Pemasukan' : 'Pengeluaran',
        entry.category,
        entry.description,
        entry.referenceCode ?? '-',
        isIncome ? entry.amount : 0,
        !isIncome ? entry.amount : 0,
        entry.recordedBy,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  });

  lines.push(
    [
      '',
      '',
      '',
      '',
      'TOTAL MUTASI',
      '',
      totalIncome,
      totalExpense,
      '',
    ]
      .map(escapeCsvCell)
      .join(','),
  );
  lines.push('');
  lines.push(['REKAP RINGKASAN OPERASIONAL BSB'].map(escapeCsvCell).join(','));
  lines.push(['Total Pemasukan (Rp)', totalIncome].map(escapeCsvCell).join(','));
  lines.push(['Total Pengeluaran (Rp)', totalExpense].map(escapeCsvCell).join(','));
  lines.push(['Saldo Kas Berjalan (Rp)', runningBalance].map(escapeCsvCell).join(','));
  lines.push(['Jumlah Pesanan Masuk', input.orders.length].map(escapeCsvCell).join(','));
  lines.push(['Jumlah Batch Produksi', input.batches.length].map(escapeCsvCell).join(','));
  lines.push(['Jumlah Booking Kunjungan', input.visits.length].map(escapeCsvCell).join(','));

  const csvContent = `\uFEFF${lines.join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `laporan-keuangan-bsb-${today}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
