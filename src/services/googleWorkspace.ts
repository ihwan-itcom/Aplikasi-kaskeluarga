import { CATEGORY_MAP, EXPENSE_CATEGORIES } from '../constants/finance';
import type {
  BillReminder,
  BudgetMap,
  DriveBackupFile,
  EWalletAccount,
  FamilyMember,
  SpreadsheetOption,
  Transaction,
} from '../types/finance';
import { getCurrentMonthKey, getMonthKey } from '../utils/format';

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';
const SHEETS_API = 'https://sheets.googleapis.com/v4';
const BACKUP_FOLDER_NAME = 'KasKeluarga Backups';

export class GoogleWorkspaceError extends Error {
  status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.name = 'GoogleWorkspaceError';
    this.status = status;
  }
}

export function safeGoogleHttpsUrl(rawUrl: string | undefined): string | undefined {
  if (!rawUrl) return undefined;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return undefined;
    if (
      parsed.hostname === 'drive.google.com' ||
      parsed.hostname === 'docs.google.com'
    ) {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match?.[1]) return match[1];
  if (/^[a-zA-Z0-9-_]{15,120}$/.test(trimmed)) return trimmed;
  return null;
}

async function googleFetchJson<T>(
  url: string,
  accessToken: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);
  const res = await fetch(url, { ...init, headers });

  if (!res.ok) {
    let errMsg = `Permintaan Google API gagal (kode ${res.status}).`;
    try {
      const errBody = await res.json();
      if (errBody?.error?.message) {
        errMsg = String(errBody.error.message);
      }
    } catch {
      // Ignore parse error
    }
    if (res.status === 401) {
      errMsg = 'Sesi login Google Anda telah berakhir. Silakan masuk ulang dengan Google.';
    }
    throw new GoogleWorkspaceError(errMsg, res.status);
  }

  if (res.status === 204) {
    return {} as T;
  }
  return (await res.json()) as T;
}

// ---------- GOOGLE DRIVE BACKUP ----------

export async function findOrCreateBackupFolder(accessToken: string): Promise<string> {
  const query = encodeURIComponent(
    `name = '${BACKUP_FOLDER_NAME}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
  );
  const search = await googleFetchJson<{ files?: Array<{ id: string }> }>(
    `${DRIVE_API}/files?q=${query}&fields=files(id,name)&pageSize=5`,
    accessToken,
  );
  if (search.files && search.files.length > 0) {
    return search.files[0].id;
  }

  const created = await googleFetchJson<{ id: string }>(
    `${DRIVE_API}/files?fields=id`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: BACKUP_FOLDER_NAME,
        mimeType: 'application/vnd.google-apps.folder',
      }),
    },
  );
  return created.id;
}

export async function listDriveBackups(accessToken: string): Promise<DriveBackupFile[]> {
  const query = encodeURIComponent(
    `(name contains 'kaskeluarga' or appProperties has { key='app' and value='kaskeluarga' }) and mimeType != 'application/vnd.google-apps.folder' and trashed = false`,
  );
  const res = await googleFetchJson<{
    files?: Array<{
      id: string;
      name: string;
      modifiedTime?: string;
      size?: string;
      webViewLink?: string;
    }>;
  }>(
    `${DRIVE_API}/files?q=${query}&orderBy=modifiedTime desc&pageSize=20&fields=files(id,name,modifiedTime,size,webViewLink)`,
    accessToken,
  );

  return (res.files ?? []).map((f) => ({
    id: f.id,
    name: f.name,
    modifiedTime: f.modifiedTime ?? new Date().toISOString(),
    sizeBytes: f.size ? Number(f.size) : undefined,
    webViewLink: safeGoogleHttpsUrl(f.webViewLink),
  }));
}

export async function uploadDriveBackup(
  accessToken: string,
  jsonContent: string,
  fileName: string,
  existingFileId?: string,
): Promise<DriveBackupFile> {
  const boundary = `kaskeluarga_${Date.now()}`;
  const metadata: Record<string, unknown> = {
    name: fileName,
    mimeType: 'application/json',
    description: 'Cadangan data keuangan keluarga KasKeluarga (JSON)',
    appProperties: {
      app: 'kaskeluarga',
      type: 'backup-json',
    },
  };

  if (!existingFileId) {
    const folderId = await findOrCreateBackupFolder(accessToken);
    metadata.parents = [folderId];
  }

  const multipartBody =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${jsonContent}\r\n` +
    `--${boundary}--`;

  const endpoint = existingFileId
    ? `${DRIVE_UPLOAD_API}/files/${encodeURIComponent(existingFileId)}?uploadType=multipart&fields=id,name,modifiedTime,size,webViewLink`
    : `${DRIVE_UPLOAD_API}/files?uploadType=multipart&fields=id,name,modifiedTime,size,webViewLink`;

  const uploaded = await googleFetchJson<{
    id: string;
    name: string;
    modifiedTime?: string;
    size?: string;
    webViewLink?: string;
  }>(endpoint, accessToken, {
    method: existingFileId ? 'PATCH' : 'POST',
    headers: {
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body: multipartBody,
  });

  return {
    id: uploaded.id,
    name: uploaded.name,
    modifiedTime: uploaded.modifiedTime ?? new Date().toISOString(),
    sizeBytes: uploaded.size ? Number(uploaded.size) : undefined,
    webViewLink: safeGoogleHttpsUrl(uploaded.webViewLink),
  };
}

export async function downloadDriveBackup(
  accessToken: string,
  fileId: string,
): Promise<string> {
  const res = await fetch(
    `${DRIVE_API}/files/${encodeURIComponent(fileId)}?alt=media`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );
  if (!res.ok) {
    if (res.status === 401) {
      throw new GoogleWorkspaceError(
        'Sesi login Google berakhir. Silakan masuk ulang dengan Google.',
        401,
      );
    }
    throw new GoogleWorkspaceError(
      `Gagal mengunduh file cadangan dari Google Drive (kode ${res.status}).`,
      res.status,
    );
  }
  return await res.text();
}

export async function deleteDriveBackup(
  accessToken: string,
  fileId: string,
): Promise<void> {
  await googleFetchJson(
    `${DRIVE_API}/files/${encodeURIComponent(fileId)}`,
    accessToken,
    { method: 'DELETE' },
  );
}

// ---------- GOOGLE SHEETS BACKUP & AUTO-REPORTING ----------

const SHEET_TABS = {
  TRANSACTIONS: 'Transaksi',
  MONTHLY_SUMMARY: 'Ringkasan Bulanan',
  BUDGETS: 'Anggaran',
  WALLETS_BILLS: 'E-Wallet & Tagihan',
} as const;

interface SpreadsheetMetadataResponse {
  spreadsheetId: string;
  spreadsheetUrl?: string;
  properties?: { title?: string };
  sheets?: Array<{
    properties?: { sheetId?: number; title?: string };
  }>;
}

function quoteSheetTitle(title: string): string {
  return `'${title.replace(/'/g, "''")}'`;
}

export async function listUserSpreadsheets(
  accessToken: string,
): Promise<SpreadsheetOption[]> {
  const query = encodeURIComponent(
    `mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false`,
  );
  const res = await googleFetchJson<{
    files?: Array<{
      id: string;
      name: string;
      modifiedTime?: string;
      webViewLink?: string;
    }>;
  }>(
    `${DRIVE_API}/files?q=${query}&orderBy=modifiedTime desc&pageSize=20&fields=files(id,name,modifiedTime,webViewLink)`,
    accessToken,
  );

  return (res.files ?? []).map((f) => ({
    id: f.id,
    name: f.name,
    modifiedTime: f.modifiedTime,
    webViewLink: safeGoogleHttpsUrl(f.webViewLink),
  }));
}

export async function fetchSpreadsheetMetadata(
  accessToken: string,
  spreadsheetId: string,
): Promise<{
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  sheetTitles: string[];
}> {
  const meta = await googleFetchJson<SpreadsheetMetadataResponse>(
    `${SHEETS_API}/spreadsheets/${encodeURIComponent(
      spreadsheetId,
    )}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title)`,
    accessToken,
  );

  return {
    spreadsheetId: meta.spreadsheetId,
    title: meta.properties?.title || 'Laporan KasKeluarga',
    spreadsheetUrl:
      safeGoogleHttpsUrl(meta.spreadsheetUrl) ||
      `https://docs.google.com/spreadsheets/d/${encodeURIComponent(meta.spreadsheetId)}`,
    sheetTitles: (meta.sheets ?? [])
      .map((s) => s.properties?.title)
      .filter((t): t is string => Boolean(t)),
  };
}

export async function createKasKeluargaSpreadsheet(
  accessToken: string,
  title = 'Laporan Keuangan KasKeluarga',
): Promise<{
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
}> {
  const created = await googleFetchJson<SpreadsheetMetadataResponse>(
    `${SHEETS_API}/spreadsheets`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        properties: {
          title,
          locale: 'id_ID',
        },
        sheets: [
          { properties: { title: SHEET_TABS.TRANSACTIONS } },
          { properties: { title: SHEET_TABS.MONTHLY_SUMMARY } },
          { properties: { title: SHEET_TABS.BUDGETS } },
          { properties: { title: SHEET_TABS.WALLETS_BILLS } },
        ],
      }),
    },
  );

  return {
    spreadsheetId: created.spreadsheetId,
    title: created.properties?.title || title,
    spreadsheetUrl:
      safeGoogleHttpsUrl(created.spreadsheetUrl) ||
      `https://docs.google.com/spreadsheets/d/${encodeURIComponent(created.spreadsheetId)}`,
  };
}

async function ensureRequiredTabs(
  accessToken: string,
  spreadsheetId: string,
  requiredTitles: string[],
): Promise<Record<string, string>> {
  const meta = await fetchSpreadsheetMetadata(accessToken, spreadsheetId);
  const resolved: Record<string, string> = {};
  const missing: string[] = [];

  for (const desired of requiredTitles) {
    const existing = meta.sheetTitles.find(
      (actual) => actual.trim().toLowerCase() === desired.trim().toLowerCase(),
    );
    if (existing) {
      resolved[desired] = existing;
    } else {
      missing.push(desired);
      resolved[desired] = desired;
    }
  }

  if (missing.length > 0) {
    await googleFetchJson(
      `${SHEETS_API}/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requests: missing.map((title) => ({
            addSheet: { properties: { title } },
          })),
        }),
      },
    );
  }

  return resolved;
}

function buildTransactionRow(
  tx: Transaction,
  members: FamilyMember[],
  ewallets: EWalletAccount[],
): (string | number)[] {
  const catLabel = CATEGORY_MAP[tx.category]?.label ?? tx.category;
  const memberName =
    members.find((m) => m.id === tx.memberId)?.name ?? tx.memberId;
  const walletLabel = tx.ewalletId
    ? ewallets.find((w) => w.id === tx.ewalletId)?.label ?? '-'
    : '-';

  return [
    tx.id,
    tx.date,
    tx.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
    catLabel,
    tx.amount,
    memberName,
    tx.scope === 'bersama' ? 'Kas Bersama' : 'Pribadi',
    tx.paymentMethod,
    walletLabel,
    tx.source ?? 'manual',
    tx.note || '-',
    tx.createdAt,
  ];
}

const TRANSACTION_HEADERS = [
  'ID Transaksi',
  'Tanggal',
  'Jenis',
  'Kategori',
  'Nominal (IDR)',
  'Anggota Keluarga',
  'Jenis Kas',
  'Metode Bayar',
  'E-Wallet',
  'Sumber Input',
  'Catatan',
  'Waktu Dibuat',
];

export async function syncFullReportToSpreadsheet(
  accessToken: string,
  spreadsheetId: string,
  payload: {
    transactions: Transaction[];
    budgets: BudgetMap;
    members: FamilyMember[];
    bills: BillReminder[];
    ewallets: EWalletAccount[];
  },
): Promise<{ spreadsheetUrl: string; title: string }> {
  const meta = await fetchSpreadsheetMetadata(accessToken, spreadsheetId);
  const tabMap = await ensureRequiredTabs(accessToken, spreadsheetId, [
    SHEET_TABS.TRANSACTIONS,
    SHEET_TABS.MONTHLY_SUMMARY,
    SHEET_TABS.BUDGETS,
    SHEET_TABS.WALLETS_BILLS,
  ]);

  const txTab = tabMap[SHEET_TABS.TRANSACTIONS];
  const summaryTab = tabMap[SHEET_TABS.MONTHLY_SUMMARY];
  const budgetTab = tabMap[SHEET_TABS.BUDGETS];
  const wbTab = tabMap[SHEET_TABS.WALLETS_BILLS];

  // Clear previous ranges cleanly before writing fresh report data
  await googleFetchJson(
    `${SHEETS_API}/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchClear`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ranges: [
          `${quoteSheetTitle(txTab)}!A:Z`,
          `${quoteSheetTitle(summaryTab)}!A:Z`,
          `${quoteSheetTitle(budgetTab)}!A:Z`,
          `${quoteSheetTitle(wbTab)}!A:Z`,
        ],
      }),
    },
  );

  // 1. Transaksi sheet rows (sorted newest first)
  const sortedTx = [...payload.transactions].sort((a, b) =>
    b.date.localeCompare(a.date),
  );
  const txValues: (string | number)[][] = [
    TRANSACTION_HEADERS,
    ...sortedTx.map((tx) =>
      buildTransactionRow(tx, payload.members, payload.ewallets),
    ),
  ];

  // 2. Ringkasan Bulanan sheet rows
  const monthStats = new Map<string, { income: number; expense: number; count: number }>();
  for (const tx of payload.transactions) {
    const mk = getMonthKey(tx.date);
    const cur = monthStats.get(mk) ?? { income: 0, expense: 0, count: 0 };
    if (tx.type === 'income') cur.income += tx.amount;
    else cur.expense += tx.amount;
    cur.count += 1;
    monthStats.set(mk, cur);
  }
  const sortedMonths = Array.from(monthStats.keys()).sort((a, b) => b.localeCompare(a));
  const summaryValues: (string | number)[][] = [
    [
      'Bulan (YYYY-MM)',
      'Total Pemasukan (IDR)',
      'Total Pengeluaran (IDR)',
      'Saldo Bersih (IDR)',
      'Rasio Tabungan (%)',
      'Jumlah Transaksi',
    ],
    ...sortedMonths.map((m) => {
      const s = monthStats.get(m)!;
      const net = s.income - s.expense;
      const savingsPct = s.income > 0 ? Math.round((net / s.income) * 100) : 0;
      return [m, s.income, s.expense, net, savingsPct, s.count];
    }),
  ];

  // 3. Anggaran Bulan Berjalan sheet rows
  const currentMonth = getCurrentMonthKey();
  const spentByCat = payload.transactions
    .filter((t) => t.type === 'expense' && getMonthKey(t.date) === currentMonth)
    .reduce<Record<string, number>>((acc, t) => {
      acc[t.category] = (acc[t.category] ?? 0) + t.amount;
      return acc;
    }, {});

  const budgetValues: (string | number)[][] = [
    [
      `Laporan Anggaran (${currentMonth})`,
      'Batas Bulanan (IDR)',
      'Terpakai (IDR)',
      'Sisa (IDR)',
      'Pemakaian (%)',
      'Status',
    ],
    ...EXPENSE_CATEGORIES.map((cat) => {
      const limit = payload.budgets[cat.id] ?? 0;
      const spent = spentByCat[cat.id] ?? 0;
      const remaining = limit > 0 ? limit - spent : 0;
      const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
      const status =
        limit <= 0
          ? 'Belum Diatur'
          : pct >= 100
            ? 'Melewati Batas'
            : pct >= 80
              ? 'Mendekati Batas'
              : 'Aman';
      return [cat.label, limit, spent, remaining, pct, status];
    }),
  ];

  // 4. E-Wallet & Tagihan sheet rows
  const wbValues: (string | number)[][] = [
    ['DAFTAR E-WALLET KELUARGA'],
    ['Label Dompet', 'Penyedia', 'Nomor/ID', 'Pemilik', 'Jenis Kas', 'Saldo (IDR)', 'Terakhir Diperbarui'],
    ...payload.ewallets.map((w) => [
      w.label,
      w.provider,
      w.accountNumber || '-',
      payload.members.find((m) => m.id === w.ownerId)?.name ?? w.ownerId,
      w.scope === 'bersama' ? 'Kas Bersama' : 'Pribadi',
      w.balance,
      w.updatedAt,
    ]),
    [],
    ['DAFTAR PENGINGAT TAGIHAN'],
    ['Nama Tagihan', 'Kategori', 'Nominal (IDR)', 'Jatuh Tempo', 'Frekuensi', 'Penanggung Jawab', 'Catatan'],
    ...payload.bills.map((b) => [
      b.title,
      CATEGORY_MAP[b.category]?.label ?? b.category,
      b.amount,
      b.dueDate,
      b.recurrence,
      payload.members.find((m) => m.id === b.memberId)?.name ?? b.memberId,
      b.notes || '-',
    ]),
  ];

  await googleFetchJson(
    `${SHEETS_API}/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          { range: `${quoteSheetTitle(txTab)}!A1`, values: txValues },
          { range: `${quoteSheetTitle(summaryTab)}!A1`, values: summaryValues },
          { range: `${quoteSheetTitle(budgetTab)}!A1`, values: budgetValues },
          { range: `${quoteSheetTitle(wbTab)}!A1`, values: wbValues },
        ],
      }),
    },
  );

  return {
    spreadsheetUrl: meta.spreadsheetUrl,
    title: meta.title,
  };
}

export async function appendTransactionsToSpreadsheet(
  accessToken: string,
  spreadsheetId: string,
  newTransactions: Transaction[],
  members: FamilyMember[],
  ewallets: EWalletAccount[],
): Promise<void> {
  if (newTransactions.length === 0) return;

  const tabMap = await ensureRequiredTabs(accessToken, spreadsheetId, [
    SHEET_TABS.TRANSACTIONS,
  ]);
  const txTab = tabMap[SHEET_TABS.TRANSACTIONS];

  // Check if A1 already has a header row before appending
  const headerRes = await googleFetchJson<{ values?: string[][] }>(
    `${SHEETS_API}/spreadsheets/${encodeURIComponent(
      spreadsheetId,
    )}/values/${encodeURIComponent(`${quoteSheetTitle(txTab)}!A1:L1`)}`,
    accessToken,
  );

  const rowsToAppend: (string | number)[][] = [];
  if (!headerRes.values || headerRes.values.length === 0) {
    rowsToAppend.push(TRANSACTION_HEADERS);
  }
  for (const tx of newTransactions) {
    rowsToAppend.push(buildTransactionRow(tx, members, ewallets));
  }

  await googleFetchJson(
    `${SHEETS_API}/spreadsheets/${encodeURIComponent(
      spreadsheetId,
    )}/values/${encodeURIComponent(
      `${quoteSheetTitle(txTab)}!A1`,
    )}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        values: rowsToAppend,
      }),
    },
  );
}
