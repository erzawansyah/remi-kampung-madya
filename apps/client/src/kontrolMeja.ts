// Layar meja: bar atas, bar aksi, jendela (joker, mentung, hasil, skor, log, menu), keyboard,
// tutorial, dan penghubung ke scene Phaser.
// Semua aksi divalidasi dulu dengan fungsi mesin aturan yang sama dengan server,
// jadi tombol yang tidak sah menampilkan alasannya sebelum ada yang dikirim.

import {
  AturanError,
  daftarNama,
  deskripsiKartuJadi,
  maksimalMulung,
  namaKartu,
  namaRank,
  opsiPeranJoker,
  pungutanBerlaku,
  putaranBerikutKaldu,
  validasiBuang,
  validasiKartuJadi,
  validasiMulung,
  validasiTurunkan,
  SEMUA_BUNGA,
  type HasilPutaran,
  type HasilValidasiKartuJadi,
  type Kartu,
  type KonteksJoker,
  type SpesifikasiKartuJadi,
  type Peristiwa,
  type ViewPemain,
  berikutnya,
  jumlahPutaranSelesai,
} from '@remi/engine';
import {
  MAKS_LEDEK_PER_PUTARAN,
  type AksiKlien,
  type InfoMeja,
  type PesanServer,
  type TempoBot,
} from '@remi/meja';
import { idAcak, KabarKoneksi, type Kabar, type PesanKeMeja, type StatusKoneksi } from './koneksi';
import type { AksiAdegan, KotakLayar, MejaScene, ModelMeja } from './game/MejaScene';
import { gambarKartuKeKanvas } from './game/kartuGrafisGambar';
import { PENANDA_WARGA_KEDAI } from './game/tataMeja';
import { adaJendelaTerbuka, bukaDialog, bukaModal, esc, konfirmasi, konfirmasiRinci, modalTerbuka, toast, tutupModal, tutupSemuaJendela, umumkan } from './ui/dom';
import {
  htmlKartuJadiAsal,
  htmlKlasemen,
  htmlLog,
  htmlPeringkat,
  htmlRincianPutaran,
  htmlRingkasPutaranTerakhir,
  htmlRiwayat,
  angkaSkor,
  peringkatSeri,
  tanda,
  teksCaraSelesai,
} from './ui/rincianSkor';
import { mejaMasukPeringkat, opsiKonfirmasiKeluar } from './ui/lobi';
import { ATRIBUT_LUAR, KEDAI, TAUTAN_KEDAI } from './konten/kedai';
import { bukaPengaturan } from './ui/pengaturan';
import { bukaBantuan, bukaTentang } from './ui/jendelaMalas';
import { teksPengumuman, Tutorial, type KeadaanTutorial } from './ui/tutorial';
import { TEKS_TUTORIAL } from './konten/tutorial';
import { TEKS_KALDU } from './konten/kaldu';
import { KOMPETISI_DIBUKA, TEKS_KOMPETISI, teksHasilKompetisi } from './konten/kompetisi';
import { TEKS_SPRINT, teksRiwayatSprintTerakhir, teksSprintPutaran } from './konten/sprint';
import { sprintBisaDilanjut } from './ui/sprint';
import { TEKS_LANJUT, TEKS_LEDEK } from './konten/ledek';
import {
  apaEmoji,
  hapusLapisanLedek,
  htmlBarisLedek,
  htmlIsiLembarLedek,
  htmlLembarLedek,
  lapisanLedek,
  LedekBesar,
  rapikanBarisLedek,
  sasaranLedekBawaan,
} from './ui/ledek';
import { TEKS_KONEKSI, teksMentungTerlewat } from './konten/koneksi';
import { TEKS_TONTONAN } from './konten/tontonan';
import { TEKS_TURUNKAN } from './konten/turunkan';
import { TEKS_PENGINGAT_SUSUN } from './konten/susunAkhir';
import { TEKS_OBROLAN, teksBelumDibaca, teksPeserta, teksSisaGiliran } from './konten/obrolan';
import { htmlPanelObrolan, Obrolan, pasangPanelObrolan, type BarisObrolan, type PeristiwaObrolan } from './ui/obrolan';
import { CeletukCepat } from './ui/celetukCepat';
import type { KeadaanMic, SuaraLangsung } from './suaraLangsung';
import { htmlTombolSuara, pasangTombolSuara } from './ui/suaraLangsung';
import { simpan } from './penyimpanan';
import { gerakDikurangi } from './preferensi';
import { durasi } from './gerak';
import { PemutarPeristiwa, labelKartu } from './efek/pemutar';
import { retakkanStatus } from './efek/retak';
import { bersihkanSorak, sorak } from './efek/sorak';
import { bunyi, getar } from './efek/suara';

export interface AppUntukMeja {
  readonly jenis: 'online' | 'offline';
  kirim(p: PesanKeMeja): void;
  keluarMeja(): void;
  mainLagiOffline(): void;
  /** Permainan latihan dengan panduan (tutorial coach mark). */
  readonly tutorial?: boolean;
  /** Status koneksi saat ini (online); offline selalu 'tersambung'. */
  statusKoneksi?(): StatusKoneksi;
  /** Nomor sambungan online: naik setiap kali tersambung (lagi) ke server. Offline: tidak ada (0). */
  nomorSambungan?(): number;
  /** Pesan yang dikirim sekarang langsung berangkat (online: socket terbuka). Tidak ada = selalu. */
  siapKirim?(): boolean;
  /** Minta sambungan diperiksa sekarang (aksi lama tak berjawab): socket mati cepat ketahuan. */
  periksaKoneksi?(): void;
  /** Selisih jam server − jam HP (ms) untuk bar waktu giliran. Tidak ada = 0. */
  selisihJam?(): number;
  /** Meja kompetisi (#51 versi 2): tinggalkan meja lalu buka detail kompetisi `kode`. */
  kembaliKeKompetisi?(kode: string): void;
  /**
   * Meja sprint: tinggalkan meja (putaran yang selesai sudah tercatat), lalu `papan` = buka layar Sprint
   * (papan sprint), selain itu ke beranda.
   */
  tinggalkanSprint?(papan: boolean): void;
  /**
   * Nonton (#60): meja ini ditampilkan untuk penonton yang diizinkan melihat kartu pemain
   * `info.kursiSaya`. Semua aksi, emote, ledekan, voting, dan tombol host dimatikan; yang tampil sama
   * dengan layar pemain itu.
   */
  readonly penonton?: boolean;
  /** Penonton berhenti melihat kartu (kembali ke tontonan buangan). */
  berhentiLihat?(): void;
  /**
   * Obrolan meja ini (0.7.0), dipegang aplikasi supaya pesan dari lobi ikut terbawa ke meja. Tidak ada
   * (test) = meja memakai simpanan sendiri yang kosong.
   */
  readonly obrolan?: Obrolan;
  /**
   * Obrolan suara meja online (0.9.0). Tidak ada (offline, test) = tanpa tombol dan ikon suara. Penonton
   * tidak pernah mendapat tombol maupun ikon mic.
   */
  readonly suara?: SuaraLangsung;
}

/** Pesan server kompetisiHasil: nilai dan naik-turun peringkat kompetisi sesudah permainan selesai. */
export type PesanHasilKompetisi = Extract<PesanServer, { t: 'kompetisiHasil' }>;

/**
 * Bagian "Nilai kompetisi" di klasemen akhir meja kompetisi: satu baris per peserta di meja ini, aku
 * duluan. Isinya dari server (pesan kompetisiHasil); '' kalau belum ada. Permainan yang tidak dihitung
 * untuk yang bertahan karena hampir semua pemain keluar (keputusan pemilik 24 Okt 2026; yang keluar
 * tetap dicatat 0): satu kalimat saja.
 */
export function htmlHasilKompetisi(h: PesanHasilKompetisi | null, saya: number | null): string {
  if (h?.tidakDihitung === 'keluar') return `<p class="tidak-dihitung-kompetisi" data-tidak-dihitung>${esc(TEKS_KOMPETISI.tidakDihitungKeluar)}</p>`;
  if (!h || !h.pemain.length) return '';
  const urut = [...h.pemain].sort((a, b) => Number(b.kursi === saya) - Number(a.kursi === saya) || a.kursi - b.kursi);
  return `<h3 class="judul-hasil-kompetisi"><span aria-hidden="true">🏅</span> ${esc(TEKS_KOMPETISI.judulHasil)} · ${esc(h.kompetisi.nama)}</h3>
    <ul class="daftar-hasil-kompetisi">${urut
      .map(
        (p) => `<li${p.kursi === saya ? ' class="saya"' : ''}><b>${esc(p.nama)}</b>${p.kursi === saya ? ' <span class="lencana">kamu</span>' : ''}
          <span class="teks-hasil-kompetisi">${esc(teksHasilKompetisi(p, h.minMain, h.jumlahPeringkat))}</span></li>`,
      )
      .join('')}</ul>`;
}

/** Pesan server sprintHasil: satu putaran sprint sudah tercatat, plus peringkat minggu ini. */
export type PesanHasilSprint = Extract<PesanServer, { t: 'sprintHasil' }>;

/** Aksi online yang sudah dikirim tapi belum dipastikan sampai (lihat KontrolMeja.nilaiAksiTertunda). */
interface AksiTertunda {
  id: string;
  aksi: AksiKlien;
  waktu: number;
  /** jejakGiliran() view terbaru saat dikirim. */
  jejak: string;
  /** Nomor sambungan saat (terakhir) dikirim. */
  nomor: number;
  dikirimUlang: boolean;
  /** Pilihan kartu dan draf mulung saat dikirim, untuk dikembalikan kalau langkahnya tidak sampai. */
  pilihan: string[];
  mulung: Mulung | null;
}

/** Bar aksi dikunci sesudah aksi dikirim, sampai ada jawaban (lihat KontrolMeja.pasangKunciKirim). */
interface KunciKirim {
  nomor: number;
  status: StatusKoneksi;
  /** 3 dtk lewat tanpa jawaban: "Masih mengirim…", sambungan sedang dicek. */
  lama: boolean;
  timer: ReturnType<typeof setTimeout>[];
}

interface Mulung {
  jumlah: number;
  kombinasi: SpesifikasiKartuJadi[];
}

type Urutan = 'bunga' | 'angka' | 'manual';

interface StatusTombol {
  aktif: boolean;
  alasan: string;
}

interface DaftarStatus {
  ambil: StatusTombol;
  mulung: StatusTombol;
  turunkan: StatusTombol;
  buang: StatusTombol;
  selesai: StatusTombol;
  /** Membuang kartu yang tersisa sekarang berarti mentung (menurut validasiBuang mesin aturan). */
  mentung: boolean;
}

function coba<T>(f: () => T): { ok: true; nilai: T } | { ok: false; pesan: string } {
  try {
    return { ok: true, nilai: f() };
  } catch (e) {
    if (e instanceof AturanError) return { ok: false, pesan: e.pesan };
    throw e;
  }
}

// ---------- keyboard ----------

/** Pintasan huruf → tombol bar aksi (data-a). Satu sumber untuk handler, aria-keyshortcuts, dan daftar bantuan. */
export const PINTASAN_HURUF: Readonly<Record<string, string>> = {
  d: 'ambil',
  m: 'mulung',
  t: 'turunkan',
  b: 'buang',
  j: 'jadikan',
  k: 'konfirmasi',
  s: 'selesai',
  u: 'urut',
  h: 'hasil',
};

const HURUF_AKSI: Readonly<Record<string, string>> = Object.fromEntries(Object.entries(PINTASAN_HURUF).map(([h, a]) => [a, h.toUpperCase()]));

/** Daftar pintasan untuk jendela bantuan keyboard. */
export const DAFTAR_PINTASAN: readonly { tombol: string; arti: string }[] = [
  { tombol: '← →', arti: 'Pindah sorotan antar kartu tangan (atau deck ↔ buangan)' },
  { tombol: '↑ ↓', arti: 'Pindah antara tangan dan deck/buangan' },
  { tombol: 'Home End', arti: 'Kartu paling kiri / paling kanan' },
  { tombol: 'Spasi / Enter', arti: 'Ketuk yang disorot: pilih kartu, ambil deck, mungut' },
  { tombol: '1–9', arti: 'Mungut sejumlah kartu teratas buangan (waktu giliran ambil)' },
  { tombol: 'D', arti: 'Ambil dari deck' },
  { tombol: 'M', arti: 'Mulung (lalu ketuk kartu buangan atau tekan angka)' },
  { tombol: 'J', arti: 'Jadikan kombinasi mulung dari kartu yang dipilih' },
  { tombol: 'K', arti: 'Konfirmasi mulung' },
  { tombol: 'T', arti: 'Turunkan kartu jadi dari kartu yang dipilih' },
  { tombol: 'B', arti: 'Buang kartu yang dipilih (atau mentung)' },
  { tombol: 'S', arti: 'Selesai menyusun (susun akhir)' },
  { tombol: 'U', arti: 'Urutkan kartu (bunga / angka)' },
  { tombol: 'H', arti: 'Buka hasil putaran / klasemen' },
  { tombol: 'Backspace', arti: 'Batalkan kombinasi mulung terakhir' },
  { tombol: 'Esc', arti: 'Batal mulung / lepas semua pilihan' },
  { tombol: '?', arti: 'Daftar pintasan ini' },
];

export type ArahFokus = 'kiri' | 'kanan' | 'atas' | 'bawah' | 'awal' | 'akhir';

const TENGAH = ['deck', 'buangan'] as const;
const diTengah = (f: string | null): f is 'deck' | 'buangan' => f === 'deck' || f === 'buangan';

/**
 * Sorotan keyboard berikutnya. `deret` = kartu tangan (+ kartu pungutan saat mulung) sesuai urutan
 * di layar; baris tengah = deck dan buangan. `ingat` = indeks terakhir di tangan (untuk kembali
 * dari baris tengah, atau kalau kartu yang disorot baru saja dibuang). Tidak berputar di ujung.
 * `mati`: sasaran baris tengah yang sedang tidak bisa diapa-apakan (deck di luar tahap ambil
 * giliranku atau deck habis, buangan kosong). Sorotan yang tertinggal di sana dibawa ke tangan oleh
 * ↓, Home, dan End, supaya pemain langsung bisa memilih kartu. Kiri/kanan tetap di baris tengah.
 */
export function geserFokus(fokus: string | null, arah: ArahFokus, deret: readonly string[], ingat = 0, mati: readonly string[] = []): string | null {
  const n = deret.length;
  const dekat = n ? Math.min(Math.max(0, ingat), n - 1) : 0;
  if (fokus !== null && mati.includes(fokus) && n) {
    if (arah === 'awal') return deret[0];
    if (arah === 'akhir') return deret[n - 1];
    if (arah === 'bawah') return deret[dekat];
  }
  if (diTengah(fokus)) {
    const i = TENGAH.indexOf(fokus);
    if (arah === 'kiri' || arah === 'awal') return TENGAH[arah === 'awal' ? 0 : Math.max(0, i - 1)];
    if (arah === 'kanan' || arah === 'akhir') return TENGAH[arah === 'akhir' ? 1 : Math.min(1, i + 1)];
    if (arah === 'bawah') return n ? deret[dekat] : fokus;
    return fokus;
  }
  if (!n) return arah === 'atas' || fokus === null ? 'deck' : fokus;
  const i = fokus === null ? -1 : deret.indexOf(fokus);
  switch (arah) {
    case 'atas':
      return 'deck';
    case 'awal':
      return deret[0];
    case 'akhir':
      return deret[n - 1];
    case 'kiri':
      return deret[i < 0 ? dekat : Math.max(0, i - 1)];
    case 'kanan':
      return deret[i < 0 ? dekat : Math.min(n - 1, i + 1)];
    case 'bawah':
      return deret[i < 0 ? dekat : i];
  }
}

const PANAH: Readonly<Record<string, ArahFokus>> = {
  ArrowLeft: 'kiri',
  ArrowRight: 'kanan',
  ArrowUp: 'atas',
  ArrowDown: 'bawah',
  Home: 'awal',
  End: 'akhir',
};

// ---------- animasi angka ----------

/**
 * Angka [data-nilai] di dalam `akar` dihitung naik dari 0 ke nilainya. Format: tanda (+12/−7),
 * atau angka polos untuk [data-polos]. Gerak dikurangi = langsung nilai akhir.
 * Cadangan: kalau frame animasi berhenti (aplikasi di latar belakang), nilai akhir tetap dipasang.
 */
function hitungNaik(akar: ParentNode, ms: number): void {
  const el = [...akar.querySelectorAll<HTMLElement>('[data-nilai]')];
  if (!el.length) return;
  const tulis = (e: HTMLElement, x: number) => (e.textContent = e.hasAttribute('data-polos') ? angkaSkor(x) : tanda(x));
  const akhir = () => el.forEach((e) => tulis(e, Number(e.dataset.nilai)));
  if (gerakDikurangi() || ms <= 0) return akhir();
  let selesai = false;
  const mulai = performance.now();
  const langkah = (t: number) => {
    if (selesai) return;
    const f = Math.min(1, Math.max(0, (t - mulai) / ms));
    const e = 1 - Math.pow(1 - f, 3);
    el.forEach((x) => tulis(x, Math.round(Number(x.dataset.nilai) * e)));
    if (f < 1) requestAnimationFrame(langkah);
    else selesai = true;
  };
  el.forEach((x) => tulis(x, 0));
  requestAnimationFrame(langkah);
  setTimeout(() => {
    if (selesai) return;
    selesai = true;
    akhir();
  }, ms + 300);
}

/** Lebar kartu besar di popup (px CSS), menyesuaikan layar. Beberapa kartu berjajar (pentung beberapa joker) dikecilkan supaya muat. */
function lebarKartuPamer(jumlah = 1): number {
  const satu = Math.round(Math.max(72, Math.min(150, window.innerWidth * 0.36, window.innerHeight * 0.2)));
  if (jumlah <= 1) return satu;
  return Math.round(Math.max(48, Math.min(satu, (Math.min(window.innerWidth, 480) * 0.7) / jumlah)));
}

const LABEL_KONEKSI: Record<StatusKoneksi, string> = {
  menyambung: 'Menyambung…',
  tersambung: 'Tersambung',
  terputus: 'Terputus',
  gagal: 'Gagal nyambung',
};

/** Pengumuman pembaca layar untuk kabar koneksi (sekali per putus, lihat KabarKoneksi). */
const PENGUMUMAN_KONEKSI: Record<Kabar, string> = {
  putus: 'Koneksi putus, lagi nyambung ulang.',
  gagal: 'Server nggak bisa dihubungi, Bos. Masih dicoba terus.',
  pulih: 'Tersambung lagi.',
};

const LABEL_TEMPO: Record<TempoBot, string> = { santai: 'santai', normal: 'normal', cepat: 'cepat' };

/**
 * Cadangan akhir tombol "Mengirim…" di jendela (kocok, akhiri, kaldu) sebelum bisa ditekan lagi. Biasanya
 * lepas lebih dulu: jawaban datang, server menolak (error), atau sambungannya putus/berganti.
 */
const BATAS_KIRIM_MS = 10_000;

/** Tombol ledekan dikunci sebentar sesudah mengirim (meja membuang emote/ledekan < 1,2 detik). */
const JEDA_LEDEK_MS = 1300;

/**
 * Aksi giliran (atau tombol jendela) yang belum dijawab selama ini: tombol tetap dikunci ("Masih
 * mengirim…") dan sambungan diperiksa sekarang juga (socket mati ketahuan ≤ 5 dtk kemudian). Kunci tidak
 * lepas diam-diam: hanya karena jawaban (view), penolakan (error), sambungan berubah, atau BATAS_KUNCI_MS.
 */
const BATAS_AKSI_MS = 3000;
/** Cadangan akhir kunci bar aksi (setiap tunggu punya batas, lihat AGENTS.md). */
const BATAS_KUNCI_MS = 10_000;
/** Aksi yang tidak sampai karena sinyal putus dikirim ulang (sekali) hanya kalau umurnya paling lama ini. */
const UMUR_KIRIM_ULANG_MS = 30_000;
/**
 * Satu aksi melahirkan paling banyak tiga peristiwa. View yang membawa lebih banyak peristiwa baru berarti
 * ada view yang terlewat (cadangan penanda sambung ulang, selain nomor sambungan).
 */
const BATAS_PERISTIWA_SATU_VIEW = 3;

/** Cadangan animasi kocok & bagi: kalau frame berhenti, antrian tetap jalan (bagiKartu sendiri ±6 dtk). */
const BATAS_BAGI_MS = 8000;

/** Janji yang selalu selesai paling lambat `ms` (cadangan animasi; kalau rAF berhenti, antrian tidak macet). */
function denganBatas(p: Promise<void>, ms: number): Promise<void> {
  let t: ReturnType<typeof setTimeout> | undefined;
  const cadangan = new Promise<void>((ok) => (t = setTimeout(ok, ms)));
  return Promise.race([p, cadangan]).finally(() => clearTimeout(t));
}

/**
 * View pertama (baru masuk meja): peristiwa 'mulaiPutaran' putaran ini masih perlu dianimasikan
 * (kocok & bagi) kalau belum ada kejadian lain sesudahnya dan aku belum melihat pengumuman joker.
 * Habis reload di tengah putaran (sudah ada aksi, atau joker sudah kutekan OK), kejadian lama
 * tidak diputar ulang.
 */
export function peristiwaAwalPerluDiputar(v: ViewPemain, menungguJoker: readonly number[]): Peristiwa | null {
  const p = v.putaran;
  const akhir = v.peristiwa[v.peristiwa.length - 1];
  if (v.status !== 'putaranBerjalan' || !p || !akhir || v.saya === null) return null;
  if (akhir.jenis !== 'mulaiPutaran' || akhir.putaran !== p.nomor) return null;
  return menungguJoker.includes(v.saya) ? akhir : null;
}

/**
 * OK joker sudah kutekan untuk putaran ini, tapi server masih menunggu kursiku. Ini terjadi kalau
 * pesan siapJoker hilang karena sinyal putus (pesan aksi tidak diantrikan) lalu server memasukkan
 * kursiku lagi ke menungguJoker saat tersambung kembali. Popup tidak dibuka lagi (sudah dilihat),
 * jadi siapJoker dikirim ulang, sekali per sambungan, supaya meja tidak tertahan sampai batas waktu.
 */
export function perluKirimUlangSiapJoker(k: {
  /** View TERBARU yang diterima (bukan yang sedang tampil: antrian animasi bisa tertinggal). */
  view: ViewPemain | null;
  menungguJoker: readonly number[];
  /** Putaran yang popup jokernya sudah kutekan OK (-1 = belum ada). */
  jokerDiOk: number;
  status: StatusKoneksi;
  /** Nomor sambungan sekarang dan nomor sambungan tempat siapJoker terakhir dikirim. */
  sambungan: number;
  sambunganTerkirim: number | null;
  /**
   * Nomor sambungan tempat `view` diterima. Selama view dari sambungan sekarang belum datang, jangan kirim:
   * putaran bisa sudah berganti selama putus (siapJoker itu akan menjawab popup putaran baru yang belum
   * pernah dilihat). Tidak diisi = tidak diperiksa.
   */
  sambunganView?: number;
}): boolean {
  const v = k.view;
  const p = v?.putaran;
  if (!v || !p || v.saya === null || v.status !== 'putaranBerjalan') return false;
  if (k.sambunganView !== undefined && k.sambunganView !== k.sambungan) return false;
  return (
    p.nomor === k.jokerDiOk &&
    k.menungguJoker.includes(v.saya) &&
    k.status === 'tersambung' &&
    k.sambungan !== k.sambunganTerkirim
  );
}

/**
 * Giliran (atau susun akhir) masih milikku dan tidak sedang dijalankan warga kedai: kabar "warga kedai
 * sudah mulai giliranmu, lanjutkan dari sini" (lihat teksDijalankanWarga).
 */
export function masihGiliranku(v: ViewPemain, info: Pick<InfoMeja, 'diambilAlihBot'> | null): boolean {
  const p = v.putaran;
  if (!p || v.saya === null || info?.diambilAlihBot) return false;
  if (v.status === 'putaranBerjalan') return p.giliran === v.saya;
  return v.status === 'susunAkhir' && !p.selesaiSusun[v.saya];
}

/**
 * Sidik keadaan giliranku di sebuah view: setiap aksiku yang diterapkan mengubahnya (ambil/mulung: tahap
 * dan tangan; turunkan: tangan dan kartu jadi; buang: tangan dan giliran; selesaiSusun: selesaiSusun),
 * sedangkan aksi yang ditolak tidak. Jadi sidik yang sama sesudah sambung ulang = aksi terakhirku belum
 * diterapkan (dan keadaannya masih sama persis, jadi aman diulang).
 */
export function jejakGiliran(v: ViewPemain | null): string {
  if (!v || v.saya === null) return '';
  const p = v.putaran;
  if (!p) return v.status;
  const tangan = (p.tangan[v.saya] ?? []).map((k) => k.id).sort().join(',');
  return [v.status, p.nomor, p.giliran, p.tahap, p.selesaiSusun[v.saya] ? 1 : 0, p.kartuJadi[v.saya]?.length ?? 0, tangan].join('|');
}

/**
 * Mentung yang terlewat di antara view `lama` (tampil terakhir, id peristiwa `idLama`) dan `baru` (view
 * susulan sesudah sambung ulang): dari peristiwa mentung yang belum diputar, ditambah hasil putaran baru
 * yang ditutup mentung tapi peristiwanya sudah tergeser keluar dari jendela peristiwa view.
 * Hanya info publik (siapa mentung, siapa kepentung).
 */
export function mentungTerlewat(
  lama: Pick<ViewPemain, 'riwayat' | 'peristiwa' | 'putaran'> | null,
  baru: Pick<ViewPemain, 'riwayat' | 'peristiwa'>,
  idLama: number,
): { putaran: number; pemain: number; kepentung: number[] }[] {
  const hasil = new Map<number, { putaran: number; pemain: number; kepentung: number[] }>();
  for (const e of baru.peristiwa) {
    if (e.id > idLama && e.jenis === 'mentung') hasil.set(e.putaran, { putaran: e.putaran, pemain: e.pemain, kepentung: [...e.kepentung] });
  }
  // Mentung yang sudah sempat kulihat (lalu putus di susun akhir) bukan terlewat.
  const sudahDilihat = new Set((lama?.peristiwa ?? []).filter((e) => e.jenis === 'mentung' && e.id <= idLama).map((e) => e.putaran));
  if (lama?.putaran?.mentung) sudahDilihat.add(lama.putaran.nomor);
  const nomorLama = lama?.riwayat.at(-1)?.nomor ?? 0;
  for (const h of baru.riwayat) {
    if (h.nomor > nomorLama && h.cara === 'mentung' && h.pementung !== null && !hasil.has(h.nomor) && !sudahDilihat.has(h.nomor)) {
      hasil.set(h.nomor, { putaran: h.nomor, pemain: h.pementung, kepentung: [...h.kepentung] });
    }
  }
  return [...hasil.values()].sort((a, b) => a.putaran - b.putaran);
}

/**
 * Teks bar atas: nomor (dan batas) putaran dipisah dari jenis meja supaya di layar sempit nomor
 * putaran tetap terbaca (jenis meja yang mengalah: dipotong/ditumpuk lewat CSS). Putaran kaldu
 * (#42): "Putaran 6 · Kaldu", tanpa batas putaran (putaran kaldu bisa berulang sesudah batasnya).
 */
export function teksBarAtas(jenis: string, nomor: number | null, batas: number | null, kaldu = false): { jenis: string; putaran: string } {
  if (nomor === null) return { jenis, putaran: '' };
  return { jenis, putaran: kaldu ? `Putaran ${nomor} · ${TEKS_KALDU.putaran}` : `Putaran ${nomor}${batas ? `/${batas}` : ''}` };
}

/** Keadaan tombol voting di modal hasil putaran ("Akhiri permainan", "Putaran terakhir"). */
interface KeadaanVoting {
  teks: string;
  /** Aku sudah setuju (tombolnya jadi "Batal …"). */
  setuju: boolean;
  sibuk: boolean;
}

/**
 * Mode kaldu (#42): satu baris di modal hasil putaran, atau '' kalau tidak ada. Putaran kaldu yang
 * deck-nya habis disusul kaldu lagi; selain itu cukup "Putaran berikutnya kaldu." begitu sudah pasti.
 * Hanya info publik (konfigurasi, riwayat, hasil voting).
 */
export function teksInfoKaldu(v: Pick<ViewPemain, 'konfigurasi' | 'riwayat' | 'kalduDiminta'>, h: HasilPutaran): string {
  if (!putaranBerikutKaldu(v)) return '';
  return h.kaldu && h.cara === 'deckHabis' ? TEKS_KALDU.lagi : TEKS_KALDU.berikutnya;
}

export class KontrolMeja implements AksiAdegan {
  private info: InfoMeja | null = null;
  private view: ViewPemain | null = null;
  private dipilih = new Set<string>();
  private urutanManual: string[] = simpan.urutanTangan();
  private urutan: Urutan = 'manual';
  private pilihJumlah = false;
  private mulung: Mulung | null = null;
  private petunjuk = '';
  private petunjukSalah = false;
  private kunciGiliran = '';
  /** Putaran + status: pilihan kartu dilepas kalau ini berganti (bukan saat tahap ambil → main). */
  private kunciPilih = '';
  /** Giliran di view yang terakhir ditampilkan (pilihan dilepas saat giliranku berakhir). */
  private giliranLalu: number | null = null;
  /** Aksi giliran baru dikirim dan jawabannya belum datang: bar aksi dikunci (anti-dobel). */
  private kunciKirim: KunciKirim | null = null;
  /** Aksi online terakhir yang belum dipastikan sampai (id + keadaan saat dikirim). */
  private aksiTertunda: AksiTertunda | null = null;
  /** Jenis aksi giliran terakhir yang dikirim (penolakan server untuk turunkan diganti pesan umum, #63). */
  private jenisDikirim: AksiKlien['jenis'] | null = null;
  /**
   * Jendela "Joker-nya jadi apa?" yang sedang terbuka (#63: tanpa Batal). Ditutup dari sini begitu keadaan
   * giliranku berubah (waktu habis, putaran berganti), karena pemain tidak bisa menutupnya sendiri.
   */
  private jendelaPeran: { tutup: () => void; jejak: string } | null = null;
  /** Pengingat sebelum Selesai di susun akhir (#64) yang sedang terbuka; ditutup kalau fasenya berakhir. */
  private tutupPengingat: (() => void) | null = null;
  /** Server sudah pernah menjawab `aksiDiterima` (server baru: aman mengirim ulang dengan id yang sama). */
  private serverKonfirmasi = false;
  /** View terakhir yang DITERIMA (bisa belum tampil) dan nomor sambungan tempat ia diterima. */
  private viewTerbaru: ViewPemain | null = null;
  private sambunganView = -1;
  /** Nomor sambungan view yang sedang tampil (view dari sambungan lain = susulan, lihat putarAntrian). */
  private nomorTampil = 0;
  /** Teks petunjuk yang terakhir diukur (cek terpotong hanya saat teksnya berganti). */
  private petunjukTerukur = '';
  private kunciUmum = '';
  private hasilTerlihat = 0;
  private timerWaktu: ReturnType<typeof setInterval>;
  private readonly elAtas: HTMLElement;
  private readonly elAksi: HTMLElement;
  private readonly elInfo: HTMLElement;
  private readonly elKoneksi: HTMLElement;
  private readonly elWaktu: HTMLElement;
  private readonly elLangkah: HTMLElement;
  private readonly elPetunjuk: HTMLElement;
  private readonly elTombol: HTMLElement;
  /** Nonton (#60): tombol jumlah penonton di bar atas dan kotak permintaan lihat kartu. */
  private readonly elPenonton: HTMLElement;
  /** Obrolan meja (milik aplikasi; test tanpa aplikasi: simpanan sendiri). */
  private readonly obrolan: Obrolan;
  /** Pesan orang lain yang masuk selagi lembar obrolan tertutup (lencana di tombol 💬). */
  private belumDibaca = 0;
  private lepasPanelObrolan: (() => void) | null = null;
  private readonly lepasDengarObrolan: () => void;
  /** Pelepas tombol suara dan pendengar ikon mic di kanvas (0.9.0). */
  private lepasSuara: (() => void) | null = null;
  /** Model kanvas terakhir: ikon mic di panel diperbarui tanpa menggambar ulang bar dan tombol aksi. */
  private modelTerakhir: ModelMeja | null = null;
  /** Lembar obrolan layar penuh yang sedang terbuka (null = tertutup). */
  private lembarObrolan: HTMLElement | null = null;
  /**
   * Tombol 😀 celetukan/emoji di baris namaku (0.11.0). Ada di mana pun obrolan meja ada (semua meja kecuali
   * penonton, sama dengan tombol 💬); tersembunyi kalau tata letak tidak punya baris namaku.
   */
  private readonly cepat: CeletukCepat | null;
  private readonly saatTata = () => this.posisikanCepat();
  /** Pelepas pendengar visualViewport lembar obrolan (bar tulis tetap di atas papan ketik HP). */
  private lepasViewportObrolan: (() => void) | null = null;
  private readonly elMinta: HTMLElement;
  /** Permintaan yang sudah kujawab (disembunyikan sebelum info baru dari server datang). */
  private mintaDijawab = new Set<number>();
  /**
   * Nonton (#60): mode meja ini, ditetapkan saat dibuat. Tidak dibaca ulang dari aplikasi, karena tontonan
   * bisa sudah berakhir (app.penonton false) saat meja ini dihancurkan.
   */
  private readonly modePenonton: boolean;
  /** Lapisan kotak permintaan lihat kartu: anak <body>, di atas modal (lihat --z-minta). */
  private readonly elLapisanMinta: HTMLElement;
  private htmlMinta = '';
  private htmlLangkah = '';
  private htmlTombol = '';
  /**
   * View yang belum ditampilkan; diputar berurutan supaya animasi tiap kejadian sempat terlihat. `nomor` =
   * nomor sambungan saat view itu DITERIMA (bukan saat diputar).
   */
  private antrian: { v: ViewPemain; nomor: number }[] = [];
  private sedangMemutar = false;
  private idPeristiwa = -1;
  private pemutar: PemutarPeristiwa;
  private aksiTerakhir: Record<number, string> = {};
  /** Kartu yang sedang dianimasikan; tidak digambar di tangan/buangan sampai view berikutnya tampil. */
  private disembunyikan = new Set<string>();
  /** View yang kejadiannya sedang diputar (belum tampil). */
  private viewTertunda: ViewPemain | null = null;
  /** Nomor sambungan tempat viewTertunda diterima. */
  private nomorTertunda = 0;
  /** Sedang memutar animasi kejadian: tombol aksi dikunci supaya tidak menekan keadaan lama. */
  private animasi = false;
  private timerAksi = new Map<number, ReturnType<typeof setTimeout>>();
  private giliranSayaSebelumnya = false;
  private hancur = false;
  private emoteTertunda: [number, string, BarisObrolan | undefined][] = [];
  private timerDetak: ReturnType<typeof setInterval> | null = null;
  /** Klasemen akhir sudah ditampilkan untuk permainan yang selesai ini. */
  private selesaiDitampilkan = false;
  /** Hasil kompetisi permainan ini (meja kompetisi), untuk klasemen akhir. */
  private hasilKompetisi: PesanHasilKompetisi | null = null;
  /** Kabar putaran sprint terakhir yang tercatat (pesan sprintHasil), untuk baris di hasil putaran. */
  private hasilSprint: PesanHasilSprint | null = null;
  /** Putaran yang popup jokernya sudah kutekan OK (jangan dibuka lagi sambil menunggu server). */
  private jokerDiOk = -1;
  /** Nomor sambungan tempat siapJoker terakhir dikirim (lihat perluKirimUlangSiapJoker). */
  private siapJokerDiSambungan: number | null = null;
  /** Cadangan supaya popup joker tidak tertunda selamanya kalau antrian animasi macet. */
  private timerJoker: ReturnType<typeof setTimeout> | null = null;
  /** Nomor putaran yang hasilnya sudah dianimasikan (gambar ulang karena voting tidak mengulang). */
  private hasilDianimasikan = -1;
  /** Pesan dari tombol jendela yang baru dikirim (cegah kirim ganda): kunci → kapan dan lewat sambungan mana. */
  private tertunda = new Map<string, { waktu: number; nomor: number; status: StatusKoneksi }>();
  private akhiriDiminta: boolean | null = null;
  /** Suara "Putaran terakhir" (mode kaldu) yang baru dikirim dan belum terlihat di info meja. */
  private kalduDipilih: boolean | null = null;
  /** Isi wadah tombol lanjut di modal hasil yang sedang terpasang (ganti hanya kalau berubah). */
  private htmlLanjutTerpasang = '';
  private htmlLedekTerpasang = '';
  private timerTertunda: ReturnType<typeof setTimeout>[] = [];
  /**
   * Jeda lanjut (meja online): waktu lokal saat tombol host terbuka, dihitung dari `info.lanjut.sisaMs`
   * saat info diterima (jam HP tidak dipakai untuk membandingkan dengan server). Null = tidak terkunci.
   */
  private akhirLanjut: number | null = null;
  /**
   * Meja kompetisi (#51 versi 2): waktu lokal saat putaran berikutnya mulai sendiri, dari
   * `info.lanjutOtomatis.sisaMs` saat info diterima. Null = tidak ada.
   */
  private akhirOtomatis: number | null = null;
  /** Kunci lanjut terakhir yang tampil di modal hasil (untuk mengumumkan saat tombol host terbuka). */
  private lanjutTerkunciTampil = false;
  /** Hasil putaran (panjang riwayat) yang Siap-nya sudah kutekan. */
  private siapLanjutDikirim = -1;
  /** Nomor sambungan tempat siapLanjut terakhir dikirim (lihat kirimUlangSiapLanjutBilaPerlu). */
  private siapLanjutDiSambungan: number | null = null;
  /** Sasaran ledekan yang kupilih di hasil putaran ini. */
  private sasaranLedek: { putaran: number; kursi: number } | null = null;
  /** Ledekan yang sudah kukirim di hasil putaran ini (jatah MAKS_LEDEK_PER_PUTARAN). */
  private ledekTerkirim = { putaran: -1, jumlah: 0 };
  /** Tombol ledekan terkunci sampai waktu ini (Date.now()). */
  private jedaLedekSampai = 0;
  /** Isi ledekan terakhir yang kukirim (tanda ✓ di lembar selama jeda) dan ke siapa. */
  private ledekBaru: { putaran: number; ke: number; isi: string } | null = null;
  /** Lembar Ledek yang sedang terbuka (lewat bukaDialog, di atas modal hasil). */
  private lembarLedek: { putaran: number; dialog: HTMLElement; tutup: () => void; htmlIsi: string } | null = null;
  /**
   * Ledekan untukku: tampil besar, antri. Menunggu animasi meja selesai, dan baru tampil sesudah hasil
   * putaran terpasang di layar ini tanpa jendela yang menunggu pemain (panel mentung, popup joker).
   */
  private readonly ledekBesar = new LedekBesar(
    () => this.sedangMemutar || this.animasi,
    // Selama lembar Ledek terbuka, ledekan untukku menunggu: lapisan penuh layarnya akan menutupi lembar,
    // dan Escape/Back menutup lembar di bawahnya, bukan ledekan yang terlihat.
    () =>
      this.view?.status !== 'putaranSelesai' ||
      !!this.lembarLedek ||
      !!document.querySelector('#modal [data-mentung], #modal [data-joker]'),
    {
      // "Bales": hanya kalau pengirimnya masih bisa diledek dan modal hasil masih terbuka.
      bisa: (kursi) => !this.penonton && this.calonLedek().includes(kursi) && !!this.hasilTerbuka(),
      buka: (kursi) => {
        const h = this.hasilTerbuka();
        if (h) this.bukaLembarLedek(h, kursi);
      },
    },
  );
  /** Sorotan keyboard: id kartu (tangan/pungutan), 'deck', 'buangan', atau null. */
  private fokus: string | null = null;
  private indeksFokus = 0;
  /** Sorotan baru digambar setelah pemain memakai panah; sentuhan/klik menyembunyikannya lagi. */
  private modusKeyboard = false;
  private statusKoneksi: StatusKoneksi | null = null;
  /** Menyaring pengumuman koneksi: putus berulang tiap percobaan sambung ulang tidak diumumkan ulang. */
  private readonly kabarKoneksi = new KabarKoneksi();
  private peringatanWaktu = '';
  private readonly tutorial: Tutorial | null;
  private readonly pengamatUkuran: ResizeObserver | null;
  private readonly saatTombol = (e: KeyboardEvent) => this.tombolKeyboard(e);
  private readonly saatSentuh = () => {
    if (!this.modusKeyboard) return;
    this.modusKeyboard = false;
    this.render();
  };

  constructor(
    private readonly app: AppUntukMeja,
    private readonly scene: MejaScene,
    private readonly akar: HTMLElement,
  ) {
    this.modePenonton = app.penonton === true;
    this.obrolan = app.obrolan ?? new Obrolan();
    this.lepasDengarObrolan = this.obrolan.dengar((e) => this.saatObrolan(e));
    // Penonton melihat tangan orang lain: urutan tersimpan di HP ini (milik tangannya sendiri) tidak dipakai.
    if (this.modePenonton) this.urutanManual = [];
    akar.innerHTML = `
      <div class="bar-atas">
        <button type="button" class="tombol-ikon" data-a="menu" aria-label="Menu" aria-haspopup="dialog"><span aria-hidden="true">☰</span></button>
        <div class="info"></div>
        <span class="status-koneksi tersembunyi" role="img"></span>
        <button type="button" data-a="skor" aria-haspopup="dialog">Skor</button>
        <button type="button" data-a="log" aria-haspopup="dialog">Log</button>
        <button type="button" class="tombol-penonton tersembunyi" data-a="penonton" aria-haspopup="dialog"></button>
        ${
          // Suara (0.9.0): hanya pemain di meja online (grupnya tersembunyi sampai suara tersedia, mis. sprint tidak).
          !this.modePenonton && app.suara && app.jenis === 'online' ? htmlTombolSuara() : ''
        }
        ${
          // Penonton tidak ikut obrolan (#60): tombolnya tidak ada sama sekali.
          this.modePenonton
            ? ''
            : `<button type="button" class="tombol-ikon tombol-obrolan" data-a="obrolan" aria-label="${esc(TEKS_OBROLAN.tombol)}" aria-expanded="false"><span aria-hidden="true">💬</span><span class="lencana-baru tersembunyi" aria-hidden="true"></span></button>`
        }
        <div class="waktu tersembunyi" aria-hidden="true"><div></div></div>
      </div>
      <div class="bar-aksi">
        <div class="langkah"></div>
        <div class="petunjuk"></div>
        <div class="tombol-aksi" role="group" aria-label="Aksi giliran"></div>
      </div>`;
    this.elAtas = akar.querySelector('.bar-atas')!;
    this.elAksi = akar.querySelector('.bar-aksi')!;
    this.elInfo = this.elAtas.querySelector('.info')!;
    this.elKoneksi = this.elAtas.querySelector('.status-koneksi')!;
    this.elWaktu = this.elAtas.querySelector('.waktu')!;
    this.elLangkah = this.elAksi.querySelector('.langkah')!;
    this.elPetunjuk = this.elAksi.querySelector('.petunjuk')!;
    this.elTombol = this.elAksi.querySelector('.tombol-aksi')!;
    this.elPenonton = this.elAtas.querySelector('.tombol-penonton')!;
    // Kotak permintaan di luar #ui: #ui dibuat inert selama ada modal (hasil putaran, popup joker, panel
    // mentung, klasemen), padahal permintaan bisa datang kapan saja dan hangus 30 detik kemudian.
    document.getElementById('lapisan-minta')?.remove();
    this.elLapisanMinta = document.createElement('div');
    this.elLapisanMinta.id = 'lapisan-minta';
    this.elLapisanMinta.innerHTML = '<div class="permintaan-lihat tersembunyi" role="alertdialog" aria-live="assertive"></div>';
    document.body.appendChild(this.elLapisanMinta);
    this.elMinta = this.elLapisanMinta.querySelector('.permintaan-lihat')!;
    // Nonton (#60): penanda di <html> supaya tombol di jendela (modal hasil, klasemen) ikut tersembunyi.
    if (this.penonton) document.documentElement.dataset.penonton = '1';
    this.elMinta.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-lihat]');
      if (!b) return;
      bunyi('klik');
      this.jawabLihat(Number(b.dataset.id), b.dataset.lihat === 'izinkan');
    });

    this.elAtas.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-a]');
      if (!b) return;
      bunyi('klik');
      if (b.dataset.a === 'menu') this.bukaMenu();
      else if (b.dataset.a === 'skor') this.bukaSkor();
      else if (b.dataset.a === 'log') this.bukaLog();
      else if (b.dataset.a === 'obrolan') this.bukaObrolan(e.detail === 0);
      else if (b.dataset.a === 'penonton') this.bukaPenonton();
    });
    this.elTombol.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-a]');
      if (b) this.tekanTombol(b.dataset.a!);
    });
    this.elPetunjuk.addEventListener('click', () => this.ketukPetunjuk());
    // Penonton tidak ikut obrolan (#60): tanpa tombol 😀, sama dengan tombol 💬.
    this.cepat = this.modePenonton
      ? null
      : new CeletukCepat({
          akar,
          obrolan: this.obrolan,
          kirim: (isi) => this.app.kirim({ t: 'emote', isi }),
          alasanTolak: () => this.alasanPutus(),
          bukaObrolan: () => this.bukaObrolan(false),
          tinggiAtas: () => this.elAtas.getBoundingClientRect().bottom,
          saatKetuk: () => bunyi('klik'),
        });
    if (this.cepat) scene.saatTata = this.saatTata;
    this.elInfo.innerHTML = '<span class="info-jenis"></span><span class="info-putaran"></span>';
    if (!this.modePenonton && app.suara && app.jenis === 'online') {
      const suara = app.suara;
      const lepasTombol = pasangTombolSuara(this.elAtas, suara, () => this.alasanPutus());
      const lepasIkon = suara.dengarkan(() => this.perbaruiIkonSuara());
      this.lepasSuara = () => {
        lepasTombol();
        lepasIkon();
      };
    }

    this.timerWaktu = setInterval(() => this.detik(), 500);
    document.addEventListener('keydown', this.saatTombol);
    document.addEventListener('pointerdown', this.saatSentuh, true);

    // Tinggi bar HTML sebenarnya (ikut ukuran teks, safe area, dan isi) → ruang meja di scene.
    this.pengamatUkuran = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => this.ukurBar());
    this.pengamatUkuran?.observe(this.elAtas);
    this.pengamatUkuran?.observe(this.elAksi);

    this.tutorial = app.tutorial
      ? new Tutorial({
          akar,
          kotak: (s) => ('meja' in s ? this.scene.kotakLayar(s.meja, s.indeks) : this.kotakDom(s.dom)),
          saatBerubah: () => this.tampilkan(),
        })
      : null;

    this.pemutar = new PemutarPeristiwa({
      scene,
      nama: (i) => this.view?.pemain[i]?.nama ?? '',
      saya: () => this.saya,
      catatAksi: (pemain, teks) => this.catatAksi(pemain, teks),
      sembunyikan: (ids) => {
        ids.forEach((id) => this.disembunyikan.add(id));
        this.render();
      },
      tampakkan: (ids) => {
        ids.forEach((id) => this.disembunyikan.delete(id));
        this.render();
      },
      viewSekarang: () => this.view,
      viewBerikut: () => this.viewTertunda,
      terapkanViewBerikut: (sembunyi) => this.terapkanViewBerikut(sembunyi),
      panelMentung: (e) => this.panelMentung(e),
    });
  }

  hancurkan() {
    this.hancur = true;
    this.lepasDengarObrolan();
    this.lepasSuara?.();
    this.lepasSuara = null;
    this.modelTerakhir = null;
    // Baris obrolan yang masih menunggu animasi tetap masuk obrolan meja ini (tanpa gelembung).
    for (const [, , baris] of this.emoteTertunda.splice(0)) if (baris) this.obrolan.tambah(baris);
    this.lepasPanelObrolan?.();
    this.lepasPanelObrolan = null;
    this.lepasViewportObrolan?.();
    this.lepasViewportObrolan = null;
    this.cepat?.hancurkan();
    if (this.scene.saatTata === this.saatTata) this.scene.saatTata = null;
    if (this.modePenonton) delete document.documentElement.dataset.penonton;
    this.elLapisanMinta.remove();
    this.antrian = [];
    // Timer pemutar (mis. pelepas goyang layar sesudah mentung) dibatalkan, dan peristiwa yang sedang
    // diputar tidak lagi menyentuh scene/DOM.
    this.pemutar.hentikan();
    bersihkanSorak();
    this.ledekBesar.hancurkan();
    this.tutupLembarLedek();
    hapusLapisanLedek();
    this.timerAksi.forEach((t) => clearTimeout(t));
    this.timerTertunda.forEach((t) => clearTimeout(t));
    clearInterval(this.timerWaktu);
    if (this.timerDetak) clearInterval(this.timerDetak);
    if (this.timerJoker) clearTimeout(this.timerJoker);
    this.kunciKirim?.timer.forEach((t) => clearTimeout(t));
    this.kunciKirim = null;
    this.aksiTertunda = null;
    document.removeEventListener('keydown', this.saatTombol);
    document.removeEventListener('pointerdown', this.saatSentuh, true);
    this.pengamatUkuran?.disconnect();
    // Tutorial dimatikan dulu supaya jendela yang ditutup di bawah tidak memicu langkah berikutnya.
    this.tutorial?.hancurkan();
    this.scene.pasang(null, this);
    this.akar.innerHTML = '';
    this.akar.style.removeProperty('--tinggi-bar-atas-ukur');
    // Semua jendela meja (modal utama + dialog Skor/Log/Pintasan/peran joker/rincian) ikut ditutup,
    // supaya tidak ada jendela basi di beranda/lobi dan #ui tidak tertinggal inert.
    tutupSemuaJendela();
  }

  perbarui(info: InfoMeja | null, view: ViewPemain | null) {
    if (this.hancur) return;
    if (info) {
      this.info = info;
      // Sisa jeda relatif → waktu lokal, setiap info baru (menyamakan ulang hitung mundur).
      this.akhirLanjut = info.lanjut ? Date.now() + Math.max(0, info.lanjut.sisaMs) : null;
      this.akhirOtomatis = info.lanjutOtomatis ? Date.now() + Math.max(0, info.lanjutOtomatis.sisaMs) : null;
      this.kirimUlangSiapJokerBilaPerlu();
      this.kirimUlangSiapLanjutBilaPerlu();
    }
    if (view) {
      const nomor = this.sambunganKini();
      this.viewTerbaru = view;
      this.sambunganView = nomor;
      // Jawaban (atau keadaan baru) datang: bar aksi boleh dipakai lagi.
      this.lepasKunciKirim();
      this.nilaiAksiTertunda(view);
      if (!this.penonton) this.rapikanPengingatSusun(view);
      this.antrian.push({ v: view, nomor });
      // Sesudah view diterima (bukan menunggu antrian animasi habis): siapJoker yang hilang dikirim ulang.
      this.kirimUlangSiapJokerBilaPerlu();
      void this.putarAntrian();
    } else if (!this.sedangMemutar) this.tampilkan();
    this.tutupJendelaBasi();
  }

  /**
   * Status atau nomor sambungan berubah (main.ts memanggilnya; detik() juga memeriksa sebagai cadangan).
   * Kunci aksi yang dikirim lewat sambungan lama dilepas (jawabannya tidak akan datang lewat sambungan
   * baru), tombol jendela yang menunggu dipulihkan, dan tombol aksi ikut status sambungan.
   */
  koneksiBerubah() {
    if (this.hancur) return;
    this.cekKunciKoneksi();
    this.render();
  }

  /**
   * Pesan 'error' datang: kunci aksi dan tombol jendela yang menunggu dilepas. `dariServer` false = pesan
   * "sinyal putus" dari koneksi sendiri (pesannya tidak berangkat), jadi aksi yang belum dipastikan sampai
   * tetap diingat untuk dinilai sesudah sambung ulang.
   */
  saatError(dariServer = true) {
    if (this.hancur) return;
    if (dariServer) this.aksiTertunda = null;
    // Jawaban minta lihat yang tidak berangkat (sinyal putus): kotaknya tampil lagi supaya bisa dijawab ulang.
    if (!dariServer && this.mintaDijawab.size) {
      this.mintaDijawab.clear();
      this.renderPenonton();
    }
    if (this.kunciKirim) this.lepasKunciTanpaJawaban();
    if (this.tertunda.size) {
      this.tertunda.clear();
      this.akhiriDiminta = this.kalduDipilih = null;
      this.segarkanModalHasil();
    }
  }

  /**
   * Server baru mengonfirmasi aksi ber-id sudah diproses (diterapkan atau ditolak). Jawabannya (view, atau
   * error kalau ditolak) dikirim server LEBIH DULU dan masing-masing sudah melepas kunci. Kunci yang masih
   * terpasang untuk aksi ini berarti tidak ada jawaban lain: id-nya sudah pernah diproses (kiriman ulang
   * sesudah sambung ulang, yang dulu ditolak dan error-nya hilang bersama sambungan lama). Kunci dilepas
   * sekarang, dan kalau keadaan giliranku masih sama, pilihan/draf mulung dikembalikan supaya pemain
   * mengulang, bukan menunggu cadangan 10 dtk dengan pilihan yang sudah hilang.
   */
  aksiDiterima(id: string) {
    if (this.hancur) return;
    this.serverKonfirmasi = true;
    const a = this.aksiTertunda;
    if (a?.id !== id) return;
    this.aksiTertunda = null;
    if (!this.kunciKirim) return;
    this.lepasKunciKirim();
    if (jejakGiliran(this.viewTerbaru ?? this.view) === a.jejak) this.kembalikanPilihan(a);
    else this.lepasKunciTanpaJawaban();
  }

  /** Kartu hasil seret menunggu di titik lepas selama ini benar (lihat MejaScene.BATAS_LEPAS). */
  sedangMengirim(): boolean {
    return !!this.kunciKirim;
  }

  /**
   * Keadaan meja yang sedang TAMPIL, untuk keputusan pembaruan PWA (main.ts → pembaruan.ts). View terbaru
   * dari server bisa sudah 'selesai' sementara panel mentung atau animasi akhir putaran masih diputar.
   */
  keadaanTampil(): { status: string | null; sibuk: boolean; klasemen: boolean } {
    const modal = document.getElementById('modal');
    const jendelaMenahan = !!modal?.querySelector('[data-mentung], [data-joker]');
    return {
      status: this.view?.status ?? null,
      sibuk:
        !this.hancur &&
        (this.sedangMemutar || this.animasi || this.antrian.length > 0 || this.viewTertunda !== null || jendelaMenahan || this.tungguJokerSaya()),
      klasemen: !!modal?.querySelector('[data-selesai]'),
    };
  }

  /** Putar peristiwa baru dari tiap view secara berurutan, lalu tampilkan view-nya. */
  private async putarAntrian() {
    if (this.sedangMemutar) return;
    this.sedangMemutar = true;
    try {
      while (this.antrian.length && !this.hancur) {
        const { v, nomor } = this.antrian.shift()!;
        // Hasil putaran ditinggalkan (putaran berikutnya, klasemen akhir): ledekan yang masih antri
        // atau tampil dibuang sebelum kocok & bagi, supaya tidak menutupi popup joker putaran baru.
        // Hanya saat berpindah DARI hasil putaran: view susun akhir yang masih antri di depan view
        // hasilnya tidak membuang ledekan yang sudah masuk untuk hasil itu.
        if (this.view?.status === 'putaranSelesai' && v.status !== 'putaranSelesai') this.bersihkanLedek();
        // View pertama (baru masuk) atau susulan sesudah sambung ulang (diterima lewat sambungan lain dari
        // view yang tampil, atau membawa lebih banyak peristiwa daripada satu aksi): jangan putar ulang
        // kejadian lama dengan tombol terkunci (jam giliran di server terus jalan), kecuali kocok & bagi
        // putaran yang baru dimulai. Mentung yang terlewat dikabarkan ringkas (kabarMentungTerlewat).
        const lanjutan = this.view ? v.peristiwa.filter((e) => e.id > this.idPeristiwa) : [];
        const susulan = !!this.view && this.idPeristiwa >= 0 && (nomor !== this.nomorTampil || lanjutan.length > BATAS_PERISTIWA_SATU_VIEW);
        const pertama = this.idPeristiwa < 0 || !this.view || susulan;
        if (susulan) this.kabarMentungTerlewat(v);
        // Kocok & bagi yang sudah pernah tampil di HP ini (sambung ulang cepat selagi popup joker masih
        // menunggu) tidak diputar lagi: hanya pembagian yang terlewat (keputusan 5.1).
        const calonAwal = pertama && this.info ? peristiwaAwalPerluDiputar(v, this.info.menungguJoker) : null;
        const awal = calonAwal && calonAwal.id > this.idPeristiwa ? calonAwal : null;
        const baru = pertama ? (awal ? [awal] : []) : lanjutan;
        if (baru.length) {
          this.animasi = true;
          this.render();
        }
        this.viewTertunda = v;
        this.nomorTertunda = nomor;
        for (let i = 0; i < baru.length; i++) {
          if (this.hancur) return;
          const e = baru[i];
          if (e.jenis === 'mulaiPutaran') {
            // Modal hasil putaran lalu ditutup DULU supaya kocok & bagi terlihat (popup joker menyusul).
            if (document.querySelector('#modal [data-hasil]')) tutupModal();
            await denganBatas(this.pemutar.putar(e, this.antrian.length > 2, baru[i + 1]), BATAS_BAGI_MS);
          } else await this.pemutar.putar(e, this.antrian.length > 2, baru[i + 1]);
        }
        this.viewTertunda = null;
        if (this.hancur) return;
        if (v.peristiwa.length) this.idPeristiwa = v.peristiwa[v.peristiwa.length - 1].id;
        else this.idPeristiwa = Math.max(this.idPeristiwa, 0);
        this.pasangView(v, nomor);
        this.disembunyikan.clear();
        this.animasi = false;
        this.tampilkan();
      }
    } finally {
      this.sedangMemutar = false;
      if (!this.hancur) {
        if (this.animasi) {
          this.animasi = false;
          this.render();
        }
        this.lepasEmoteTertunda();
        this.ledekBesar.berikut();
        // Antrian sudah habis: popup joker yang tadi menunggu animasi boleh muncul sekarang.
        this.bukaJokerBilaPerlu();
      }
    }
  }

  /**
   * View susulan sesudah sambung ulang: mentung yang terjadi selama putus tidak diputar ulang (panelnya
   * menahan meja), cukup sorakan singkat + pembaca layar. Rinciannya di hasil putaran dan Log. Siapa yang
   * mentung dan siapa yang kepentung memang terbuka untuk semua orang.
   */
  private kabarMentungTerlewat(v: ViewPemain) {
    const saya = v.saya;
    if (saya === null) return;
    for (const m of mentungTerlewat(this.view, v, this.idPeristiwa)) {
      const siapa = m.pemain === saya ? 'Kamu' : (v.pemain[m.pemain]?.nama ?? 'Pemain');
      const kena = m.kepentung.includes(saya);
      const t = teksMentungTerlewat(siapa, kena);
      void sorak({ judul: t.judul, sub: t.sub, gaya: kena ? 'merah' : 'emas', durasi: 1800 });
      umumkan(t.umum);
    }
  }

  /** Tampilkan view yang sedang diputar sekarang juga (dipakai pemutar untuk tahu posisi tujuan). */
  private terapkanViewBerikut(sembunyi: string[]) {
    if (this.hancur) return;
    const v = this.viewTertunda;
    if (v) this.pasangView(v, this.nomorTertunda);
    sembunyi.forEach((id) => this.disembunyikan.add(id));
    this.render();
    // View pertama: ukur bar sekarang (ResizeObserver baru melapor nanti) supaya kartu dibagi
    // langsung ke posisi akhirnya, bukan bergeser di tengah animasi.
    if (this.idPeristiwa < 0) this.ukurBar();
  }

  /** Pasang view baru (di tengah animasi atau sesudahnya). Putaran baru: keyboard mulai dari awal. */
  private pasangView(v: ViewPemain, nomor: number) {
    this.nomorTampil = nomor;
    if (this.view === v) return;
    const nomorLama = this.view?.putaran?.nomor ?? null;
    this.pertahankanUrutan(v);
    this.view = v;
    if (v.putaran && v.putaran.nomor !== nomorLama) this.mulaiPutaranKeyboard();
  }

  /**
   * Putaran baru terpasang (bisa masih di tengah kocok & bagi): pilihan dan sorotan sisa putaran lalu
   * dibuang sekarang juga, bukan nanti di tampilkan(). Jadi kartu yang dipilih dengan keyboard selagi
   * kartu dibagi tidak ikut terhapus, dan sorotan tidak tertinggal di deck/buangan putaran lalu.
   */
  private mulaiPutaranKeyboard() {
    const v = this.view!;
    const p = v.putaran!;
    this.dipilih.clear();
    this.mulung = null;
    this.pilihJumlah = false;
    this.kunciPilih = `${p.nomor}:${v.status}`;
    this.giliranLalu = p.giliran;
    this.indeksFokus = 0;
    // Sorotan belum tampak: kosongkan, panah pertama mulai dari kartu paling kiri (↑ ke deck).
    // Sedang tampak: deck kalau giliranku mengambil, selain itu kartu paling kiri.
    if (!this.modusKeyboard) this.fokus = null;
    else this.fokus = this.giliranSaya() && p.tahap === 'ambil' && p.jumlahDeck > 0 ? 'deck' : (this.deretBawah()[0] ?? null);
  }

  /** Kartu yang baru masuk tangan (dari deck atau pungutan) ditaruh di ujung kanan; urutan lain tetap. */
  private pertahankanUrutan(baru: ViewPemain) {
    const pl = this.view?.putaran;
    const pb = baru.putaran;
    if (!pl || !pb || pl.nomor !== pb.nomor) return;
    const idLama = new Set(this.tanganServer().map((k) => k.id));
    const tambah = (pb.tangan[this.saya] ?? []).filter((k) => !idLama.has(k.id)).map((k) => k.id);
    if (!tambah.length) return;
    this.urutanManual = [...this.tanganUrut().map((k) => k.id), ...tambah];
    this.urutan = 'manual';
    // Penonton: urutan hanya di memori, tidak menimpa urutan tangan pemilik HP ini.
    if (!this.penonton) simpan.setUrutanTangan(this.urutanManual);
  }

  /**
   * Panel mentung: tiap pemain langsung tahu dia kepentung atau tidak. Rincian (kartu siapa yang
   * dipungut dan dipasangkan jadi apa) dibuka kalau diklik. Selesai saat pemain menekan Lanjut.
   */
  private panelMentung(e: Extract<Peristiwa, { jenis: 'mentung' }>): Promise<void> {
    return new Promise((selesai) => {
      const v = this.viewTertunda ?? this.view;
      if (this.hancur || !v?.putaran) return selesai();
      const saya = this.saya;
      const nama = (i: number) => v.pemain[i]?.nama ?? '';
      const namaAtauKamu = (i: number) => (i === saya ? 'Kamu' : nama(i));
      // Kartu jadi yang dibentuk di giliran mentung: dari mulung terakhir + turunkan sesudahnya.
      const semua = new Map<number, Peristiwa>();
      for (const x of [...(this.view?.peristiwa ?? []), ...v.peristiwa]) semua.set(x.id, x);
      const urut = [...semua.values()].filter((x) => x.putaran === e.putaran && x.id < e.id).sort((a, b) => a.id - b.id);
      const mulung = [...urut].reverse().find((x) => x.jenis === 'mulung' && x.pemain === e.pemain);
      const idKj = new Set<string>();
      if (mulung && mulung.jenis === 'mulung') {
        mulung.idKartuJadi.forEach((id) => idKj.add(id));
        for (const x of urut) if (x.jenis === 'turunkan' && x.pemain === e.pemain && x.id > mulung.id) x.idKartuJadi.forEach((id) => idKj.add(id));
      }
      const kjGiliran = v.putaran.kartuJadi[e.pemain].filter((kj) => idKj.has(kj.id));
      const kartuDari = (pemilik: number) =>
        kjGiliran.flatMap((kj) => kj.kartu).filter((d) => d.dari === pemilik).map((d) => labelKartu(d.kartu));

      let status: string;
      if (e.pemain === saya) status = `<div class="kotak-status emas">Kamu MENTUNG! +${e.nilai}</div>`;
      else if (e.kepentung.includes(saya)) {
        status = `<div class="kotak-status merah" data-kena>Kamu KEPENTUNG −${e.nilai}
          <small>Kartumu yang dipakai: ${esc(kartuDari(saya).join(', ') || '-')}</small></div>`;
      } else status = '<div class="kotak-status aman">Kamu aman, nggak kepentung.</div>';

      const sebutan = { 2: 'DOUBLE PENTUNG!', 3: 'TRIPLE PENTUNG!', 4: 'QUADRA PENTUNG!', 5: 'PENTUNG MASSAL!' }[Math.min(e.kepentung.length, 5)];
      const lencana = [
        // Putaran kaldu (#42): nilainya sudah dikali (e.nilai), lencana cukup penanda kecil.
        e.kaldu ? `<span class="lencana emas">${esc(TEKS_KALDU.lencana)}</span>` : '',
        sebutan ? `<span class="lencana merah">${sebutan}</span>` : '',
        e.dibalik ? '<span class="lencana">↺ BALIK ARAH</span>' : e.kepentung.length ? '<span class="lencana">LOMPAT · arah tetap</span>' : '',
      ].join('');
      const daftarKepentung = e.kepentung.length
        ? e.kepentung.map((k) => `<b>${esc(namaAtauKamu(k))}</b> (${esc(kartuDari(k).join(', '))})`).join(' · ')
        : 'nggak ada';
      // Keputusan #41: pentungannya bisa beberapa joker sekaligus (semuanya sudah terbuka di meja).
      const pentungan = [e.pentungan, ...(e.pentunganLain ?? [])];
      const judul = pentungan.length > 1 ? `PENTUNG ${pentungan.length} JOKER!` : e.pentunganJoker ? 'PENTUNG JOKER!' : 'MENTUNG!';
      const namaPentungan = daftarNama(pentungan.map(namaKartu));
      const lebarPamer = lebarKartuPamer(pentungan.length);

      bukaModal(
        `<div data-mentung></div>
         <h2 class="rata-tengah">${judul}</h2>
         <p class="rata-tengah rapat">${esc(namaAtauKamu(e.pemain))} nutup pakai <b>${esc(namaPentungan)}</b> · nilai <b>${e.nilai}</b></p>
         <div class="kartu-pamer" data-kartu></div>
         ${status}
         ${lencana ? `<div class="lencana-deret">${lencana}</div>` : ''}
         <p class="redup rapat">Kepentung: ${daftarKepentung}</p>
         <details class="akordion">
           <summary tabindex="0"><span class="nama-skor"><b>Lihat kartu yang dipungut &amp; dipasangkan</b></span></summary>
           <div class="komponen">
             ${htmlKartuJadiAsal(kjGiliran, nama, saya)}
             <div class="komp"><span>Pentungan: ${esc(namaPentungan)}${e.pentunganJoker ? (pentungan.length > 1 ? ' (joker semua)' : ' (joker)') : ''}, dari ${e.pemain === saya ? 'tanganmu' : `tangan ${esc(nama(e.pemain))}`}. Pemilik kartu pentungan tidak kena karena kartu itu.</span></div>
           </div>
         </details>
         <button type="button" class="utama" data-lanjut>Lanjut</button>`,
        (dlg) => {
          const wadah = dlg.querySelector('[data-kartu]')!;
          for (const k of pentungan) wadah.appendChild(gambarKartuKeKanvas(k, lebarPamer));
          // "Kamu KEPENTUNG" ikut retak (dekoratif, di belakang tulisannya) dan menghantam masuk (CSS,
          // lamanya dari durasi()).
          const kena = dlg.querySelector<HTMLElement>('[data-kena]');
          if (kena) retakkanStatus(kena, e.id);
          dlg.querySelector('[data-lanjut]')!.addEventListener('click', () => {
            tutupModal();
            selesai();
          });
        },
        { bisaDitutup: false },
      );
      // Siapa yang kepentung sudah tampil untuk semua orang di panel ini: yang kena dapat bunyi besar,
      // yang lain cukup isyarat pelan. Getar kepentung sudah diberikan saat pukulannya mendarat
      // (efek/pemutar.ts), jadi tidak diulang di sini.
      if (e.kepentung.includes(saya)) bunyi('kepentung');
      else if (e.kepentung.length > 0) bunyi('kepentungLain');
    });
  }

  private catatAksi(pemain: number, teks: string) {
    if (this.hancur) return;
    // Aksi dalam satu giliran digabung, misalnya "mungut 9♦ · buang kartu". Hanya tampil sebentar.
    const lama = this.aksiTerakhir[pemain];
    const gabung = lama && this.timerAksi.has(pemain) && !teks.startsWith('ambil') && !teks.startsWith('mungut');
    this.aksiTerakhir = { ...this.aksiTerakhir, [pemain]: gabung ? `${lama} · ${teks}` : teks };
    const timerLama = this.timerAksi.get(pemain);
    if (timerLama) clearTimeout(timerLama);
    this.timerAksi.set(
      pemain,
      setTimeout(() => {
        const { [pemain]: _, ...sisa } = this.aksiTerakhir;
        this.aksiTerakhir = sisa;
        this.timerAksi.delete(pemain);
        this.render();
      }, 3500),
    );
    this.render();
  }

  private tampilkan() {
    if (this.hancur) return;
    const v = this.view;
    if (!v || !this.info) return;
    this.perbaruiLembarObrolan();
    const p = v.putaran;
    // Giliran/tahap berganti: buang mode mulung dan petunjuk yang basi.
    const kunci = p ? `${p.nomor}:${p.giliran}:${p.tahap}:${v.status}` : v.status;
    if (kunci !== this.kunciGiliran) {
      this.kunciGiliran = kunci;
      this.pilihJumlah = false;
      this.mulung = null;
      this.petunjuk = '';
      this.petunjukSalah = false;
    }
    // Pilihan kartu bertahan selama giliran yang sama (ambil → main), jadi kartu yang diketuk
    // selagi kartu deck masih terbang tidak hilang diam-diam. Pilihan sambil menunggu juga
    // terbawa ke giliranku. Dilepas saat giliranku berakhir, atau putaran/fase berganti.
    const kunciPilih = p ? `${p.nomor}:${v.status}` : v.status;
    const giliranKini = p ? p.giliran : null;
    if (kunciPilih !== this.kunciPilih || (this.giliranLalu === this.saya && giliranKini !== this.saya)) this.dipilih.clear();
    this.kunciPilih = kunciPilih;
    this.giliranLalu = giliranKini;
    const ids = new Set(this.tanganServer().map((k) => k.id));
    for (const id of [...this.dipilih]) if (!ids.has(id) && !this.idPungutan().has(id)) this.dipilih.delete(id);

    // Hasil putaran baru → tampilkan rinciannya.
    // jumlahPutaranSelesai, bukan riwayat.length: riwayat meja sprint dibuang awalnya (panjangnya tetap).
    if (jumlahPutaranSelesai(v) > this.hasilTerlihat && v.status !== 'putaranBerjalan') {
      this.hasilTerlihat = jumlahPutaranSelesai(v);
      if (v.status === 'selesai') this.modalSelesai();
      else this.modalHasil(v.riwayat[v.riwayat.length - 1]);
    } else if (v.status === 'selesai' && !this.selesaiDitampilkan) {
      // Misalnya semua sepakat mengakhiri dari modal hasil: ganti modal hasil dengan klasemen akhir.
      this.modalSelesai();
    } else if (v.status === 'putaranSelesai' && modalTerbuka() && document.querySelector('#modal [data-hasil]')) {
      // Perbarui modal hasil yang sedang terbuka (misalnya jumlah yang setuju mengakhiri).
      // Hanya bagian yang berubah: fokus dan posisi gulir pemain tidak direbut.
      this.modalHasil(v.riwayat[v.riwayat.length - 1]);
    }
    if (v.status === 'putaranBerjalan' && document.querySelector('[data-hasil]')) tutupModal();
    this.hasilTerlihat = Math.max(this.hasilTerlihat, jumlahPutaranSelesai(v));
    if (v.status !== 'selesai') this.selesaiDitampilkan = false;

    // Pengumuman joker: sekali di awal putaran, harus ditekan OK.
    if (!this.tungguJokerSaya() && document.querySelector('[data-joker]')) tutupModal();
    this.bukaJokerBilaPerlu();
    this.kirimUlangSiapJokerBilaPerlu();

    // Tanda giliranmu: bunyi + getar pendek.
    const giliranSaya = (this.giliranSaya() && !this.info.menungguJoker.length) || this.susunSaya();
    if (giliranSaya && !this.giliranSayaSebelumnya) {
      bunyi('giliran');
      getar('giliran');
    }
    this.giliranSayaSebelumnya = giliranSaya;
    this.umumkanKeadaan();
    this.render();
  }

  /**
   * Nama pemain untuk pembaca layar. Warga kedai diberi label "(warga kedai)", padanan ikon ☕ di
   * panel kanvas. Hanya bergantung pada jenis kursi, tidak pada kartu atau peristiwa.
   */
  private namaUntukPembaca(kursi: number): string {
    const nama = this.view?.pemain[kursi]?.nama ?? 'Pemain';
    return this.info?.kursi[kursi]?.jenis === 'bot' ? `${nama} (${PENANDA_WARGA_KEDAI.label})` : nama;
  }

  /** Umumkan pergantian giliran/fase ke pembaca layar (tanpa menyebut kartu apa pun). */
  private umumkanKeadaan() {
    const v = this.view!;
    const p = v.putaran;
    const tunggu = !!this.info?.menungguJoker.length;
    const kunci = p ? `${p.nomor}:${p.giliran}:${v.status}:${tunggu}` : v.status;
    if (kunci === this.kunciUmum) return;
    const pertama = this.kunciUmum === '';
    this.kunciUmum = kunci;
    if (pertama || !p || tunggu) return;
    if (v.status === 'susunAkhir') umumkan(this.susunSaya() ? 'Susun akhir. Turunkan kartu jadi kalau ada, lalu tekan Selesai.' : 'Susun akhir.');
    else if (v.status === 'putaranBerjalan') umumkan(p.giliran === this.saya ? 'Giliranmu.' : `Giliran ${this.namaUntukPembaca(p.giliran)}.`);
  }

  /** Popup joker dibuka setelah antrian animasi habis (bagi kartu dulu), sambutan tutorial dulu. */
  private bukaJokerBilaPerlu(paksa = false) {
    if (this.hancur || !this.tungguJokerSaya() || document.querySelector('[data-joker]')) return;
    if (this.tutorial?.tahanPopupJoker()) return;
    if (!paksa && (this.antrian.length > 0 || this.animasi)) {
      // Cadangan: kalau animasi tertahan (mis. aplikasi di latar belakang), popup tetap muncul.
      this.timerJoker ??= setTimeout(() => {
        this.timerJoker = null;
        this.bukaJokerBilaPerlu(true);
      }, 6000);
      return;
    }
    if (this.timerJoker) {
      clearTimeout(this.timerJoker);
      this.timerJoker = null;
    }
    this.modalJoker();
  }

  private sambunganKini(): number {
    return this.app.nomorSambungan?.() ?? 0;
  }

  /** OK joker sudah ditekan tapi pesannya hilang di jalan: kirim ulang (lihat perluKirimUlangSiapJoker). */
  private kirimUlangSiapJokerBilaPerlu() {
    if (this.hancur || !this.info) return;
    const sambungan = this.sambunganKini();
    const perlu = perluKirimUlangSiapJoker({
      // View terbaru yang diterima, dan hanya kalau diterima lewat sambungan sekarang: kalau putaran sudah
      // berganti selama putus, siapJoker untuk putaran lama tidak boleh menjawab popup putaran baru.
      view: this.viewTerbaru ?? this.view,
      menungguJoker: this.info.menungguJoker,
      jokerDiOk: this.jokerDiOk,
      status: this.app.statusKoneksi?.() ?? 'tersambung',
      sambungan,
      sambunganTerkirim: this.siapJokerDiSambungan,
      sambunganView: this.sambunganView,
    });
    if (!perlu) return;
    this.siapJokerDiSambungan = sambungan;
    this.app.kirim({ t: 'siapJoker', putaran: this.jokerDiOk });
  }

  /**
   * Siap jeda lanjut sudah kutekan, tapi info meja terbaru belum mencatatnya dan sambungannya sudah
   * berganti (pesannya bisa hilang di sambungan lama): kirim ulang, sekali per sambungan. Tanpa ini
   * HP-ku menulis "Menunggu host…" sementara host masih menunggu aku sampai jedanya habis. Siap yang
   * telat diabaikan meja.
   */
  private kirimUlangSiapLanjutBilaPerlu() {
    const info = this.info;
    const v = this.view;
    if (this.hancur || this.app.jenis !== 'online' || !info?.lanjut || v?.status !== 'putaranSelesai') return;
    if (this.siapLanjutDikirim !== jumlahPutaranSelesai(v) || info.kursiSaya === info.host || info.lanjut.siap.includes(this.saya)) return;
    const sambungan = this.sambunganKini();
    if ((this.app.statusKoneksi?.() ?? 'tersambung') !== 'tersambung' || sambungan === this.siapLanjutDiSambungan) return;
    this.siapLanjutDiSambungan = sambungan;
    this.app.kirim({ t: 'siapLanjut' });
  }

  private tungguJokerSaya(): boolean {
    const v = this.view;
    const p = v?.putaran;
    return !!this.info && !!p && v!.status === 'putaranBerjalan' && this.info.menungguJoker.includes(this.saya) && this.jokerDiOk !== p.nomor;
  }

  // ---------- data turunan ----------

  private get saya(): number {
    return this.view?.saya ?? 0;
  }

  private ctx(): KonteksJoker {
    const p = this.view!.putaran!;
    return { rankJoker: p.rankJoker, jokerMati: p.jokerMati };
  }

  private tanganServer(): Kartu[] {
    return this.view?.putaran?.tangan[this.saya] ?? [];
  }

  /** Fase susun akhir dan saya belum menekan Selesai. */
  private susunSaya(): boolean {
    const v = this.view;
    return v?.status === 'susunAkhir' && !v.putaran!.selesaiSusun[this.saya] && !this.info?.diambilAlihBot;
  }

  private giliranSaya(): boolean {
    const v = this.view;
    return !!v?.putaran && v.status === 'putaranBerjalan' && v.putaran.giliran === this.saya && !this.info?.diambilAlihBot;
  }

  private pungutan() {
    const p = this.view!.putaran!;
    return this.mulung ? p.buangan.slice(p.buangan.length - this.mulung.jumlah) : [];
  }

  private idPungutan(): Set<string> {
    return new Set(this.view?.putaran ? this.pungutan().map((e) => e.kartu.id) : []);
  }

  private idTerpakaiMulung(): Set<string> {
    return new Set((this.mulung?.kombinasi ?? []).flat().map((x) => x.id));
  }

  /** Tangan terurut sesuai pilihan pemain. */
  private tanganUrut(): Kartu[] {
    const t = [...this.tanganServer()];
    if (this.urutan === 'bunga') {
      t.sort((a, b) => SEMUA_BUNGA.indexOf(a.bunga) - SEMUA_BUNGA.indexOf(b.bunga) || a.rank - b.rank);
    } else if (this.urutan === 'angka') {
      t.sort((a, b) => a.rank - b.rank || SEMUA_BUNGA.indexOf(a.bunga) - SEMUA_BUNGA.indexOf(b.bunga));
    } else {
      const posisi = new Map(this.urutanManual.map((id, i) => [id, i]));
      t.sort((a, b) => (posisi.get(a.id) ?? 1e6) - (posisi.get(b.id) ?? 1e6));
    }
    return t;
  }

  private semuaKartuMulung(): Kartu[] {
    return [...this.tanganServer(), ...this.pungutan().map((e) => e.kartu)];
  }

  /**
   * Kartu yang bisa disorot keyboard di baris bawah, sesuai urutan di layar. Kartu tangan yang masih
   * terbang (dibagi, diambil dari deck) ikut, karena tempatnya sudah dipesan: panah yang ditekan
   * selagi kartu dibagi tidak tersangkut di deck/buangan.
   */
  private deretBawah(): string[] {
    const idMulung = this.idTerpakaiMulung();
    const tangan = this.tanganUrut().filter((k) => !idMulung.has(k.id));
    const pungutan = this.mulung ? this.pungutan().map((e) => e.kartu).filter((k) => !idMulung.has(k.id)) : [];
    return [...tangan, ...pungutan].map((k) => k.id);
  }

  // ---------- AksiAdegan (dari Phaser dan keyboard) ----------

  /** Nonton (#60): penonton tidak bisa menyentuh apa pun di meja. */
  private get penonton(): boolean {
    return this.modePenonton;
  }

  ketukKartu(id: string) {
    if (this.penonton) return;
    const k = this.semuaKartuMulung().find((x) => x.id === id);
    const pilih = !this.dipilih.has(id);
    if (pilih) this.dipilih.add(id);
    else this.dipilih.delete(id);
    bunyi(pilih ? 'angkat' : 'letak');
    getar('ketuk');
    this.ingatFokus(id);
    if (k) umumkan(`${pilih ? 'Dipilih' : 'Batal dipilih'}: ${namaKartu(k)}. ${this.dipilih.size} kartu terpilih.`);
    this.petunjuk = '';
    this.render();
  }

  ketukDeck() {
    if (this.penonton) return;
    this.ambilDeck();
  }

  ketukBuangan(jumlah: number) {
    if (this.penonton) return;
    if (this.mulung) return this.tolak('Lagi nyusun mulung. Batalkan dulu (✕) kalau mau ganti jumlah pungutan.', 'buangan');
    if (!this.pilihJumlah) {
      // Ketuk kartu di buangan saat giliran ambil = langsung mungut kartu itu dan semua di atasnya.
      const st = this.statusTombol().mulung;
      if (!st.aktif) return this.tolak(st.alasan, 'buangan');
    }
    this.pilihJumlah = false;
    this.mulung = { jumlah, kombinasi: [] };
    this.dipilih.clear();
    this.setPetunjuk('Pilih kartu dari tangan + pungutan, lalu tekan "Jadikan". Kartu bertanda emas wajib masuk kombinasi.');
    umumkan(`Mungut ${jumlah} kartu. Pilih kartu dari tangan dan pungutan, lalu Jadikan.`);
    this.render();
  }

  /**
   * Kartu diseret ke tumpukan buangan = buang kartu itu. Kalau kartu yang diseret ikut pilihan yang
   * mencakup seluruh tangan (2+ kartu), artinya nutup pakai semuanya (keputusan #41); kalau itu tidak
   * sah, ditolak dan kartunya kembali (tidak diam-diam jadi buang satu kartu). Selain itu, buang satu
   * kartu yang diseret seperti biasa.
   */
  lepasKeBuangan(id: string): 'abaikan' | false | void {
    if (this.penonton) return 'abaikan';
    // Aksi sebelumnya masih menunggu jawaban: kartu kembali ke tangan tanpa dianggap salah
    // ('abaikan' = scene mengembalikan kartunya tanpa goyang/kilat merah).
    if (this.kunciKirim) return 'abaikan';
    // Sambungan belum siap: tolak sebelum pilihan ditimpa (pilihan pemain aman), kartu kembali.
    const putus = this.alasanPutus();
    if (putus) {
      this.tolak(putus, id);
      this.render();
      return false;
    }
    const p = this.view?.putaran;
    if (!p || this.view?.status !== 'putaranBerjalan' || p.giliran !== this.saya || p.tahap !== 'main') {
      this.tolak(p?.tahap === 'ambil' && p.giliran === this.saya ? 'Ambil kartu dulu (dari deck atau mulung).' : 'Belum waktunya buang.', id);
      return this.render();
    }
    const tangan = this.tanganServer();
    const nutupSemua = tangan.length >= 2 && this.dipilih.has(id) && tangan.every((k) => this.dipilih.has(k.id));
    if (nutupSemua) {
      const s = this.statusTombol().buang;
      if (!s.aktif) {
        // Pilihan dibiarkan; false = scene mengembalikan kartu yang diseret dengan goyang.
        this.tolak(s.alasan, 'tangan');
        this.render();
        return false;
      }
      this.buang(id);
      return this.render();
    }
    this.dipilih = new Set([id]);
    this.buang();
    this.render();
  }

  geserKartu(id: string, indeksBaru: number) {
    // Penonton tidak mengubah urutan tangan (urutan tersimpan di HP-nya milik tangannya sendiri).
    if (this.penonton) return;
    const t = this.tanganUrut().map((k) => k.id);
    const lama = t.indexOf(id);
    if (lama < 0) return;
    t.splice(lama, 1);
    t.splice(indeksBaru, 0, id);
    this.urutanManual = t;
    this.urutan = 'manual';
    simpan.setUrutanTangan(t);
    this.render();
  }

  ketukKombinasi(indeks: number) {
    if (this.penonton || !this.mulung) return;
    this.mulung.kombinasi.splice(indeks, 1);
    this.setPetunjuk('Kombinasi dibatalkan.');
    umumkan('Kombinasi dibatalkan.');
    this.render();
  }

  // ---------- umpan balik ----------

  /** Aksi tidak sah: goyang sasaran, bunyi + getar tolak, alasan di petunjuk dan pembaca layar. */
  private tolak(alasan: string, sasaran: string) {
    if (!alasan) return;
    this.setPetunjuk(alasan, true);
    this.scene.tolak(sasaran);
    bunyi('tolak');
    getar('tolak');
    umumkan(alasan);
    this.periksaBilaTertahan(alasan);
  }

  /**
   * Aksi ditolak karena sambungan belum siap padahal statusnya tersambung: socket baru sudah terbuka, tapi
   * keadaan meja darinya belum datang ('gabung' tak berjawab). Periksa sekarang (cek cepat: 5 dtk tanpa
   * kabar = sambung ulang), jangan menunggu watchdog 20 dtk sementara jam giliran jalan. Hanya saat pemain
   * bertindak, supaya jaringan yang sekadar lambat tidak disambung ulang terus tanpa sebab.
   */
  private periksaBilaTertahan(alasan: string) {
    if (alasan === TEKS_KONEKSI.nyambung && this.app.jenis === 'online' && this.app.statusKoneksi?.() === 'tersambung') {
      this.app.periksaKoneksi?.();
    }
  }

  /** Sasaran goyang untuk tombol yang ditolak. */
  private sasaranTombol(a: string): string {
    if (a === 'ambil') return 'deck';
    if (a === 'mulung') return 'buangan';
    if (a === 'buang' && this.dipilih.size === 1) return [...this.dipilih][0];
    return 'tangan';
  }

  // ---------- aksi ----------

  /**
   * Meja online yang sambungannya belum siap untuk aksi: socket tidak terbuka, status bukan tersambung, atau
   * keadaan meja dari sambungan sekarang belum datang (sesudah sambung ulang, view lama bisa basi). Kosong =
   * siap. Offline selalu siap. Memilih dan mengurutkan kartu tetap boleh; pilihan pemain tidak disentuh.
   */
  private alasanPutus(): string {
    if (this.app.jenis !== 'online') return '';
    const status = this.app.statusKoneksi?.() ?? 'tersambung';
    if (status !== 'tersambung' || this.app.siapKirim?.() === false) return TEKS_KONEKSI.nyambung;
    if (this.sambunganView !== this.sambunganKini()) return TEKS_KONEKSI.nyambung;
    return '';
  }

  /**
   * Kirim aksi giliran. Bar aksi dikunci sampai jawabannya datang (lihat pasangKunciKirim), supaya tombol
   * yang ditekan dua kali / pintasan yang ditahan tidak mengirim aksi yang sama berulang. Ambil deck tidak
   * melepas pilihan: kartu yang sudah dipilih tetap terpilih di tahap main.
   * Sambungan belum siap: ditolak di depan (false), pilihan dan draf mulung tetap utuh. Online, tiap aksi
   * diberi id acak; server baru menjawab `aksiDiterima` dan tidak menerapkan id yang sama dua kali.
   */
  private kirimAksi(aksi: AksiKlien, mulung: Mulung | null = null): boolean {
    const putus = this.alasanPutus();
    if (putus) {
      this.tolak(putus, aksi.jenis === 'ambilDeck' ? 'deck' : 'tangan');
      this.render();
      return false;
    }
    // Kunci dipasang SEBELUM kirim: offline, view jawabannya bisa datang di dalam kirim() itu sendiri.
    this.pasangKunciKirim();
    this.jenisDikirim = aksi.jenis;
    let id: string | undefined;
    if (this.app.jenis === 'online') {
      id = idAcak();
      this.aksiTertunda = {
        id,
        aksi,
        waktu: Date.now(),
        jejak: jejakGiliran(this.viewTerbaru ?? this.view),
        nomor: this.sambunganKini(),
        dikirimUlang: false,
        pilihan: [...this.dipilih],
        mulung,
      };
    }
    if (aksi.jenis !== 'ambilDeck') this.dipilih.clear();
    this.app.kirim(id ? { t: 'aksi', aksi, id } : { t: 'aksi', aksi });
    this.render();
    return true;
  }

  /**
   * Kunci bar aksi sesudah aksi dikirim. Lepas saat jawaban datang (view), server menolak (error), atau
   * sambungan berubah. Sesudah BATAS_AKSI_MS tanpa jawaban: tetap terkunci dengan "Masih mengirim…" dan
   * sambungan diperiksa sekarang juga. Cadangan akhir BATAS_KUNCI_MS.
   */
  private pasangKunciKirim() {
    this.lepasKunciKirim();
    const k: KunciKirim = { nomor: this.sambunganKini(), status: this.app.statusKoneksi?.() ?? 'tersambung', lama: false, timer: [] };
    k.timer.push(
      setTimeout(() => {
        if (this.kunciKirim !== k || this.hancur) return;
        k.lama = true;
        this.setPetunjuk(TEKS_KONEKSI.masihMengirim);
        this.render();
        this.app.periksaKoneksi?.();
      }, BATAS_AKSI_MS),
      setTimeout(() => {
        if (this.kunciKirim === k && !this.hancur) this.lepasKunciTanpaJawaban();
      }, BATAS_KUNCI_MS),
    );
    this.kunciKirim = k;
  }

  /** Jawaban datang (view): lepas kunci. Petunjuk "Masih mengirim…" tidak boleh menempel. */
  private lepasKunciKirim() {
    const k = this.kunciKirim;
    if (!k) return;
    k.timer.forEach((t) => clearTimeout(t));
    this.kunciKirim = null;
    if (this.petunjuk === TEKS_KONEKSI.masihMengirim) this.petunjuk = '';
  }

  /**
   * Kunci lepas tanpa view jawaban (ditolak server, sambungan berganti, atau cadangan akhir): petunjuk
   * "Mulung dikirim…"/"Masih mengirim…" sudah tidak benar, tombol dihidupkan lagi.
   */
  private lepasKunciTanpaJawaban() {
    this.lepasKunciKirim();
    if (this.petunjuk === TEKS_KONEKSI.mulungDikirim) this.petunjuk = '';
    this.render();
  }

  /** Kunci aksi yang dikirim lewat sambungan yang sudah putus/berganti: jawabannya tidak akan datang. */
  private cekKunciKoneksi() {
    const k = this.kunciKirim;
    if (k && (k.nomor !== this.sambunganKini() || k.status !== (this.app.statusKoneksi?.() ?? 'tersambung'))) this.lepasKunciTanpaJawaban();
    // Tombol jendela (kocok/akhiri/kaldu) yang dikirim lewat sambungan lama juga dipulihkan.
    const basi = [...this.tertunda.keys()].filter((kunci) => !this.sedangDikirim(kunci));
    if (!basi.length) return;
    basi.forEach((kunci) => this.tertunda.delete(kunci));
    this.segarkanModalHasil();
  }

  /**
   * View baru diterima selagi ada aksi online yang belum dipastikan sampai.
   * - Sambungan sama: sidik giliran berubah = aksinya sudah diterapkan.
   * - Sambungan baru (sesudah putus): sidik berubah = sudah diterapkan atau keadaannya sudah lain (warga
   *   kedai mengambil alih, dikabarkan lewat 'masuk'), dilupakan. Sidik sama = belum diterapkan: kirim ulang
   *   SEKALI dengan id yang sama kalau server ini mengenal id aksi (pernah menjawab aksiDiterima) dan umurnya
   *   ≤ UMUR_KIRIM_ULANG_MS; selain itu pilihan/draf mulung dikembalikan dan pemain diminta mengulang.
   */
  private nilaiAksiTertunda(v: ViewPemain) {
    const a = this.aksiTertunda;
    if (!a) return;
    const nomor = this.sambunganKini();
    const berubah = jejakGiliran(v) !== a.jejak;
    if (nomor === a.nomor) {
      if (berubah) this.aksiTertunda = null;
      return;
    }
    if (berubah) {
      this.aksiTertunda = null;
      return;
    }
    const umur = Date.now() - a.waktu;
    if (!a.dikirimUlang && this.serverKonfirmasi && umur <= UMUR_KIRIM_ULANG_MS && this.app.siapKirim?.() !== false) {
      a.dikirimUlang = true;
      a.nomor = nomor;
      this.pasangKunciKirim();
      this.app.kirim({ t: 'aksi', aksi: a.aksi, id: a.id });
      return;
    }
    this.aksiTertunda = null;
    this.kembalikanPilihan(a);
  }

  /** Aksi tertunda tidak diterapkan: pilihan kartu dan draf mulung saat dikirim dikembalikan, pemain diminta mengulang. */
  private kembalikanPilihan(a: AksiTertunda) {
    this.dipilih = new Set(a.pilihan);
    if (a.mulung) {
      this.mulung = a.mulung;
      this.pilihJumlah = false;
    }
    this.setPetunjuk(TEKS_KONEKSI.belumSampai, true);
    umumkan(TEKS_KONEKSI.belumSampai);
    this.render();
  }

  private ambilDeck() {
    // Ketukan kedua selagi aksi masih dikirim (double-tap): diabaikan diam-diam, bukan "salah".
    if (this.kunciKirim) return;
    const s = this.statusTombol().ambil;
    if (!s.aktif) return this.tolak(s.alasan, 'deck');
    this.kirimAksi({ jenis: 'ambilDeck' });
  }

  /** Tentukan peran joker untuk rancangan mulung; bila ambigu tanya pemain. */
  private tentukanPeran(kartu: Kartu[], lanjut: (spek: SpesifikasiKartuJadi) => void) {
    const ctx = this.ctx();
    const opsi = opsiPeranJoker(kartu, ctx);
    if (opsi.length === 0) {
      const h = coba(() => validasiKartuJadi(kartu.map((k) => ({ kartu: k })), ctx));
      return this.tolak(h.ok ? 'Kombinasi tidak sah.' : h.pesan, 'tangan');
    }
    this.pilihPeran(opsi, lanjut);
  }

  /**
   * Satu susunan: langsung dipakai. Beberapa: pemain wajib memilih salah satu (#63). Jendelanya tanpa Batal
   * dan tidak bisa ditutup dengan Escape/ketuk latar/Back (lihat menahanKeluar), jadi membukanya tidak
   * pernah gratis: pilihannya langsung dipakai. Jendelanya baru ditutup sesudah pilihan itu terkirim;
   * `lanjut` yang mengembalikan false (sambungan belum siap) membiarkannya terbuka supaya bisa dipilih
   * lagi begitu tersambung. Kalau keadaan giliranku berubah selagi terbuka, jendelanya ditutup dari sini
   * (lihat tutupJendelaBasi) dan pilihan apa pun sesudahnya diabaikan.
   */
  private pilihPeran(opsi: readonly HasilValidasiKartuJadi[], lanjut: (spek: SpesifikasiKartuJadi) => boolean | void) {
    const keSpek = (h: HasilValidasiKartuJadi): SpesifikasiKartuJadi =>
      h.kartu.map((d) => ({ id: d.kartu.id, sebagai: d.pengganti ? d.sebagai : undefined }));
    if (opsi.length === 1) return lanjut(keSpek(opsi[0]));
    this.jendelaPeran?.tutup();
    const jejak = jejakGiliran(this.viewTerbaru ?? this.view);
    const jendela = { tutup: () => {}, jejak };
    const { tutup } = bukaDialog(
      `<h2>${esc(TEKS_TURUNKAN.judulPeran)}</h2>
       <p class="redup">${esc(TEKS_TURUNKAN.ketPeran)}</p>
       <div class="rincian">${opsi.map((o, i) => `<button type="button" data-opsi="${i}">${esc(deskripsiKartuJadi(o))}</button>`).join('')}</div>
       <p class="redup" data-status-peran role="status"></p>`,
      (dlg, tutup) =>
        dlg.querySelectorAll<HTMLElement>('[data-opsi]').forEach((b) =>
          b.addEventListener('click', () => {
            if (this.jendelaPeran !== jendela) return;
            if (this.hancur || jejakGiliran(this.viewTerbaru ?? this.view) !== jejak) return tutup();
            // Belum terkirim (sambungan belum siap): tetap terbuka, alasannya ditulis di jendela ini juga
            // (bar petunjuk tertutup jendelanya).
            if (lanjut(keSpek(opsi[Number(b.dataset.opsi)])) === false) {
              const status = dlg.querySelector<HTMLElement>('[data-status-peran]');
              if (status && this.jendelaPeran === jendela) status.textContent = this.alasanPutus();
              return;
            }
            tutup();
          }),
        ),
      {
        bisaDitutup: false,
        saatTutup: () => {
          if (this.jendelaPeran === jendela) this.jendelaPeran = null;
        },
      },
    );
    jendela.tutup = tutup;
    this.jendelaPeran = jendela;
  }

  /**
   * Jendela milik giliranku yang tidak bisa (atau tidak perlu lagi) ditutup pemain: pilih susunan joker
   * kalau keadaan giliranku sudah berubah, pengingat susun akhir kalau fasenya sudah lewat untukku.
   */
  /**
   * Jendela pilih susunan joker (#63) sedang terbuka: Back tidak boleh menawarkan keluar meja (keluar lalu
   * Lanjutkan = menutupnya tanpa memilih). Dipakai main.ts.
   */
  menahanKeluar(): boolean {
    return !this.hancur && !!this.jendelaPeran;
  }

  private tutupJendelaBasi() {
    const v = this.viewTerbaru ?? this.view;
    if (this.jendelaPeran && (jejakGiliran(v) !== this.jendelaPeran.jejak || this.info?.diambilAlihBot)) this.jendelaPeran.tutup();
    if (this.tutupPengingat && !(v?.status === 'susunAkhir' && masihGiliranku(v, this.info))) this.tutupPengingat();
  }

  private jadikanMulung() {
    if (!this.mulung) return;
    const pool = this.semuaKartuMulung();
    const kartu = pool.filter((k) => this.dipilih.has(k.id));
    if (kartu.length < 3) return this.tolak('Pilih minimal 3 kartu untuk satu kombinasi.', 'tangan');
    this.tentukanPeran(kartu, (spek) => {
      if (!this.mulung) return;
      this.mulung.kombinasi.push(spek);
      this.dipilih.clear();
      const cek = this.cekMulung();
      const pesan = cek.ok ? 'Siap. Tekan "Konfirmasi" untuk mulung.' : cek.pesan;
      this.setPetunjuk(pesan, !cek.ok);
      umumkan(pesan);
      this.render();
    });
  }

  private cekMulung() {
    const v = this.view!;
    const p = v.putaran!;
    return coba(() =>
      validasiMulung({
        tangan: this.tanganServer(),
        buangan: p.buangan,
        punyaKartuJadi: p.kartuJadi[this.saya].length > 0,
        jumlahPemain: v.pemain.length,
        jumlah: this.mulung!.jumlah,
        spesifikasi: this.mulung!.kombinasi,
        ctx: this.ctx(),
      }),
    );
  }

  private konfirmasiMulung() {
    if (!this.mulung) return;
    if (!this.mulung.kombinasi.length) return this.tolak('Susun dulu kombinasinya, lalu tekan "Jadikan".', 'tangan');
    const cek = this.cekMulung();
    if (!cek.ok) return this.tolak(cek.pesan, 'tangan');
    // Sambungan belum siap: draf mulung tetap utuh, tidak ada "Mulung dikirim".
    const putus = this.alasanPutus();
    if (putus) {
      this.tolak(putus, 'tangan');
      return this.render();
    }
    const draf = this.mulung;
    const { jumlah, kombinasi } = draf;
    this.mulung = null;
    // Petunjuk "Tekan Konfirmasi" sudah basi: beri tahu mulungnya sedang jalan (dibersihkan
    // sendiri begitu tahap berganti ke main, atau kalau kunci lepas tanpa jawaban).
    this.setPetunjuk(TEKS_KONEKSI.mulungDikirim);
    umumkan('Mulung dikirim.');
    this.kirimAksi({ jenis: 'mulung', jumlah, kartuJadi: kombinasi }, draf);
  }

  /**
   * Turunkan kartu yang dipilih (#63). Tombolnya tidak pernah mati karena isi pilihan: sah = langsung turun,
   * tidak sah = SATU pesan yang sama untuk semua alasan (alasan dari mesin aturan bisa membocorkan joker).
   * Susunan yang ditawarkan hanya yang lolos validasiTurunkan, jadi jendela pilih susunan (tanpa Batal)
   * hanya muncul kalau pilihan mana pun pasti turun.
   */
  private turunkan() {
    const s = this.statusTombol().turunkan;
    if (!s.aktif) return this.tolak(s.alasan, 'tangan');
    const kartu = this.tanganUrut().filter((k) => this.dipilih.has(k.id));
    if (kartu.length < 3) return this.tolak(TEKS_TURUNKAN.minimalTiga, 'tangan');
    const v = this.view!;
    const p = v.putaran!;
    const mode = v.status === 'susunAkhir' ? 'akhir' : p.sumberAmbil!;
    // Pungutan giliran ini (info publik di view): kembarannya tidak boleh tersisa sendirian (#53).
    const sah = opsiPeranJoker(kartu, this.ctx()).filter(
      (h) =>
        coba(() =>
          validasiTurunkan(
            this.tanganServer(),
            [h.kartu.map((d) => ({ id: d.kartu.id, sebagai: d.pengganti ? d.sebagai : undefined }))],
            p.kartuJadi[this.saya].length > 0,
            mode,
            this.ctx(),
            pungutanBerlaku(p),
          ),
        ).ok,
    );
    if (!sah.length) return this.tolak(TEKS_TURUNKAN.belumJadi, 'tangan');
    this.pilihPeran(sah, (spek) => {
      if (this.hancur || !this.view?.putaran) return;
      return this.kirimAksi({ jenis: 'turunkan', kartuJadi: [spek] });
    });
  }

  /**
   * Selesai di susun akhir (#64). Masih memegang kartu: tanya dulu, tanpa melihat isi tangan (pengingatnya
   * sama persis ada kombinasi atau tidak). Kotak "Jangan tanya lagi" berlaku sampai permainan ini selesai.
   */
  private async selesaiSusun() {
    if (this.tanganServer().length === 0 || this.tanpaPengingatSusun()) return this.kirimAksi({ jenis: 'selesaiSusun' });
    if (this.tutupPengingat) return;
    let ditutupSistem = false;
    const j = await konfirmasiRinci({
      judul: TEKS_PENGINGAT_SUSUN.judul,
      pesan: TEKS_PENGINGAT_SUSUN.pesan,
      centang: TEKS_PENGINGAT_SUSUN.centang,
      tidak: TEKS_PENGINGAT_SUSUN.kembali,
      ya: TEKS_PENGINGAT_SUSUN.selesai,
      saatBuka: (tutup) =>
        (this.tutupPengingat = () => {
          ditutupSistem = true;
          tutup();
        }),
    });
    this.tutupPengingat = null;
    if (this.hancur || ditutupSistem) return;
    if (j.centang) this.matikanPengingatSusun();
    if (!j.ya) return;
    // Pilihan pemain sudah tegas: jangan dibuang karena penghalang sesaat (animasi kartu lawan yang masih
    // jalan di belakang dialog). Yang diperiksa hanya apakah ini masih susun akhirku (sama dengan
    // tutupJendelaBasi); sambungan yang belum siap ditolak kirimAksi.
    const v = this.viewTerbaru ?? this.view;
    if (!v || v.status !== 'susunAkhir' || !masihGiliranku(v, this.info)) return;
    this.kirimAksi({ jenis: 'selesaiSusun' });
  }

  /** Kode meja untuk penanda "jangan tanya lagi" (#64). */
  private kodePermainan(): string {
    return this.info?.kode ?? '';
  }

  private tanpaPengingatSusun(): boolean {
    const t = simpan.tanpaPengingatSusun();
    return !!t && t.kode === this.kodePermainan();
  }

  private matikanPengingatSusun() {
    const kode = this.kodePermainan();
    if (kode) simpan.setTanpaPengingatSusun({ kode, riwayat: this.view ? jumlahPutaranSelesai(this.view) : 0 });
  }

  /**
   * Penanda "jangan tanya lagi" hanya untuk permainan yang sedang jalan: dibuang begitu permainannya selesai
   * atau permainan baru dimulai di meja yang sama (jumlah putaran selesai lebih sedikit dari yang pernah
   * terlihat, mis. sesudah Main lagi). Main offline baru juga membuangnya (main.ts).
   */
  private rapikanPengingatSusun(v: ViewPemain) {
    const t = simpan.tanpaPengingatSusun();
    if (!t || t.kode !== this.kodePermainan()) return;
    const selesai = jumlahPutaranSelesai(v);
    if (v.status === 'selesai' || selesai < t.riwayat) simpan.setTanpaPengingatSusun(null);
    else if (selesai > t.riwayat) simpan.setTanpaPengingatSusun({ ...t, riwayat: selesai });
  }

  /**
   * Teks penolakan server untuk ditampilkan. Turunkan yang ditolak (keadaan sudah berubah di server) memakai
   * pesan umum yang sama dengan penolakan di HP (#63), bukan alasan dari mesin aturan.
   */
  teksPenolakan(pesan: string): string {
    if (this.hancur || this.penonton || !this.kunciKirim || this.jenisDikirim !== 'turunkan') return pesan;
    return TEKS_TURUNKAN.belumJadi;
  }

  /**
   * Kartu tangan yang dipilih untuk dibuang, urut seperti di layar. `utama` (kartu yang diseret) ditaruh
   * paling depan, jadi kartu itulah `kartuId` dan sisanya `kartuIdLain`.
   */
  private idBuangDipilih(utama?: string): string[] {
    const ids = this.tanganUrut()
      .filter((k) => this.dipilih.has(k.id))
      .map((k) => k.id);
    return utama && ids.includes(utama) ? [utama, ...ids.filter((id) => id !== utama)] : ids;
  }

  /** Buang kartu yang dipilih: satu kartu seperti biasa, beberapa kartu = nutup pakai semuanya (#41). */
  private buang(utama?: string) {
    const s = this.statusTombol().buang;
    if (!s.aktif) return this.tolak(s.alasan, this.sasaranTombol('buang'));
    const [kartuId, ...kartuIdLain] = this.idBuangDipilih(utama);
    // Buang satu kartu tetap dikirim persis seperti dulu (tanpa kartuIdLain).
    this.kirimAksi(kartuIdLain.length ? { jenis: 'buang', kartuId, kartuIdLain } : { jenis: 'buang', kartuId });
  }

  private batalMulung() {
    this.pilihJumlah = false;
    this.mulung = null;
    this.dipilih.clear();
    this.petunjuk = '';
    umumkan('Mulung dibatalkan.');
    this.render();
  }

  /** Status tiap tombol beserta alasan bila nonaktif. */
  private statusTombol(): DaftarStatus {
    const v = this.view;
    const p = v?.putaran;
    const mati = (alasan: string): StatusTombol => ({ aktif: false, alasan });
    const hidup: StatusTombol = { aktif: true, alasan: '' };
    const semua = (s: StatusTombol): DaftarStatus => ({ ambil: s, mulung: s, turunkan: s, buang: s, selesai: s, mentung: false });
    if (this.animasi) return semua(mati('Tunggu sebentar, kartu masih bergerak.'));
    if (this.kunciKirim) return semua(mati(this.kunciKirim.lama ? TEKS_KONEKSI.masihMengirim : 'Sebentar, aksinya lagi diproses…'));
    // Meja online yang sambungannya belum siap (juga susun akhir: turunkan dan Selesai juga aksi).
    const putus = this.alasanPutus();
    if (putus && v?.putaran && (v.status === 'putaranBerjalan' || v.status === 'susunAkhir')) return semua(mati(putus));
    if (v?.status === 'susunAkhir' && p) {
      const alasan = this.susunSaya()
        ? ''
        : this.info?.diambilAlihBot
          ? 'Waktu habis, kartumu disusun warga kedai.'
          : 'Kamu sudah selesai menyusun.';
      // Turunkan (#63) tidak pernah bergantung pada kartu yang dipilih; sah tidaknya baru dinilai saat ditekan.
      const tutup = mati(p.mentung ? 'Sudah ada yang mentung, tinggal menyusun kartu.' : 'Deck sudah habis.');
      return {
        ambil: tutup,
        mulung: tutup,
        turunkan: alasan ? mati(alasan) : hidup,
        buang: tutup,
        selesai: alasan ? mati(alasan) : hidup,
        mentung: false,
      };
    }
    if (this.info?.menungguJoker.length) return semua(mati('Tunggu semua pemain melihat joker dulu.'));
    const bukan =
      !v || !p || v.status !== 'putaranBerjalan'
        ? 'Putaran belum berjalan.'
        : this.info?.diambilAlihBot && p.giliran === this.saya
          ? 'Waktu habis, giliranmu dijalankan warga kedai dulu, Bos.'
          : p.giliran !== this.saya
            ? `Sabar, sekarang gilirannya ${v.pemain[p.giliran].nama}.`
            : '';
    if (bukan) return semua(mati(bukan));
    const pp = p!;
    const ambilAlasan = pp.tahap !== 'ambil' ? 'Kamu sudah ambil kartu giliran ini.' : '';
    const mulungAlasan = ambilAlasan || (pp.buangan.length === 0 ? 'Buangan masih kosong, ambil dari deck dulu.' : '');
    const mainAlasan = pp.tahap !== 'main' ? 'Ambil kartu dulu (dari deck atau mulung).' : '';
    const tangan = this.tanganServer();
    const terpilih = tangan.filter((k) => this.dipilih.has(k.id));
    // Satu kartu = buang biasa. Beberapa kartu (keputusan #41, paling banyak 2 sejak #52) hanya sah untuk
    // nutup pakai dua joker; sah tidaknya, dan pesan penolakannya (termasuk pentungan yang kembaran kartu
    // pungutan giliran ini, #53), sepenuhnya dari validasiBuang mesin aturan.
    const cekBuang = ([kartuId, ...kartuIdLain]: readonly string[]) =>
      coba(() =>
        validasiBuang({
          tangan,
          punyaKartuJadi: pp.kartuJadi[this.saya].length > 0,
          sumberAmbil: pp.sumberAmbil!,
          kartuId,
          ...(kartuIdLain.length ? { kartuIdLain } : {}),
          pungutan: pungutanBerlaku(pp),
          ctx: this.ctx(),
          asJokerBolehDibuangTanpaJadi: v!.konfigurasi.asJokerBolehDibuangTanpaJadi,
        }),
      );
    let buangAlasan = mainAlasan || (terpilih.length === 0 ? 'Pilih kartu yang mau dibuang.' : '');
    if (!buangAlasan) {
      const h = cekBuang(terpilih.map((k) => k.id));
      if (!h.ok) buangAlasan = h.pesan;
    }
    // Penanda "tinggal satu kartu: buang untuk mentung" hanya dari buang SATU kartu (validasiBuang, bukan
    // hitungan sendiri). Seluruh tangan sengaja tidak pernah dicoba sebagai nutup beberapa kartu sebelum
    // pemain sendiri memilihnya: hasilnya akan membocorkan apakah sisa kartunya joker semua.
    const mentung =
      !mainAlasan &&
      tangan.some((k) => {
        const h = cekBuang([k.id]);
        return h.ok && h.nilai.mentung;
      });
    return {
      ambil: ambilAlasan ? mati(ambilAlasan) : hidup,
      mulung: mulungAlasan ? mati(mulungAlasan) : hidup,
      // Turunkan (#63): hidup di tahap main giliranku, apa pun kartu yang dipilih (lihat turunkan()).
      turunkan: mainAlasan ? mati(mainAlasan) : hidup,
      buang: buangAlasan ? mati(buangAlasan) : hidup,
      selesai: mati('Belum waktunya.'),
      mentung,
    };
  }

  private setPetunjuk(teks: string, salah = false) {
    this.petunjuk = teks;
    this.petunjukSalah = salah;
    const tampil = teks || this.petunjukBawaan();
    const kelasSalah = salah && !!teks;
    if (this.elPetunjuk.textContent === tampil && this.elPetunjuk.classList.contains('salah') === kelasSalah) return;
    this.elPetunjuk.textContent = tampil;
    // Alasan penolakan boleh tiga baris (lihat meja.css); di luar itu tetap dua baris.
    this.elPetunjuk.classList.toggle('salah', kelasSalah);
    this.tandaiPetunjukTerpotong();
  }

  /**
   * Petunjuk yang masih terpotong (layar sempit, alasan panjang) bisa diketuk untuk dibaca lengkap
   * lewat toast. Diukur hanya saat teks/kelasnya berganti (atau ukuran bar berubah) supaya render
   * biasa tidak memaksa reflow.
   */
  private tandaiPetunjukTerpotong(paksa = false) {
    const el = this.elPetunjuk;
    const teks = el.textContent ?? '';
    const kunci = `${el.classList.contains('salah')}|${teks}`;
    if (!paksa && kunci === this.petunjukTerukur) return;
    this.petunjukTerukur = kunci;
    const terpotong = !!teks && el.scrollHeight > el.clientHeight + 1;
    el.classList.toggle('terpotong', terpotong);
    if (terpotong) el.title = teks;
    else el.removeAttribute('title');
  }

  private ketukPetunjuk() {
    if (this.hancur || !this.elPetunjuk.classList.contains('terpotong')) return;
    toast(this.elPetunjuk.textContent ?? '', this.elPetunjuk.classList.contains('salah'), 6000);
  }

  private petunjukBawaan(): string {
    const v = this.view;
    const p = v?.putaran;
    if (!v || !p) return '';
    // Penonton (#60): petunjuk giliran ditulis untuk pemainnya, bukan untuk yang menonton.
    if (this.penonton) return '';
    if (v.status === 'putaranSelesai') return 'Putaran selesai. Buka hasilnya buat lihat skor.';
    if (v.status === 'selesai') return 'Permainan selesai.';
    if (this.info?.menungguJoker.length) return 'Menunggu semua pemain menekan OK di pengumuman joker…';
    if (v.status === 'susunAkhir') {
      if (this.info?.diambilAlihBot && !p.selesaiSusun[this.saya]) return 'Waktu habis, kartumu disusun warga kedai.';
      if (p.selesaiSusun[this.saya]) return 'Menunggu pemain lain selesai menyusun…';
      const sebab = p.mentung ? `${p.mentung.pemain === this.saya ? 'Kamu' : v.pemain[p.mentung.pemain].nama} mentung!` : 'Deck habis!';
      return `${sebab} Turunkan kartu jadi dari tanganmu kalau ada (tanpa mulung), lalu tekan Selesai.`;
    }
    if (this.info?.diambilAlihBot && p.giliran === this.saya) return 'Waktu habis, giliranmu dijalankan warga kedai.';
    if (p.giliran !== this.saya) return '';
    if (this.pilihJumlah) return 'Ketuk kartu di buangan: kamu mungut kartu itu dan semua di atasnya.';
    if (this.mulung) {
      return this.mulung.kombinasi.length
        ? 'Tambah kombinasi lain, atau tekan "Konfirmasi". Ketuk kombinasi untuk membatalkannya.'
        : 'Pilih kartu dari tangan + pungutan, lalu tekan "Jadikan". Kartu bertanda emas wajib masuk kombinasi.';
    }
    if (p.tahap === 'ambil') return 'Ambil satu kartu dari deck, atau mulung dari buangan.';
    if (this.statusTombol().mentung) return 'Tinggal satu kartu: buang untuk mentung!';
    return 'Turunkan kartu jadi kalau ada (boleh), lalu buang satu kartu.';
  }

  // ---------- tampilan ----------

  private render() {
    if (this.hancur) return;
    this.tutupJendelaBasi();
    const v = this.view;
    const info = this.info;
    if (!v || !info) return;
    const st = this.statusTombol();
    this.renderAtas();
    this.renderAksi(st);
    const idMulung = this.idTerpakaiMulung();
    const semua = this.semuaKartuMulung();
    this.rapikanFokus();
    const model: ModelMeja = {
      view: v,
      info,
      aksiTerakhir: this.aksiTerakhir,
      disembunyikan: this.disembunyikan,
      tangan: this.tanganUrut().filter((k) => !idMulung.has(k.id)),
      dipilih: this.dipilih,
      pilihJumlahMulung: this.pilihJumlah,
      bisaPungut: !this.penonton && !this.pilihJumlah && !this.mulung && st.mulung.aktif,
      ...(this.penonton ? { penonton: true } : {}),
      kartukuDiAtas: this.kartukuDiAtas(),
      berikutnya:
        this.giliranSaya() && v.putaran!.tahap === 'main'
          ? v.pemain[berikutnya(this.saya, v.putaran!.arah, v.pemain.length)].nama
          : null,
      mulung: this.mulung
        ? {
            jumlah: this.mulung.jumlah,
            idPaling: this.pungutan()[0].kartu.id,
            sisaPungutan: this.pungutan()
              .map((e) => e.kartu)
              .filter((k) => !idMulung.has(k.id)),
            kombinasi: this.mulung.kombinasi.map((spek) => ({
              kartu: spek.map((x) => ({
                kartu: semua.find((k) => k.id === x.id)!,
                label: x.sebagai ? `→${namaRank(x.sebagai.rank)}` : undefined,
              })),
            })),
          }
        : null,
      fokus: this.modusKeyboard ? this.fokus : null,
      ...this.modelSuara(info),
      ...(this.cepat ? { tombolCepat: true } : {}),
    };
    this.modelTerakhir = model;
    this.scene.pasang(model, this);
    this.posisikanCepat();
    this.aturDetak(model.kartukuDiAtas);
    this.tutorial?.perbarui(this.keadaanTutorial(st));
  }

  /** Ikon mic per kursi untuk panel di kanvas (0.9.0); kosong kalau suara tidak tersedia di meja ini. */
  private modelSuara(info: InfoMeja): { suara?: (KeadaanMic | null)[] } {
    const suara = this.app.suara;
    if (this.penonton || !suara?.tersedia) return {};
    const k = info.kursi.map((_, i) => suara.keadaanKursi(i));
    return k.some((x) => x !== null) ? { suara: k } : {};
  }

  /** Keadaan suara berubah (ngomong, mic, anggota): cukup ikon di panel kanvas yang digambar ulang. */
  private perbaruiIkonSuara() {
    const m = this.modelTerakhir;
    if (this.hancur || !m || !this.info) return;
    const baru = this.modelSuara(this.info);
    if (JSON.stringify(baru.suara ?? null) === JSON.stringify(m.suara ?? null)) return;
    const { suara: _, ...tanpa } = m;
    this.modelTerakhir = { ...tanpa, ...baru };
    this.scene.pasang(this.modelTerakhir, this);
  }

  private renderAtas() {
    const v = this.view!;
    const info = this.info!;
    const p = v.putaran;
    // Meja kompetisi (#51 versi 2): lencana nama kompetisinya, bukan kode meja.
    const kompetisi = this.app.jenis === 'online' ? (info.kompetisi ?? null) : null;
    const t = teksBarAtas(
      this.app.jenis === 'offline'
        ? this.app.tutorial
          ? 'Latihan'
          : '' // offline: cukup nomor putaran
        : kompetisi
          ? `🏅 ${kompetisi.nama}`
          : // Nonton (#60): penonton tidak diberi kode meja.
            this.penonton
            ? TEKS_TONTONAN.labelAtas
            : // Meja sprint: "Sprint · Putaran N" (kodenya tidak berguna, kursinya penuh warga kedai).
              info.sprint
              ? TEKS_SPRINT.labelAtas
              : `Meja ${info.kode}`,
      p ? p.nomor : null,
      v.konfigurasi.batasPutaran,
      p?.kaldu === true,
    );
    const [elJenis, elPutaran] = [...this.elInfo.children] as HTMLElement[];
    if (elJenis.textContent !== t.jenis) elJenis.textContent = t.jenis;
    elJenis.classList.toggle('lencana-kompetisi-atas', !!kompetisi);
    if (elPutaran.textContent !== t.putaran) elPutaran.textContent = t.putaran;
    this.perbaruiWaktu();
    this.perbaruiKoneksi();
    this.renderPenonton();
  }

  // ---------- nonton (#60) ----------

  /** Tombol jumlah penonton di bar atas dan kotak permintaan lihat kartu (hanya di layar pemain). */
  private renderPenonton() {
    const p = this.info?.penonton;
    const jumlah = !this.penonton && this.app.jenis === 'online' ? (p?.jumlah ?? 0) : 0;
    this.elPenonton.classList.toggle('tersembunyi', jumlah === 0);
    const dilihat = (p?.melihat?.length ?? 0) > 0;
    this.elPenonton.classList.toggle('dilihat', dilihat);
    const teks = `👀 ${jumlah}`;
    if (this.elPenonton.textContent !== teks) this.elPenonton.textContent = teks;
    const label = dilihat ? `${TEKS_TONTONAN.labelPenonton(jumlah)}. ${TEKS_TONTONAN.sedangDilihat(p!.melihat!.map((x) => x.nama))}` : TEKS_TONTONAN.labelPenonton(jumlah);
    if (this.elPenonton.getAttribute('aria-label') !== label) this.elPenonton.setAttribute('aria-label', label);

    // Permintaan: yang paling awal dulu, satu per satu. Yang sudah kujawab disembunyikan.
    const minta = this.penonton ? [] : (p?.minta ?? []).filter((x) => !this.mintaDijawab.has(x.id));
    // Yang tidak lagi ada di info boleh dilupakan.
    const masihAda = new Set((p?.minta ?? []).map((x) => x.id));
    for (const id of this.mintaDijawab) if (!masihAda.has(id)) this.mintaDijawab.delete(id);
    const m = minta[0];
    const html = m
      ? `<p>${esc(TEKS_TONTONAN.permintaan(m.nama))}</p>
         <div class="deret"><button type="button" class="kecil" data-lihat="tolak" data-id="${m.id}">${esc(TEKS_TONTONAN.tolak)}</button><button type="button" class="kecil utama" data-lihat="izinkan" data-id="${m.id}">${esc(TEKS_TONTONAN.izinkan)}</button></div>`
      : '';
    if (html === this.htmlMinta) return;
    const baru = !!m && !this.htmlMinta.includes(`data-id="${m.id}"`);
    this.htmlMinta = html;
    this.elMinta.innerHTML = html;
    this.elMinta.classList.toggle('tersembunyi', !m);
    if (baru) {
      bunyi('klik');
      umumkan(TEKS_TONTONAN.permintaan(m.nama));
    }
  }

  private jawabLihat(id: number, terima: boolean) {
    if (this.penonton || this.hancur) return;
    // Sambungan belum siap: jawabannya tidak akan sampai, jadi kotaknya tetap tampil.
    const putus = this.alasanPutus();
    if (putus) return toast(putus, true);
    this.mintaDijawab.add(id);
    this.app.kirim({ t: 'jawabLihat', penonton: id, terima });
    this.renderPenonton();
  }

  /** Dialog penonton: berapa yang menonton, siapa yang melihat kartuku, dan tombol hentikan. */
  private bukaPenonton() {
    if (this.penonton) return;
    const p = this.info?.penonton;
    const melihat = p?.melihat ?? [];
    bukaDialog(
      `<div class="kepala-dialog"><h2>${esc(TEKS_TONTONAN.judulDialogPenonton)}</h2><button type="button" class="tombol-ikon hantu tutup-dialog" data-tutup aria-label="Tutup"><span aria-hidden="true">✕</span></button></div>
       <p class="redup rapat">${esc(TEKS_TONTONAN.dialogPenontonJumlah(p?.jumlah ?? 0))}</p>
       ${
         melihat.length
           ? `<ul class="daftar">${melihat
               .map(
                 (x) =>
                   `<li class="kursi"><span class="nama"><b>${esc(x.nama)}</b></span><button type="button" class="kecil bahaya" data-hentikan="${x.id}">${esc(TEKS_TONTONAN.hentikan)}</button></li>`,
               )
               .join('')}</ul>`
           : `<p class="rapat">${esc(TEKS_TONTONAN.dialogPenontonKosong)}</p>`
       }`,
      (dlg) =>
        dlg.addEventListener('click', (e) => {
          const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-hentikan]');
          if (!b || b.disabled) return;
          bunyi('klik');
          const putus = this.alasanPutus();
          if (putus) return toast(putus, true);
          b.disabled = true;
          this.app.kirim({ t: 'hentikanLihat', penonton: Number(b.dataset.hentikan) });
          b.closest('li')?.remove();
        }),
    );
  }

  /** Detak timer: bar waktu, status koneksi, dan tutorial (jendela bisa dibuka/ditutup tanpa render). */
  private detik() {
    if (this.hancur || !this.view || !this.info) return;
    this.perbaruiWaktu();
    this.perbaruiLembarObrolan();
    this.cepat?.periksa();
    // Cadangan kalau kabar koneksiBerubah() dari aplikasi terlewat: status berganti = tombol ikut berganti.
    if (this.perbaruiKoneksi()) {
      this.cekKunciKoneksi();
      this.render();
    }
    this.detikLanjut();
    this.perbaruiHitungOtomatis();
    if (this.tutorial?.aktif) this.tutorial.perbarui(this.keadaanTutorial(this.statusTombol()));
  }

  /**
   * Bar waktu giliran. Batas dari server (jam server); jam HP dikoreksi dengan selisih jam yang diukur dari
   * pong (hanya kalau selisihnya jelas lebih besar dari ketelitiannya, lihat koneksi.ts). Lebar paling
   * banyak 100%. Giliranku yang sedang dijalankan warga kedai: bar disembunyikan (waktunya sudah lewat).
   */
  private perbaruiWaktu() {
    const el = this.elWaktu;
    const info = this.info;
    if (!info) return;
    const batas = info.batasWaktu;
    const detik = info.pengaturan.detikGiliran;
    const v = this.view;
    const st = v?.status;
    const p = v?.putaran;
    const milikku = !!p && (st === 'putaranBerjalan' ? p.giliran === this.saya : st === 'susunAkhir' && !p.selesaiSusun[this.saya]);
    if (!batas || !detik || (st !== 'putaranBerjalan' && st !== 'susunAkhir') || (info.diambilAlihBot && milikku)) {
      el.classList.add('tersembunyi');
      return;
    }
    const sekarang = Date.now() + (this.app.selisihJam?.() ?? 0);
    const sisa = Math.max(0, batas - sekarang);
    el.classList.remove('tersembunyi');
    el.classList.toggle('mendesak', sisa < 10_000);
    (el.firstElementChild as HTMLElement).style.width = `${Math.min(100, (100 * sisa) / (detik * 1000))}%`;
    // Peringatan sekali per giliran untuk pembaca layar.
    if (sisa < 10_000 && sisa > 0 && (this.giliranSaya() || this.susunSaya()) && this.peringatanWaktu !== this.kunciGiliran) {
      this.peringatanWaktu = this.kunciGiliran;
      umumkan('Waktumu tinggal 10 detik, Bos.');
    }
  }

  /** Lencana koneksi di bar atas. True kalau statusnya berubah sejak terakhir digambar. */
  private perbaruiKoneksi(): boolean {
    const s = this.app.statusKoneksi?.() ?? 'tersambung';
    if (s === this.statusKoneksi) return false;
    const lama = this.statusKoneksi;
    this.statusKoneksi = s;
    const el = this.elKoneksi;
    el.className = `status-koneksi ${s}${s === 'tersambung' ? ' tersembunyi' : ''}`;
    el.innerHTML = `<span class="titik" aria-hidden="true"></span><span class="teks">${LABEL_KONEKSI[s]}</span>`;
    el.setAttribute('aria-label', `Koneksi: ${LABEL_KONEKSI[s].replace('…', '')}`);
    // Status pertama juga dimasukkan (diam-diam): kalau meja dibuka saat putus, "Tersambung lagi." tetap muncul.
    const kabar = this.kabarKoneksi.status(s);
    if (lama !== null && kabar) umumkan(PENGUMUMAN_KONEKSI[kabar]);
    return true;
  }

  /** Ukur tinggi bar HTML sebenarnya lalu beri tahu scene supaya kartu tidak tertutup bar. */
  private ukurBar() {
    if (this.hancur) return;
    const atas = Math.ceil(this.elAtas.getBoundingClientRect().height);
    const bawah = Math.ceil(this.elAksi.getBoundingClientRect().height);
    if (!atas || !bawah) return;
    this.akar.style.setProperty('--tinggi-bar-atas-ukur', `${atas}px`);
    this.elLapisanMinta.style.setProperty('--tinggi-bar-atas-ukur', `${atas}px`);
    this.scene.aturRuang(atas, bawah);
    // Lebar berubah (putar layar, ukuran teks): petunjuk mungkin jadi (tidak) terpotong.
    this.tandaiPetunjukTerpotong(true);
  }

  private kotakDom(selektor: string): KotakLayar | null {
    const el = this.akar.querySelector(selektor);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return r.width && r.height ? { x: r.left, y: r.top, w: r.width, h: r.height } : null;
  }

  /** Isi penunjuk langkah dan deret tombol untuk keadaan sekarang. */
  private susunBar(st: DaftarStatus): { langkah: string; isi: string } {
    const v = this.view!;
    const p = v.putaran;
    const info = this.info!;
    const terpilih = this.tanganServer().filter((k) => this.dipilih.has(k.id));
    const hidup: StatusTombol = { aktif: true, alasan: '' };
    const mati = (alasan: string): StatusTombol => ({ aktif: false, alasan });
    const tombol = (a: string, label: string, s: StatusTombol, kelas: string) => {
      const huruf = HURUF_AKSI[a];
      return `<button type="button" data-a="${a}" class="${kelas}${s.aktif ? '' : ' mati'}" aria-disabled="${!s.aktif}"${
        s.alasan ? ` title="${esc(s.alasan)}" data-alasan="${esc(s.alasan)}"` : ''
      }${huruf ? ` aria-keyshortcuts="${huruf}"` : ''}><span class="label">${label}</span>${huruf ? `<kbd aria-hidden="true">${huruf}</kbd>` : ''}</button>`;
    };
    const namaUrut = this.urutan === 'angka' ? 'angka' : this.urutan === 'bunga' ? 'bunga' : 'urut';
    // Nama aksesibel diawali teks yang terlihat (WCAG 2.5.3: pengguna kontrol suara menyebut yang
    // tertulis). Ikon ⇅ digambar lewat CSS (.ikon-urut) supaya tidak ikut jadi "teks terlihat".
    const labelUrut =
      this.urutan === 'angka'
        ? 'Angka: kartu diurutkan menurut angka, ganti ke bunga'
        : this.urutan === 'bunga'
          ? 'Bunga: kartu diurutkan menurut bunga, ganti ke angka'
          : 'Urut kartu (sekarang susunan sendiri)';
    const urut = `<button type="button" data-a="urut" class="ikon" aria-label="${labelUrut}" aria-keyshortcuts="U"><span class="ikon-urut" aria-hidden="true"></span><small aria-hidden="true">${namaUrut}</small></button>`;
    const labelTurunkan = `Turunkan${terpilih.length >= 3 ? ` (${terpilih.length})` : ''}`;
    const tunggu = (label: string, alasan: string) => `${urut}${tombol('-', label, mati(alasan), 'utama')}`;

    if (v.status === 'susunAkhir') {
      const langkah = this.susunSaya()
        ? '<span class="aktif">Susun akhir: turunkan, lalu Selesai</span>'
        : `<span>${info.diambilAlihBot && !p!.selesaiSusun[this.saya] ? 'Kartumu disusun warga kedai' : 'Menunggu yang lain selesai menyusun'}</span>`;
      return { langkah, isi: `${urut}${tombol('turunkan', labelTurunkan, st.turunkan, 'kedua')}${tombol('selesai', 'Selesai', st.selesai, 'utama')}` };
    }
    if (v.status !== 'putaranBerjalan' || !p) {
      if (!v.riwayat.length) return { langkah: '', isi: tunggu('Menunggu putaran…', 'Putaran belum dimulai.') };
      return { langkah: '', isi: tombol('hasil', v.status === 'selesai' ? 'Klasemen akhir' : 'Hasil putaran', hidup, 'utama penuh') };
    }
    if (info.menungguJoker.length) {
      return { langkah: '<span>Menunggu semua lihat joker</span>', isi: tunggu('Tunggu sebentar', st.ambil.alasan) };
    }
    if (p.giliran === this.saya && info.diambilAlihBot) {
      return { langkah: '<span>Giliranmu dijalankan warga kedai</span>', isi: tunggu('Dijalankan warga kedai', st.ambil.alasan) };
    }
    if (p.giliran !== this.saya) {
      // Tanpa pil "Giliran X": bingkai panel yang jalan (dan 'lagi mikir…' di panelnya) sudah cukup.
      return { langkah: '', isi: tunggu('Tunggu giliranmu', st.ambil.alasan) };
    }

    // Giliranku. Penunjuk langkah: ① Ambil → ② Turunkan (boleh) → ③ Buang.
    const di = p.tahap === 'ambil' ? 1 : 2;
    const kelas = (n: number) => (n < di ? 'selesai' : n === di || (di === 2 && n === 3) ? 'aktif' : '');
    const langkah = `<span class="${kelas(1)}">① Ambil</span><i aria-hidden="true">→</i><span class="${kelas(2)}">② Turunkan <small>(boleh)</small></span><i aria-hidden="true">→</i><span class="${kelas(3)}">③ Buang</span>`;

    if (this.pilihJumlah) {
      const maks = maksimalMulung(v.pemain.length, p.buangan.length);
      return {
        langkah,
        isi: `${tombol('batal', 'Batal', hidup, 'kedua')}${tombol('-', 'Ketuk kartu di buangan', mati(`Ketuk kartu di buangan, atau tekan angka 1–${maks}.`), 'utama')}`,
      };
    }
    if (this.mulung) {
      const cek = this.mulung.kombinasi.length ? this.cekMulung() : { ok: false };
      const pilihMulung = this.semuaKartuMulung().filter((k) => this.dipilih.has(k.id)).length;
      // Jadikan hanya menyusun draf di HP ini (tidak mengirim apa pun), jadi tetap boleh selagi menyambung;
      // Konfirmasi yang mengirim ikut status sambungan.
      const putus = this.alasanPutus();
      return {
        langkah,
        isi: `${tombol('batal', '✕', hidup, 'ikon')}${tombol('jadikan', `Jadikan${pilihMulung ? ` (${pilihMulung})` : ''}`, pilihMulung >= 3 ? hidup : mati('Pilih minimal 3 kartu.'), 'kedua')}${tombol(
          'konfirmasi',
          'Konfirmasi mulung',
          !cek.ok ? mati('Susun dulu kombinasinya.') : putus ? mati(putus) : hidup,
          'utama',
        )}`,
      };
    }
    if (p.tahap === 'ambil') {
      return { langkah, isi: `${urut}${tombol('mulung', 'Mulung', st.mulung, 'kedua')}${tombol('ambil', 'Ambil deck', st.ambil, 'utama')}` };
    }
    // Beberapa kartu dipilih (keputusan #41): sah = pasti nutup. Tidak pernah menyebut joker; alasan
    // penolakannya dari validasiBuang.
    const labelBuang =
      terpilih.length === 1
        ? st.mentung && st.buang.aktif
          ? `Mentung pakai ${labelKartu(terpilih[0])}!`
          : `Buang ${labelKartu(terpilih[0])}`
        : terpilih.length > 1
          ? st.buang.aktif
            ? `Mentung pakai ${terpilih.length} kartu!`
            : `Buang ${terpilih.length} kartu`
          : st.mentung
            ? 'Pilih kartu buat mentung'
            : 'Pilih kartu';
    return { langkah, isi: `${urut}${tombol('turunkan', labelTurunkan, st.turunkan, 'kedua')}${tombol('buang', labelBuang, st.buang, 'utama')}` };
  }

  /** Tulis ulang bar aksi hanya bila isinya berubah; fokus tombol dikembalikan berdasarkan data-a. */
  private renderAksi(st: DaftarStatus) {
    const { langkah, isi } = this.penonton ? this.susunBarPenonton() : this.susunBar(st);
    if (langkah !== this.htmlLangkah) {
      this.htmlLangkah = langkah;
      this.elLangkah.innerHTML = langkah;
    }
    if (isi !== this.htmlTombol) {
      const aktif = document.activeElement as HTMLElement | null;
      const a = aktif && this.elTombol.contains(aktif) ? aktif.dataset.a : undefined;
      this.htmlTombol = isi;
      this.elTombol.innerHTML = isi;
      if (a) {
        const ganti =
          this.elTombol.querySelector<HTMLElement>(`[data-a="${a}"]`) ??
          this.elTombol.querySelector<HTMLElement>('button.utama') ??
          this.elTombol.querySelector<HTMLElement>('button');
        ganti?.focus({ preventScroll: true });
      }
    }
    this.setPetunjuk(this.petunjuk, this.petunjukSalah);
  }

  /** Nonton (#60): bar bawah penonton, siapa yang kartunya dilihat dan tombol berhenti. */
  private susunBarPenonton(): { langkah: string; isi: string } {
    const nama = this.view?.pemain[this.saya]?.nama ?? '';
    return {
      langkah: `<span class="langkah-penonton">${esc(TEKS_TONTONAN.melihat(nama))}</span>`,
      isi: `<button type="button" data-a="berhentiLihat">${esc(TEKS_TONTONAN.berhentiLihat)}</button>`,
    };
  }

  /** Tombol bar aksi ditekan (klik, sentuh, atau pintasan keyboard). */
  private tekanTombol(a: string) {
    if (this.hancur || !this.view) return;
    if (this.penonton) {
      if (a !== 'berhentiLihat') return;
      bunyi('klik');
      return this.app.berhentiLihat?.();
    }
    const b = this.elTombol.querySelector<HTMLElement>(`[data-a="${a}"]`);
    if (!b) return;
    // Aksi sebelumnya belum dijawab: tekan ulang (double-tap / tombol ditahan) diabaikan diam-diam.
    if (this.kunciKirim && a !== 'urut') return;
    if (b.getAttribute('aria-disabled') === 'true') return this.tolak(b.dataset.alasan ?? '', this.sasaranTombol(a));
    bunyi('klik');
    const v = this.view;
    switch (a) {
      case 'ambil':
        return this.ambilDeck();
      case 'mulung':
        this.pilihJumlah = true;
        this.dipilih.clear();
        this.petunjuk = '';
        umumkan(`Pilih jumlah pungutan: ketuk kartu di buangan atau tekan angka 1 sampai ${maksimalMulung(v.pemain.length, v.putaran?.buangan.length ?? 0)}.`);
        return this.render();
      case 'batal':
        return this.batalMulung();
      case 'jadikan':
        return this.jadikanMulung();
      case 'konfirmasi':
        return this.konfirmasiMulung();
      case 'turunkan':
        return this.turunkan();
      case 'buang':
        return this.buang();
      case 'selesai':
        return void this.selesaiSusun();
      case 'urut':
        this.urutan = this.urutan === 'bunga' ? 'angka' : 'bunga';
        umumkan(`Kartu diurutkan menurut ${this.urutan}.`);
        return this.render();
      case 'hasil':
        return v.status === 'selesai' ? this.modalSelesai() : this.modalHasil(v.riwayat[v.riwayat.length - 1]);
    }
  }

  // ---------- keyboard ----------

  private tombolKeyboard(e: KeyboardEvent) {
    if (this.hancur || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !this.view) return;
    // Penonton (#60): pintasan meja semuanya aksi pemain; tombol HTML tetap bisa dipakai lewat Tab.
    if (this.penonton) return;
    // Jendela terbuka: keyboard milik jendela itu (dom.ts mengurus Tab/Escape).
    if (adaJendelaTerbuka()) return;
    // Baki tombol 😀 terbuka: Esc menutupnya, pintasan meja lain mati selama itu.
    if (this.cepat?.terbuka) {
      if (e.key === 'Escape') {
        e.preventDefault();
        this.cepat.tutup(true);
      }
      return;
    }
    // Lembar obrolan menutupi meja: pintasan meja mati, Esc (juga dari isian pesan) menutup lembar.
    if (this.lembarObrolan) {
      if (e.key === 'Escape') {
        e.preventDefault();
        this.tutupObrolan(true);
      }
      return;
    }
    const t = e.target as HTMLElement | null;
    if (t?.closest('input, textarea, select, [contenteditable="true"], .tutorial')) return;
    const diTombol = !!t?.closest('button');

    const arah = PANAH[e.key];
    if (arah) {
      e.preventDefault();
      // Lepas fokus tombol supaya Spasi/Enter berikutnya mengetuk kartu yang disorot.
      if (diTombol && this.akar.contains(t)) t!.closest('button')!.blur();
      return this.geserSorotan(arah);
    }
    // Tombol yang ditahan (auto-repeat) hanya berlaku untuk panah; aksi lain sekali per tekan.
    if (e.repeat) {
      if (PINTASAN_HURUF[e.key.toLowerCase()] || /^[1-9]$/.test(e.key) || ((e.key === ' ' || e.key === 'Enter') && !diTombol)) e.preventDefault();
      return;
    }
    switch (e.key) {
      case 'Enter':
      case ' ':
        if (diTombol || !this.modusKeyboard || !this.fokus) return;
        e.preventDefault();
        return this.ketukSorotan();
      case 'Escape': {
        if (this.pilihJumlah || this.mulung) return this.batalMulung();
        if (this.dipilih.size) {
          this.dipilih.clear();
          umumkan('Semua pilihan dilepas.');
          return this.render();
        }
        if (this.modusKeyboard) {
          this.modusKeyboard = false;
          return this.render();
        }
        return;
      }
      case 'Backspace':
      case 'Delete':
        if (!this.mulung?.kombinasi.length) return;
        e.preventDefault();
        return this.ketukKombinasi(this.mulung.kombinasi.length - 1);
      case '?':
        e.preventDefault();
        return this.bukaPintasan();
    }
    if (/^[1-9]$/.test(e.key)) return this.mungutAngka(Number(e.key));
    const a = PINTASAN_HURUF[e.key.toLowerCase()];
    if (!a) return;
    e.preventDefault();
    if (this.elTombol.querySelector(`[data-a="${a}"]`)) return this.tekanTombol(a);
    // Tombolnya tidak ada di keadaan ini: jelaskan kenapa.
    const st = this.statusTombol();
    const peta: Partial<Record<string, StatusTombol>> = { ambil: st.ambil, mulung: st.mulung, turunkan: st.turunkan, buang: st.buang, selesai: st.selesai };
    const s = peta[a];
    const alasan =
      this.mulung || this.pilihJumlah
        ? 'Selesaikan atau batalkan mulung dulu (Esc).'
        : s && !s.aktif
          ? s.alasan
          : 'Pintasan itu belum bisa dipakai sekarang.';
    this.tolak(alasan, this.sasaranTombol(a));
  }

  /** Angka 1–9 di giliran ambil = mungut sejumlah kartu teratas (sama dengan mengetuk kartunya). */
  private mungutAngka(n: number) {
    const v = this.view!;
    const p = v.putaran;
    if (!p || (!this.pilihJumlah && !this.statusTombol().mulung.aktif) || this.mulung) return;
    const maks = maksimalMulung(v.pemain.length, p.buangan.length);
    if (n > maks) return this.tolak(`Paling banyak mungut ${maks} kartu.`, 'buangan');
    this.ketukBuangan(n);
  }

  /** Sasaran baris tengah yang sekarang tidak berguna untukku (lihat `geserFokus`). */
  private tengahMati(): string[] {
    const p = this.view?.putaran;
    if (!p) return [...TENGAH];
    const mati: string[] = [];
    if (!this.giliranSaya() || p.tahap !== 'ambil' || !p.jumlahDeck) mati.push('deck');
    if (!p.jumlahBuangan) mati.push('buangan');
    return mati;
  }

  private geserSorotan(arah: ArahFokus) {
    const deret = this.deretBawah();
    const mati = this.tengahMati();
    const fokusMati = !!this.fokus && mati.includes(this.fokus);
    // Biasanya tekan panah pertama (setelah Esc/sentuhan) hanya menampilkan lagi sorotan lama. Sorotan
    // di deck/buangan yang tidak berguna langsung digeser: kalau belum tampak, dianggap belum ada
    // (panah apa pun mulai dari tangan); kalau tampak, ↓/Home/End membawanya ke tangan.
    const asal = fokusMati && !this.modusKeyboard ? null : this.fokus;
    const geser = this.modusKeyboard || !asal;
    const baru = geser ? geserFokus(asal, arah, deret, this.indeksFokus, mati) : this.fokus;
    this.modusKeyboard = true;
    this.fokus = baru;
    if (baru && !diTengah(baru)) this.indeksFokus = Math.max(0, deret.indexOf(baru));
    this.umumkanSorotan();
    this.render();
  }

  private ingatFokus(id: string) {
    const i = this.deretBawah().indexOf(id);
    if (i < 0) return;
    this.fokus = id;
    this.indeksFokus = i;
  }

  /** Sorotan yang kartunya sudah tidak ada (dibuang/dijadikan) pindah ke kartu terdekat. */
  private rapikanFokus() {
    if (!this.fokus || diTengah(this.fokus)) return;
    const deret = this.deretBawah();
    if (deret.includes(this.fokus)) return;
    this.fokus = deret.length ? deret[Math.min(this.indeksFokus, deret.length - 1)] : 'deck';
  }

  private umumkanSorotan() {
    const f = this.fokus;
    const p = this.view?.putaran;
    if (!f || !p) return;
    if (f === 'deck') return umumkan(`Deck, ${p.jumlahDeck} kartu.`);
    if (f === 'buangan') {
      const st = this.statusTombol().mulung;
      const maks = maksimalMulung(this.view!.pemain.length, p.buangan.length);
      return umumkan(`Tumpukan buangan, ${p.jumlahBuangan} kartu.${st.aktif && !this.mulung ? ` Enter untuk mungut kartu teratas, angka 1–${maks} untuk mungut lebih.` : ''}`);
    }
    const deret = this.deretBawah();
    const k = this.semuaKartuMulung().find((x) => x.id === f);
    if (!k) return;
    const pungutan = this.idPungutan().has(f) ? 'Pungutan, ' : '';
    umumkan(`${pungutan}${namaKartu(k)}${this.dipilih.has(f) ? ', dipilih' : ''}. ${deret.indexOf(f) + 1} dari ${deret.length}.`);
  }

  private ketukSorotan() {
    const f = this.fokus;
    if (!f) return;
    if (f === 'deck') return this.ketukDeck();
    if (f === 'buangan') return this.mulung ? this.tolak('Lagi nyusun mulung. Batalkan dulu (✕) kalau mau ganti jumlah pungutan.', 'buangan') : this.ketukBuangan(1);
    this.ketukKartu(f);
  }

  private bukaPintasan() {
    bunyi('klik');
    bukaDialog(
      `<div class="kepala-dialog"><h2>Pintasan keyboard</h2><button type="button" class="tombol-ikon hantu tutup-dialog" data-tutup aria-label="Tutup"><span aria-hidden="true">✕</span></button></div>
       <p class="redup rapat">Main tanpa mouse: sorot kartu dengan panah, ketuk dengan Spasi atau Enter.</p>
       <table class="skor pintasan">
         <tbody>${DAFTAR_PINTASAN.map((x) => `<tr><th scope="row"><kbd>${esc(x.tombol)}</kbd></th><td class="kiri">${esc(x.arti)}</td></tr>`).join('')}</tbody>
       </table>
       <div class="kaki-dialog"><button type="button" class="utama" data-tutup>Siap</button></div>`,
      undefined,
      { label: 'Pintasan keyboard' },
    );
  }

  // ---------- tutorial ----------

  private keadaanTutorial(st: DaftarStatus): KeadaanTutorial {
    const v = this.view!;
    const p = v.putaran;
    const saya = this.saya;
    const lawanJadi = p ? v.pemain.findIndex((_, i) => i !== saya && p.kartuJadi[i].length > 0) : -1;
    return {
      status: v.status,
      menungguJoker: !!this.info?.menungguJoker.length,
      giliranku: this.giliranSaya(),
      tahap: p?.tahap ?? null,
      bisaMulung: st.mulung.aktif,
      adaBuangan: !!p?.buangan.length,
      sedangMulung: this.pilihJumlah || !!this.mulung,
      habisMulung: p?.sumberAmbil === 'buangan',
      adaMentung: !!p?.mentung,
      susunSaya: this.susunSaya(),
      giliranLawan: p && v.status === 'putaranBerjalan' && p.giliran !== saya ? p.giliran : null,
      lawanBerkartuJadi: lawanJadi >= 0 ? lawanJadi : null,
      sibuk: this.animasi || this.sedangMemutar || adaJendelaTerbuka(),
    };
  }

  // ---------- emote ----------

  /** Tombol 😀 mengikuti kotak baris namaku di kanvas (sesudah setiap tata letak, juga resize). */
  private posisikanCepat() {
    if (this.hancur || !this.cepat) return;
    this.cepat.aturPosisi(this.modelTerakhir ? this.scene.kotakLayar('tombolCepat') : null);
  }

  /**
   * Lembar obrolan layar penuh (0.8.0, menggantikan lembar kecil 0.7.0): kepala dengan tombol "‹ Meja",
   * judul, dan siapa saja di meja; isi obrolan bergelembung; bar tulis dengan baki 😊 di bawah. Bukan
   * jendela dom.ts: antrian animasi dan popup joker tidak tertahan, dan modal (popup joker, panel
   * mentung, hasil putaran) serta dialog tetap tampil di atasnya (lapisan --z-obrolan di dalam #ui).
   * Selama terbuka bar atas dan bar aksi inert dan pintasan meja mati. Ditutup lewat "‹ Meja", spanduk
   * giliran, Esc, Back (main.ts), atau usap ke bawah di kepalanya.
   */
  private bukaObrolan(dariKeyboard: boolean) {
    if (this.penonton) return;
    if (this.lembarObrolan) return this.tutupObrolan(dariKeyboard);
    this.cepat?.tutup(false);
    const el = document.createElement('section');
    el.className = 'lembar-obrolan';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'judul-lembar-obrolan');
    el.tabIndex = -1;
    el.innerHTML = `
      <button type="button" class="spanduk-giliran" data-kembali hidden><span class="teks">${esc(TEKS_OBROLAN.giliran)}</span><span class="sisa"></span></button>
      <header class="kepala-obrolan">
        <button type="button" class="tombol-kembali" data-kembali aria-label="${esc(TEKS_OBROLAN.labelKembali)}"><span aria-hidden="true">‹</span><span aria-hidden="true">${esc(TEKS_OBROLAN.kembali)}</span></button>
        <div class="judul-obrolan"><h2 id="judul-lembar-obrolan">${esc(TEKS_OBROLAN.judul)}</h2><p class="peserta-obrolan"></p></div>
      </header>
      <div class="badan-obrolan">${htmlPanelObrolan({ idIsian: 'isian-obrolan-meja' })}</div>`;
    el.addEventListener('click', (ev) => {
      if ((ev.target as HTMLElement).closest('[data-kembali]')) this.tutupObrolan(true);
    });
    this.pasangUsapObrolan(el.querySelector<HTMLElement>('.kepala-obrolan')!);
    // Baki selalu tertutup saat lembar dibuka.
    this.obrolan.baki = false;
    // Dipasang ke dokumen dulu: gulir ke pesan terbaru (atau posisi tersimpan) tidak berefek pada elemen
    // yang belum punya tata letak.
    this.akar.appendChild(el);
    this.lembarObrolan = el;
    this.lepasPanelObrolan?.();
    this.lepasPanelObrolan = pasangPanelObrolan(el, {
      obrolan: this.obrolan,
      kirim: (isi) => this.app.kirim({ t: 'emote', isi }),
      namaSaya: () => (this.info?.kursiSaya != null ? (this.info.kursi[this.info.kursiSaya]?.nama ?? null) : null),
      alasanTolak: () => this.alasanPutus(),
      susunan: 'lembar',
      idIsian: 'isian-obrolan-meja',
    });
    this.aturViewportObrolan(el);
    this.elAtas.inert = true;
    this.elAksi.inert = true;
    if (this.cepat) this.cepat.tombol.inert = true;
    this.belumDibaca = 0;
    this.aturLencanaObrolan();
    this.elAtas.querySelector('[data-a=obrolan]')?.setAttribute('aria-expanded', 'true');
    this.perbaruiLembarObrolan();
    // Fokus pindah ke lembar. Dari keyboard langsung ke isian; dari sentuhan ke lembarnya saja supaya
    // papan ketik HP tidak muncul sendiri.
    if (dariKeyboard) el.querySelector<HTMLInputElement>('.obrolan-tulis input')!.focus();
    else el.focus({ preventScroll: true });
  }

  private tutupObrolan(kembalikanFokus: boolean) {
    this.lepasPanelObrolan?.();
    this.lepasPanelObrolan = null;
    this.lepasViewportObrolan?.();
    this.lepasViewportObrolan = null;
    this.lembarObrolan?.remove();
    this.lembarObrolan = null;
    this.elAtas.inert = false;
    this.elAksi.inert = false;
    if (this.cepat) this.cepat.tombol.inert = false;
    const b = this.elAtas.querySelector<HTMLElement>('[data-a=obrolan]');
    b?.setAttribute('aria-expanded', 'false');
    if (kembalikanFokus) b?.focus();
  }

  /**
   * Back di HP (main.ts): baki tombol 😀 atau lembar obrolan yang terbuka ditutup dulu, meja tidak
   * ditinggalkan.
   */
  tutupObrolanTerbuka(): boolean {
    // Jendela di atasnya (popup joker, panel mentung, dialog) yang memegang Back, bukan lembar di bawahnya.
    if (this.hancur || adaJendelaTerbuka()) return false;
    if (this.cepat?.terbuka) {
      this.cepat.tutup(true);
      return true;
    }
    if (!this.lembarObrolan) return false;
    this.tutupObrolan(true);
    return true;
  }

  /** Spanduk giliran (+ sisa waktu kalau meja punya batas) dan daftar peserta di kepala lembar. */
  private perbaruiLembarObrolan() {
    const el = this.lembarObrolan;
    if (!el || this.hancur) return;
    const info = this.info;
    const peserta = el.querySelector<HTMLElement>('.peserta-obrolan')!;
    const nama = (info?.kursi ?? [])
      .map((k, i) => (k.jenis === 'kosong' ? null : i === info?.kursiSaya ? TEKS_OBROLAN.kamu : k.nama))
      .filter((n): n is string => !!n);
    const teks = teksPeserta(nama);
    if (peserta.textContent !== teks) peserta.textContent = teks;

    const spanduk = el.querySelector<HTMLButtonElement>('.spanduk-giliran')!;
    const giliran = this.giliranSaya() || this.susunSaya();
    if (spanduk.hidden === giliran) spanduk.hidden = !giliran;
    let sisa = '';
    if (giliran && info?.batasWaktu && info.pengaturan.detikGiliran) {
      const sekarang = Date.now() + (this.app.selisihJam?.() ?? 0);
      sisa = teksSisaGiliran((info.batasWaktu - sekarang) / 1000);
    }
    const elSisa = spanduk.querySelector<HTMLElement>('.sisa')!;
    if (elSisa.textContent !== sisa) elSisa.textContent = sisa;
    elSisa.hidden = !sisa;
  }

  /** Usap ke bawah di kepala lembar = kembali ke meja (seperti menurunkan lembar). */
  private pasangUsapObrolan(kepala: HTMLElement) {
    let awal: { x: number; y: number; id: number } | null = null;
    kepala.addEventListener('pointerdown', (ev) => {
      if (ev.pointerType === 'mouse' && ev.button !== 0) return;
      awal = { x: ev.clientX, y: ev.clientY, id: ev.pointerId };
    });
    const selesai = (ev: PointerEvent) => {
      if (!awal || ev.pointerId !== awal.id) return;
      const dy = ev.clientY - awal.y;
      const dx = Math.abs(ev.clientX - awal.x);
      awal = null;
      if (dy > 60 && dy > dx * 1.5) {
        ev.preventDefault();
        this.tutupObrolan(false);
      }
    };
    kepala.addEventListener('pointerup', selesai);
    kepala.addEventListener('pointercancel', () => (awal = null));
  }

  /**
   * Papan ketik HP: di Chrome Android dan Safari iOS papan ketik hanya mengecilkan visual viewport,
   * jadi lembar disamakan dengan visualViewport supaya bar tulis tetap tepat di atas papan ketik.
   */
  private aturViewportObrolan(el: HTMLElement) {
    const vv = window.visualViewport;
    if (!vv) return;
    const atur = () => {
      // Hanya kalau papan ketik memang mengecilkan layar; selain itu CSS (inset 0) yang berlaku.
      const kecil = vv.height < window.innerHeight - 1;
      el.style.height = kecil ? `${vv.height}px` : '';
      el.style.top = kecil ? `${vv.offsetTop}px` : '';
      el.classList.toggle('papan-ketik', kecil);
    };
    vv.addEventListener('resize', atur);
    vv.addEventListener('scroll', atur);
    atur();
    this.lepasViewportObrolan = () => {
      vv.removeEventListener('resize', atur);
      vv.removeEventListener('scroll', atur);
    };
  }

  /** Pesan baru selagi lembar obrolan tertutup: hitung dan tampilkan di lencana tombol 💬. */
  private saatObrolan(e: PeristiwaObrolan) {
    if (this.hancur || this.penonton) return;
    if (e.jenis === 'ganti') {
      if (!this.obrolan.daftar.length) this.belumDibaca = 0;
    } else if (!e.baris.milikku && !this.lembarObrolan) this.belumDibaca++;
    this.aturLencanaObrolan();
  }

  private aturLencanaObrolan() {
    const b = this.elAtas.querySelector<HTMLElement>('[data-a=obrolan]');
    if (!b) return;
    const n = this.belumDibaca;
    const lencana = b.querySelector<HTMLElement>('.lencana-baru')!;
    lencana.classList.toggle('tersembunyi', n === 0);
    const teks = n > 9 ? '9+' : String(n);
    if (lencana.textContent !== teks) lencana.textContent = teks;
    const label = teksBelumDibaca(n);
    if (b.getAttribute('aria-label') !== label) b.setAttribute('aria-label', label);
  }

  /**
   * Hasil kompetisi permainan ini masuk (meja kompetisi, #51 versi 2): disimpan untuk klasemen akhir.
   * Kalau klasemen akhir sudah tampil, bagiannya diisi sekarang dan baris milikku diumumkan.
   */
  terimaHasilKompetisi(h: PesanHasilKompetisi) {
    if (this.hancur) return;
    this.hasilKompetisi = h;
    const wadah = document.querySelector<HTMLElement>('#modal [data-hasil-kompetisi]');
    if (!wadah || !this.selesaiDitampilkan) return;
    wadah.innerHTML = htmlHasilKompetisi(h, this.view?.saya ?? null);
    if (h.tidakDihitung === 'keluar') return umumkan(TEKS_KOMPETISI.tidakDihitungKeluar);
    const milikku = h.pemain.find((p) => p.kursi === this.view?.saya);
    if (milikku) umumkan(`${TEKS_KOMPETISI.judulHasil}: ${teksHasilKompetisi(milikku, h.minMain, h.jumlahPeringkat)}`);
  }

  /**
   * Satu putaran sprint sudah tercatat (pesan sprintHasil): disimpan. Kalau hasil putaran itu sedang
   * tampil, barisnya diganti (menang atau tidak, peringkat minggu ini) dan diumumkan.
   */
  terimaHasilSprint(h: PesanHasilSprint) {
    if (this.hancur) return;
    this.hasilSprint = h;
    const baris = document.querySelector<HTMLElement>(`#modal [data-hasil="${h.putaran}"]`)?.closest('.dialog')?.querySelector<HTMLElement>('[data-sprint-putaran]');
    if (!baris || h.putaran === undefined) return;
    const teks = teksSprintPutaran(h.putaran, h);
    if (baris.textContent === teks) return;
    baris.textContent = teks;
    umumkan(teks);
  }

  /** Baris sprint di hasil putaran `nomor` (meja sprint, bukan penonton); '' di meja lain. */
  private htmlSprintPutaran(nomor: number): string {
    if (this.app.jenis !== 'online' || this.info?.sprint !== true || this.penonton) return '';
    return `<p class="redup rapat" data-sprint-putaran aria-live="polite">${esc(teksSprintPutaran(nomor, this.hasilSprint))}</p>`;
  }

  /**
   * Emote masuk. Kalau animasi sedang berjalan, ditunda sebentar supaya tidak mendahului kejadiannya
   * (mis. celetukan "Waduh!" sebelum pentungan terbuka). `baris` = baris obrolannya: masuk obrolan
   * (dan lencana 💬) bersamaan dengan gelembungnya, jadi ikut tertunda juga.
   */
  terimaEmote(kursi: number, isi: string, baris?: BarisObrolan) {
    if (this.hancur) {
      if (baris) this.obrolan.tambah(baris);
      return;
    }
    if (this.animasi) {
      this.emoteTertunda.push([kursi, isi, baris]);
      setTimeout(() => this.lepasEmoteTertunda(), 4000);
      return;
    }
    if (baris) this.obrolan.tambah(baris);
    this.gelembung(kursi, isi);
  }

  private lepasEmoteTertunda() {
    for (const [kursi, isi, baris] of this.emoteTertunda.splice(0)) {
      if (baris) this.obrolan.tambah(baris);
      this.gelembung(kursi, isi);
    }
  }

  /**
   * Ledekan masuk (hanya di hasil putaran meja online). Untukku: tampil besar di tengah layar, di atas
   * modal hasil (antri, ketuk untuk menutup). Untuk orang lain: gelembung di kursi pengirimnya dengan
   * "→ nama sasaran", juga di atas modal. Aplikasi versi lama mengabaikan pesan ini.
   */
  terimaLedek(dari: number, ke: number, isi: string) {
    if (this.hancur || !this.view) return;
    // Meja hanya menerima ledekan selama hasil putaran. Keadaan terbaru (yang mungkin masih diantrikan di
    // belakang animasi akhir putaran) yang dipakai, jadi ledekan yang datang saat aku masih di panel
    // mentung tetap ditampung; yang datang sesudah hasil ditinggalkan dibuang.
    if ((this.antrian.at(-1)?.v ?? this.viewTertunda ?? this.view).status !== 'putaranSelesai') return;
    if (ke === this.saya && dari !== this.saya) {
      const nama = this.view.pemain[dari]?.nama ?? 'Pemain';
      this.ledekBesar.tambah(nama, isi, `${this.namaUntukPembaca(dari)} ${TEKS_LEDEK.ngeledekKamu}: ${isi}`, dari);
      return;
    }
    this.gelembung(dari, isi, ke);
  }

  /** Buang ledekan yang antri/tampil dan gelembung ledekan yang masih melayang (hasil putaran ditinggalkan). */
  private bersihkanLedek() {
    this.ledekBesar.kosongkan();
    this.tutupLembarLedek();
    document.querySelectorAll('#lapisan-ledek .gelembung').forEach((el) => el.remove());
  }

  /** Gelembung emote di kursi `kursi`. `ledekKe`: ledekan ke kursi itu (ditulis "isi → nama", di atas modal). */
  private gelembung(kursi: number, isi: string, ledekKe?: number) {
    if (this.hancur) return;
    const pos = this.scene.posisiPemain(kursi);
    const dpr = window.devicePixelRatio || 1;
    const el = document.createElement('div');
    const ledek = ledekKe !== undefined;
    const namaKe = ledek ? (this.view?.pemain[ledekKe]?.nama ?? 'Pemain') : '';
    const teks = ledek ? `${isi} → ${namaKe}` : isi;
    const emoji = !ledek && apaEmoji(isi);
    const milikku = kursi === this.saya;
    // Pesan panjang (diketik sendiri) tampil lebih lama supaya sempat dibaca.
    const panjang = teks.length > 24;
    const lama = panjang ? 4500 : 2600;
    el.className = `gelembung${emoji ? ' emoji' : ''}${milikku ? ' milikku' : ''}${panjang ? ' panjang' : ''}${ledek ? ' ledek' : ''}`;
    el.style.animationDuration = `${lama}ms`;
    el.textContent = teks;
    el.setAttribute('aria-hidden', 'true');
    const x = pos ? pos.x / dpr : window.innerWidth / 2;
    const y = pos ? pos.y / dpr : window.innerHeight / 2;
    // Jarak tepi ≈ setengah lebar gelembung supaya tidak terpotong layar. Gelembung ledekan ("isi → nama")
    // selebar pesan panjang (max-width 16rem), jadi memakai jarak yang sama.
    const tepi = panjang || ledek ? Math.min(136, window.innerWidth / 2) : 60;
    el.style.left = `${Math.min(window.innerWidth - tepi, Math.max(tepi, x))}px`;
    el.style.top = `${Math.max(40, y - (milikku ? 70 : 10))}px`;
    (ledek ? lapisanLedek() : this.akar).appendChild(el);
    if (milikku) bunyi('pop');
    else {
      bunyi('notifikasi');
      umumkan(
        ledek
          ? `${this.namaUntukPembaca(kursi)} ${TEKS_LEDEK.ngeledek} ${this.namaUntukPembaca(ledekKe)}: ${isi}`
          : `${this.namaUntukPembaca(kursi)}: ${isi}`,
      );
    }
    setTimeout(() => el.remove(), lama);
  }

  // ---------- jendela ----------

  /**
   * Pesan dari tombol jendela sedang dikirim (cegah kirim ganda) sampai dijawab, ditolak (error), sambungannya
   * berganti, atau batas waktu.
   */
  private sedangDikirim(kunci: string): boolean {
    const t = this.tertunda.get(kunci);
    if (!t) return false;
    return Date.now() - t.waktu < BATAS_KIRIM_MS && t.nomor === this.sambunganKini() && t.status === (this.app.statusKoneksi?.() ?? 'tersambung');
  }

  /** Tombol jendela yang mengirim ditekan saat sambungan belum siap: beri tahu, jangan tandai "Mengirim…". */
  private tolakJendela(): boolean {
    const alasan = this.alasanPutus();
    if (!alasan) return false;
    toast(alasan, true, 3500);
    bunyi('tolak');
    getar('tolak');
    this.periksaBilaTertahan(alasan);
    return true;
  }

  /** Modal hasil yang sedang terbuka digambar ulang (tombol yang menunggu dipulihkan). Tertutup: dibiarkan. */
  private segarkanModalHasil() {
    if (this.hancur || !document.querySelector('#modal [data-hasil]')) return;
    const v = this.view;
    if (v?.status === 'putaranSelesai') this.modalHasil(v.riwayat[v.riwayat.length - 1]);
  }

  /** Tandai tombol sedang diproses, kunci tombol sekelompoknya, lalu segarkan modal hasil kalau server diam. */
  private tandaiKirim(kunci: 'kocok' | 'akhiri' | 'kaldu', tombol: HTMLButtonElement, kelompok: Iterable<HTMLButtonElement>) {
    this.tertunda.set(kunci, { waktu: Date.now(), nomor: this.sambunganKini(), status: this.app.statusKoneksi?.() ?? 'tersambung' });
    // aria-disabled, bukan disabled: tombol yang dimatikan dengan `disabled` melepas fokus keyboard
    // ke <body> (Chrome), jadi pemain keyboard kehilangan posisinya di modal selagi menunggu.
    for (const b of kelompok) b.setAttribute('aria-disabled', 'true');
    tombol.setAttribute('aria-busy', 'true');
    tombol.textContent = this.labelSibuk(kunci);
    // DOM tombol lanjut baru saja diubah langsung, jadi tidak lagi sama dengan htmlLanjutTerpasang.
    // Tandai kotor supaya perbaruiModalHasil berikutnya (info baru atau cadangan batas waktu di bawah)
    // pasti memasang ulang tombolnya; kalau tidak, HTML non-sibuk sesudah batas waktu dianggap "sama"
    // dan tombol terkunci selamanya di "Mengocok…"/"Mengirim…".
    if (kunci === 'kocok') this.htmlLanjutTerpasang = '';
    this.timerTertunda.push(
      // Belum dijawab: periksa sambungan sekarang (socket mati ketahuan cepat), tombol tetap menunggu.
      setTimeout(() => {
        if (!this.hancur && this.sedangDikirim(kunci)) this.app.periksaKoneksi?.();
      }, BATAS_AKSI_MS),
      // Cek modal hasil yang terbuka SEKARANG, bukan tombol lama: wadah lanjut boleh sudah dipasang
      // ulang, atau modalnya ditutup lalu dibuka lagi dari "Hasil putaran" selagi masih menunggu.
      // Kalau modalnya sudah ditutup, jangan dibuka lagi tanpa diminta.
      setTimeout(() => this.segarkanModalHasil(), BATAS_KIRIM_MS + 50),
    );
  }

  /** Label tombol yang sedang menunggu. Offline langsung diproses di HP ini, jadi bukan "Mengirim…". */
  private labelSibuk(kunci: 'kocok' | 'akhiri' | 'kaldu'): string {
    if (this.app.jenis === 'offline') return kunci === 'kocok' ? 'Mengocok…' : 'Sebentar…';
    return 'Mengirim…';
  }

  /**
   * Bagian tombol "Putaran berikutnya" / pilihan pengocok di modal hasil (berubah saat kirim/host berganti).
   * Jeda lanjut (meja online): selama terkunci host melihat tombol mati dengan hitung mundur dan siapa
   * yang belum siap; pemain lain melihat tombol Siap. Angka hitung mundurnya diisi perbaruiHitungLanjut()
   * (span kosong di sini), jadi HTML ini tidak berubah tiap detik dan fokus tidak terganggu.
   */
  private htmlLanjutHasil(): string {
    return this.htmlLanjutInti() + this.htmlLanjutOtomatis();
  }

  /**
   * Meja kompetisi (#51 versi 2): satu baris "putaran berikutnya mulai sendiri dalam N detik" di bawah
   * tombol lanjut, untuk semua pemain. Angkanya diisi perbaruiHitungOtomatis() (span kosong di sini).
   */
  private htmlLanjutOtomatis(): string {
    if (this.app.jenis !== 'online' || !this.info?.kompetisi || this.akhirOtomatis === null) return '';
    return `<p class="redup rapat" data-lanjut-otomatis>${esc(TEKS_KOMPETISI.lanjutOtomatis)} <span data-hitung-otomatis></span> detik.</p>`;
  }

  private htmlLanjutInti(): string {
    const v = this.view!;
    const info = this.info!;
    const min = Math.min(...v.skor);
    const kandidat = v.skor.map((s, i) => (s === min ? i : -1)).filter((i) => i >= 0);
    const terkunci = this.lanjutTerkunci();
    if (info.kursiSaya !== info.host) {
      if (!terkunci) return '<p class="redup rapat">Menunggu host memulai putaran berikutnya…</p>';
      if (info.lanjut!.siap.includes(this.saya) || this.siapLanjutDikirim === jumlahPutaranSelesai(v)) {
        return `<p class="redup rapat" data-siap-lanjut-terkirim>${esc(TEKS_LANJUT.menungguHost)}</p>`;
      }
      return `<p class="redup rapat">${esc(TEKS_LANJUT.ajakSiap)}</p>
           <button type="button" class="utama" data-siap-lanjut>${esc(TEKS_LANJUT.siap)}</button>`;
    }
    const sibuk = this.sedangDikirim('kocok');
    const atribut = terkunci ? ' aria-disabled="true" data-terkunci-lanjut' : sibuk ? ' aria-disabled="true"' : '';
    const hitung = '<span data-hitung-lanjut></span>';
    const belum = terkunci ? `<p class="redup rapat" data-belum-siap>${esc(`${TEKS_LANJUT.belumSiap} ${daftarNama(this.belumSiapLanjut())}.`)}</p>` : '';
    if (kandidat.length > 1) {
      return `${belum}<p class="redup rapat">Skor terendah sama. Pilih pengocok berikutnya${terkunci ? ` (${hitung})` : ''}:</p>
           <div class="deret">${kandidat.map((i) => `<button type="button" data-kocok="${i}"${atribut}>${esc(v.pemain[i].nama)}</button>`).join('')}<button type="button" class="utama" data-kocok="acak"${atribut}>Acak</button></div>`;
    }
    // Satu <span> pembungkus: tombol itu flex dengan gap, jadi teks dan angka yang terpisah jadi "( 8 )".
    if (terkunci) return `${belum}<button type="button" class="utama" data-kocok="acak"${atribut}><span>${esc(TEKS_LANJUT.tombolTerkunci)} (${hitung})</span></button>`;
    return `<button type="button" class="utama" data-kocok="acak"${atribut}${sibuk ? ' aria-busy="true"' : ''}>${
      sibuk ? this.labelSibuk('kocok') : `Putaran berikutnya (${esc(v.pemain[kandidat[0]].nama)} ngocok)`
    }</button>`;
  }

  /** Jeda lanjut masih mengunci tombol host (menurut info terakhir dan jam HP sejak info itu diterima). */
  private lanjutTerkunci(): boolean {
    return (
      this.app.jenis === 'online' &&
      !!this.info?.lanjut &&
      this.akhirLanjut !== null &&
      Date.now() < this.akhirLanjut &&
      this.view?.status === 'putaranSelesai'
    );
  }

  /** Nama pemain manusia lain yang ditunggu jeda lanjut tapi belum menekan Siap (urutan kursi). */
  private belumSiapLanjut(): string[] {
    const info = this.info!;
    const siap = info.lanjut?.siap ?? [];
    return info.kursi.flatMap((k, i) =>
      k.jenis === 'manusia' && k.terhubung && i !== info.host && !siap.includes(i) ? [this.view?.pemain[i]?.nama ?? k.nama] : [],
    );
  }

  /** Angka hitung mundur mulai sendiri meja kompetisi di modal hasil (detik, dibulatkan ke atas, paling kecil 1). */
  private perbaruiHitungOtomatis() {
    if (this.akhirOtomatis === null) return;
    const n = String(Math.max(1, Math.ceil((this.akhirOtomatis - Date.now()) / 1000)));
    document.querySelectorAll<HTMLElement>('#modal [data-hitung-otomatis]').forEach((x) => {
      if (x.textContent !== n) x.textContent = n;
    });
  }

  /** Angka hitung mundur jeda lanjut di modal hasil (detik, dibulatkan ke atas, paling kecil 1). */
  private perbaruiHitungLanjut() {
    this.perbaruiHitungOtomatis();
    const el = document.querySelectorAll<HTMLElement>('#modal [data-hitung-lanjut]');
    if (!el.length) return;
    const n = String(this.akhirLanjut === null ? 1 : Math.max(1, Math.ceil((this.akhirLanjut - Date.now()) / 1000)));
    el.forEach((x) => {
      if (x.textContent !== n) x.textContent = n;
    });
  }

  /** Detak jeda lanjut: hitung mundur jalan; begitu habis (jam HP), modal hasil membuka tombol host. */
  private detikLanjut() {
    if (this.akhirLanjut === null) return;
    if (Date.now() < this.akhirLanjut) return this.perbaruiHitungLanjut();
    this.akhirLanjut = null;
    this.segarkanHasil();
  }

  /** Perbarui modal hasil putaran kalau sedang terbuka (tanpa membukanya kalau sudah ditutup). */
  private segarkanHasil() {
    this.segarkanLembarLedek();
    const v = this.view;
    if (this.hancur || v?.status !== 'putaranSelesai' || !document.querySelector('#modal [data-hasil]')) return;
    this.modalHasil(v.riwayat[v.riwayat.length - 1]);
  }

  /**
   * Manusia lain yang terhubung di meja online: calon sasaran ledekan. Offline, latihan, dan penonton:
   * tidak ada. Warga kedai tidak pernah jadi sasaran.
   */
  private calonLedek(): number[] {
    const info = this.info;
    if (!info || this.app.jenis !== 'online' || this.app.tutorial || this.penonton) return [];
    return info.kursi.flatMap((k, i) => (k.jenis === 'manusia' && k.terhubung && i !== this.saya ? [i] : []));
  }

  /** Hasil putaran yang modalnya sedang terbuka (dan masih hasil terbaru), selain itu null. */
  private hasilTerbuka(): HasilPutaran | null {
    const v = this.view;
    if (this.hancur || v?.status !== 'putaranSelesai') return null;
    const h = v.riwayat[v.riwayat.length - 1];
    return h && document.querySelector(`#modal [data-hasil="${h.nomor}"]`) ? h : null;
  }

  private jatahLedekHabis(h: HasilPutaran): boolean {
    return this.ledekTerkirim.putaran === h.nomor && this.ledekTerkirim.jumlah >= MAKS_LEDEK_PER_PUTARAN;
  }

  /** Sasaran ledekan sekarang: pilihanku di putaran ini kalau masih ada, selain itu bawaan. */
  private sasaranLedekKini(h: HasilPutaran, calon: number[]): number | null {
    const pilih = this.sasaranLedek;
    if (pilih && pilih.putaran === h.nomor && calon.includes(pilih.kursi)) return pilih.kursi;
    return sasaranLedekBawaan(h, this.saya, calon);
  }

  private namaLedek(kursi: number): string {
    return this.view?.pemain[kursi]?.nama ?? 'Pemain';
  }

  /** Baris "Ledek 😏 Nama" di kaki modal hasil putaran ('' kalau offline atau tidak ada manusia lain). */
  private htmlLedekHasil(h: HasilPutaran): string {
    return htmlBarisLedek({
      calon: this.calonLedek().map((kursi) => ({ kursi, nama: this.namaLedek(kursi) })),
      habis: this.jatahLedekHabis(h),
    });
  }

  /**
   * Lembar Ledek dari bawah, di atas modal hasil (lewat bukaDialog, AGENTS.md: jendela di atas modal
   * utama). Sekali ketuk langsung terkirim dan lembarnya tetap terbuka. Kalau sudah terbuka, hanya
   * sasarannya yang diganti.
   */
  private bukaLembarLedek(h: HasilPutaran, kursi: number) {
    const calon = this.calonLedek();
    if (this.penonton || !calon.includes(kursi) || !this.hasilTerbuka()) return;
    this.sasaranLedek = { putaran: h.nomor, kursi };
    if (this.lembarLedek) {
      this.segarkanLembarLedek();
      return;
    }
    const isi = this.htmlIsiLembar(h, calon, kursi);
    const p = bukaDialog(
      htmlLembarLedek(this.namaLedek(kursi), isi),
      (dlg) => {
        // Lembar menempel di bawah layar; tirainya tanpa blur (ringan di HP lemah).
        dlg.parentElement?.classList.add('latar-lembar');
        dlg.addEventListener('click', (ev) => {
          const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('button');
          if (!b || this.hancur || this.penonton) return;
          const hasil = this.hasilTerbuka();
          if (!hasil || hasil.nomor !== this.lembarLedek?.putaran) return this.tutupLembarLedek();
          if (b.dataset.ledekKe !== undefined) {
            bunyi('klik');
            this.sasaranLedek = { putaran: hasil.nomor, kursi: Number(b.dataset.ledekKe) };
            this.segarkanLembarLedek();
          } else if (b.dataset.ledekIsi !== undefined) {
            if (b.getAttribute('aria-disabled') === 'true' || this.tolakJendela()) return;
            // Sasarannya yang sedang tertulis di lembar: kalau orang itu baru saja putus, tidak dikirim ke
            // orang lain diam-diam; lembarnya disegarkan dulu (pindah sasaran atau tertutup).
            const ke = Number(dlg.dataset.ke);
            if (!this.calonLedek().includes(ke)) return this.segarkanLembarLedek();
            this.kirimLedek(hasil, ke, b.dataset.ledekIsi);
          }
        });
      },
      {
        kelas: 'lembar-ledek',
        saatTutup: () => {
          this.lembarLedek = null;
          this.ledekBesar.berikut();
        },
      },
    );
    p.dialog.dataset.ke = String(kursi);
    this.lembarLedek = { putaran: h.nomor, dialog: p.dialog, tutup: p.tutup, htmlIsi: isi };
  }

  private htmlIsiLembar(h: HasilPutaran, calon: number[], sasaran: number): string {
    const baru = this.ledekBaru;
    const jeda = Date.now() < this.jedaLedekSampai;
    return htmlIsiLembarLedek({
      calon: calon.map((k) => ({ kursi: k, nama: this.namaLedek(k) })),
      sasaran,
      habis: this.jatahLedekHabis(h),
      jeda,
      baruDikirim: baru && baru.putaran === h.nomor && baru.ke === sasaran ? baru.isi : null,
    });
  }

  tutupLembarLedek() {
    const l = this.lembarLedek;
    this.lembarLedek = null;
    l?.tutup();
  }

  /**
   * Lembar Ledek yang terbuka disamakan dengan keadaan sekarang: tertutup kalau modal hasilnya sudah tidak
   * ada atau tidak ada lagi yang bisa diledek; sasaran yang putus diganti yang lain. Isinya dipasang ulang
   * hanya kalau berubah, dan fokus keyboard dipertahankan.
   */
  private segarkanLembarLedek() {
    const l = this.lembarLedek;
    if (!l) return;
    const h = this.hasilTerbuka();
    const calon = this.calonLedek();
    if (!h || h.nomor !== l.putaran || !calon.length || !l.dialog.isConnected) return this.tutupLembarLedek();
    const sasaran = this.sasaranLedekKini(h, calon)!;
    const lama = Number(l.dialog.dataset.ke);
    l.dialog.dataset.ke = String(sasaran);
    const judul = l.dialog.querySelector<HTMLElement>('[data-judul-ledek]');
    if (judul) judul.textContent = `${TEKS_LEDEK.judul} ${this.namaLedek(sasaran)}`;
    const status = l.dialog.querySelector<HTMLElement>('[data-status-ledek]');
    const baru = this.ledekBaru;
    const teksStatus = baru && baru.putaran === h.nomor && baru.ke === sasaran ? `${TEKS_LEDEK.terkirim} ${this.namaLedek(sasaran)}.` : '';
    if (status && (status.textContent !== teksStatus || lama !== sasaran)) status.textContent = teksStatus;
    const html = this.htmlIsiLembar(h, calon, sasaran);
    if (html === l.htmlIsi) return;
    l.htmlIsi = html;
    const wadah = l.dialog.querySelector<HTMLElement>('[data-lembar-isi]');
    if (!wadah) return;
    const aktif = document.activeElement;
    const fokus = aktif instanceof HTMLElement && wadah.contains(aktif) ? { ke: aktif.dataset.ledekKe, isi: aktif.dataset.ledekIsi } : null;
    wadah.innerHTML = html;
    if (!fokus) return;
    const sama = [...wadah.querySelectorAll<HTMLElement>('button')].find(
      (b) => (fokus.ke !== undefined && b.dataset.ledekKe === fokus.ke) || (fokus.isi !== undefined && b.dataset.ledekIsi === fokus.isi),
    );
    (sama ?? wadah.querySelector<HTMLElement>('button') ?? l.dialog.querySelector<HTMLElement>('[data-tutup]'))?.focus({ preventScroll: true });
  }

  /** Kirim ledekan ke `ke` (harus masih calon). */
  private kirimLedek(h: HasilPutaran, ke: number, isi: string) {
    if (!this.calonLedek().includes(ke) || Date.now() < this.jedaLedekSampai) return;
    if (this.ledekTerkirim.putaran !== h.nomor) this.ledekTerkirim = { putaran: h.nomor, jumlah: 0 };
    if (this.ledekTerkirim.jumlah >= MAKS_LEDEK_PER_PUTARAN) return;
    this.ledekTerkirim.jumlah++;
    this.jedaLedekSampai = Date.now() + JEDA_LEDEK_MS;
    this.ledekBaru = { putaran: h.nomor, ke, isi };
    this.app.kirim({ t: 'ledek', ke, isi });
    // Tiap kiriman diumumkan (baris status di lembar tidak berubah kalau orangnya sama).
    if (this.lembarLedek) umumkan(`${TEKS_LEDEK.terkirim} ${this.namaLedek(ke)}.`);
    this.timerTertunda.push(setTimeout(() => this.segarkanHasil(), JEDA_LEDEK_MS + 20));
    this.segarkanHasil();
  }

  /** Pemilih voting di modal hasil, sama dengan hitungan meja: manusia yang masih terhubung (#36). */
  private jumlahPemilih(): number {
    return this.info!.kursi.filter((k) => k.jenis === 'manusia' && k.terhubung).length;
  }

  /**
   * Meja kompetisi (keputusan pemilik 24 Okt 2026): tanpa "Akhiri permainan" dan "Putaran terakhir",
   * permainan jalan sampai batas putaran. Meja menolak keduanya; tombolnya tidak ditampilkan.
   */
  private tanpaVoting(): boolean {
    // Meja sprint juga: jalan terus sampai pemainnya Keluar.
    return this.app.jenis === 'online' && (!!this.info?.kompetisi || this.info?.sprint === true);
  }

  /** Keadaan tombol "Akhiri permainan" (voting) di modal hasil. Null di meja kompetisi (tanpa voting). */
  private keadaanAkhiri(): KeadaanVoting | null {
    if (this.tanpaVoting()) {
      this.akhiriDiminta = null;
      this.tertunda.delete('akhiri');
      return null;
    }
    const info = this.info!;
    const setuju = info.setujuAkhiri.length;
    const manusia = this.jumlahPemilih();
    const sayaSetuju = info.setujuAkhiri.includes(this.saya);
    if (this.akhiriDiminta !== null && (sayaSetuju === this.akhiriDiminta || !this.sedangDikirim('akhiri'))) {
      this.akhiriDiminta = null;
      this.tertunda.delete('akhiri');
    }
    const sibuk = this.sedangDikirim('akhiri');
    return {
      teks: sibuk ? this.labelSibuk('akhiri') : `${sayaSetuju ? 'Batal akhiri' : 'Akhiri permainan'}${manusia > 1 ? ` (${setuju}/${manusia})` : ''}`,
      setuju: sayaSetuju,
      sibuk,
    };
  }

  /**
   * Mode kaldu (#42): tombol voting "Putaran terakhir" di modal hasil, meniru "Akhiri permainan"
   * (hitungan n/m kalau ada lebih dari satu orang; offline dan meja satu orang langsung berlaku).
   * Null kalau mejanya tidak memakai mode kaldu, putaran berikutnya sudah pasti kaldu, atau mejanya
   * meja kompetisi (kaldu mulai sendiri di batas putaran, tanpa voting).
   */
  private keadaanKaldu(): KeadaanVoting | null {
    const v = this.view!;
    const info = this.info!;
    if (v.konfigurasi.modeKaldu !== true || putaranBerikutKaldu(v) || this.tanpaVoting()) {
      this.kalduDipilih = null;
      this.tertunda.delete('kaldu');
      return null;
    }
    const daftar = info.setujuKaldu ?? [];
    const manusia = this.jumlahPemilih();
    const sayaSetuju = daftar.includes(this.saya);
    if (this.kalduDipilih !== null && (sayaSetuju === this.kalduDipilih || !this.sedangDikirim('kaldu'))) {
      this.kalduDipilih = null;
      this.tertunda.delete('kaldu');
    }
    const sibuk = this.sedangDikirim('kaldu');
    return {
      teks: sibuk
        ? this.labelSibuk('kaldu')
        : `${sayaSetuju ? TEKS_KALDU.batal : TEKS_KALDU.tombol}${manusia > 1 ? ` (${daftar.length}/${manusia})` : ''}`,
      setuju: sayaSetuju,
      sibuk,
    };
  }

  /** Tombol voting di kaki modal hasil (atribut sibuk ikut dipasang). */
  private htmlTombolVoting(data: 'akhiri' | 'kaldu', k: KeadaanVoting, bahaya: boolean): string {
    return `<button type="button" data-${data} class="${bahaya ? 'bahaya' : ''}"${k.sibuk ? ' aria-disabled="true" aria-busy="true"' : ''}>${esc(k.teks)}</button>`;
  }

  /**
   * Modal hasil putaran. Kalau modal untuk putaran yang sama sudah terbuka, hanya tombol lanjut dan
   * voting akhiri yang diperbarui di tempat: fokus keyboard dan posisi gulir pemain tidak direbut
   * (dulu modal digambar ulang total dan fokus lompat ke "Putaran berikutnya").
   */
  private modalHasil(h: HasilPutaran | undefined) {
    if (this.hancur || !h) return;
    const lanjut = this.htmlLanjutHasil();
    const akhiri = this.keadaanAkhiri();
    const kaldu = this.keadaanKaldu();
    const infoKaldu = teksInfoKaldu(this.view!, h);
    const ledek = this.htmlLedekHasil(h);
    // Tombol host baru terbuka (jeda habis atau semua siap): kabari pembaca layar sekali.
    const terkunci = this.lanjutTerkunci();
    if (this.lanjutTerkunciTampil && !terkunci && this.info?.kursiSaya === this.info?.host) umumkan(TEKS_LANJUT.bisaLanjut);
    this.lanjutTerkunciTampil = terkunci;
    const ada = document.querySelector<HTMLElement>(`#modal [data-hasil="${h.nomor}"]`)?.closest<HTMLElement>('.dialog');
    if (ada) {
      this.perbaruiModalHasil(ada, lanjut, akhiri, kaldu, infoKaldu);
      this.perbaruiLedekHasil(ada, ledek);
      this.perbaruiHitungLanjut();
      this.segarkanLembarLedek();
      return;
    }

    const v = this.view!;
    // Pertahankan akordion yang sedang terbuka (modal dibuka lagi dari tombol "Hasil putaran").
    const terbuka = new Set<number>([this.saya]);
    const animasikan = this.hasilDianimasikan !== h.nomor;
    this.hasilDianimasikan = h.nomor;
    const baris = `<div data-hasil-rincian>${htmlRincianPutaran(h, (i) => v.pemain[i].nama, this.saya, terbuka)}</div>`;
    const cara = esc(teksCaraSelesai(h, (i) => v.pemain[i].nama));
    const arah = `Arah berikutnya: ${h.arahBerikutnya === 1 ? 'searah' : 'berbalik'}${h.cara === 'mentung' ? (h.dibalik ? ' (dibalik)' : ' (lompat, tetap)') : ''}.`;
    this.htmlLanjutTerpasang = lanjut;
    this.htmlLedekTerpasang = ledek;
    // Modal hasil baru (mis. view susulan yang lompat ke hasil putaran berikutnya): bukaModal mengganti
    // modal lama tanpa saatTutup-nya, jadi lembar Ledek putaran lama ditutup di sini.
    this.tutupLembarLedek();
    bukaModal(
      `<div data-hasil="${h.nomor}"></div>
       <h2>Hasil putaran ${h.nomor}</h2>
       ${this.tutorial?.htmlCatatan('skor') ?? ''}
       <p class="rapat">${cara}</p>
       ${baris}
       <p class="redup rapat">${arah}</p>
       ${this.htmlSprintPutaran(h.nomor)}
       <div class="kaki-dialog aksi-hasil">
         <div class="wadah-ledek" data-ledek-wadah>${ledek}</div>
         <p class="info-kaldu${infoKaldu ? '' : ' tersembunyi'}" data-info-kaldu>${esc(infoKaldu)}</p>
         <div class="aksi-hasil-lanjut" data-lanjut-wadah>${lanjut}</div>
         <div class="deret" data-deret-voting>
           <button type="button" data-tutup>Lihat meja</button>
           ${kaldu ? this.htmlTombolVoting('kaldu', kaldu, false) : ''}
           ${akhiri ? this.htmlTombolVoting('akhiri', akhiri, akhiri.setuju) : ''}
         </div>
       </div>`,
      (dlg) => {
        if (animasikan) {
          dlg.querySelector('[data-hasil-rincian] .rincian')?.classList.add('muncul-bertahap');
          hitungNaik(dlg.querySelector('[data-hasil-rincian]')!, durasi(700));
        }
        // Nama di baris Ledek paling banyak dua baris; disusun ulang saat lebarnya berubah.
        const wadahLedek = dlg.querySelector<HTMLElement>('[data-ledek-wadah]');
        if (wadahLedek) {
          rapikanBarisLedek(wadahLedek);
          if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => rapikanBarisLedek(wadahLedek)).observe(wadahLedek);
        }
        // Satu pendengar untuk semua tombol: isi tombol boleh diganti tanpa memasang ulang.
        dlg.addEventListener('click', (ev) => {
          const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('button');
          if (!b || this.hancur) return;
          // Penonton (#60): tombol lanjut, Siap, voting, dan ledekan disembunyikan dan tidak berbuat apa-apa.
          if (this.penonton) return;
          if (b.hasAttribute('data-terkunci-lanjut')) {
            // Tombol host masih dikunci jeda lanjut: jelaskan, jangan diam saja.
            toast(TEKS_LANJUT.tunggu);
            return;
          }
          if (b.disabled || b.getAttribute('aria-disabled') === 'true') return;
          if (b.dataset.ledekBuka !== undefined || b.hasAttribute('data-ledek-lebih')) {
            // Baris Ledek: buka lembar untuk nama itu ("+N": sasaran bawaan, nama lain dipilih di lembar).
            bunyi('klik');
            const calon = this.calonLedek();
            const ke = b.dataset.ledekBuka !== undefined ? Number(b.dataset.ledekBuka) : this.sasaranLedekKini(h, calon);
            if (ke !== null) this.bukaLembarLedek(h, ke);
          } else if (b.hasAttribute('data-siap-lanjut')) {
            if (this.tolakJendela()) return;
            bunyi('klik');
            // Sinyal putus: pesannya tidak berangkat (aplikasi memberi tahu lewat toast "coba lagi"),
            // jadi tombol Siap dibiarkan supaya bisa ditekan lagi sesudah tersambung.
            if ((this.app.statusKoneksi?.() ?? 'tersambung') === 'tersambung') {
              this.siapLanjutDikirim = jumlahPutaranSelesai(this.view!);
              this.siapLanjutDiSambungan = this.sambunganKini();
            }
            this.app.kirim({ t: 'siapLanjut' });
            this.segarkanHasil();
          } else if (b.dataset.kocok !== undefined) {
            if (this.sedangDikirim('kocok') || this.tolakJendela()) return;
            bunyi('klik');
            const k = b.dataset.kocok;
            this.tandaiKirim('kocok', b, dlg.querySelectorAll<HTMLButtonElement>('[data-kocok]'));
            this.app.kirim({ t: 'putaranBerikut', pengocok: k === 'acak' ? undefined : Number(k) });
          } else if (b.hasAttribute('data-akhiri')) {
            if (this.tanpaVoting() || this.sedangDikirim('akhiri') || this.tolakJendela()) return;
            bunyi('klik');
            const setuju = !(this.info?.setujuAkhiri.includes(this.saya) ?? false);
            this.akhiriDiminta = setuju;
            this.tandaiKirim('akhiri', b, [b]);
            this.app.kirim({ t: 'akhiri', setuju });
          } else if (b.hasAttribute('data-kaldu')) {
            // Mode kaldu (#42): setuju/batal "putaran berikutnya terakhir". Offline langsung berlaku.
            if (this.tanpaVoting() || this.sedangDikirim('kaldu') || this.tolakJendela()) return;
            bunyi('klik');
            const setuju = !(this.info?.setujuKaldu?.includes(this.saya) ?? false);
            this.kalduDipilih = setuju;
            this.tandaiKirim('kaldu', b, [b]);
            this.app.kirim({ t: 'putaranTerakhir', setuju });
          }
        });
      },
      {
        saatTutup: () => {
          this.tutupLembarLedek();
          this.tutorial?.tandai('skor');
          this.fokusKeTombolHasil();
        },
      },
    );
    this.perbaruiHitungLanjut();
  }

  /** Baris Ledek di modal hasil yang sudah terbuka: dipasang ulang hanya kalau isinya berubah; fokus dipertahankan. */
  private perbaruiLedekHasil(dlg: HTMLElement, html: string) {
    const wadah = dlg.querySelector<HTMLElement>('[data-ledek-wadah]');
    if (!wadah || html === this.htmlLedekTerpasang) return;
    this.htmlLedekTerpasang = html;
    const aktif = document.activeElement;
    const fokus = aktif instanceof HTMLElement && wadah.contains(aktif) ? { buka: aktif.dataset.ledekBuka, lebih: aktif.hasAttribute('data-ledek-lebih') } : null;
    wadah.innerHTML = html;
    rapikanBarisLedek(wadah);
    if (!fokus) return;
    const sama = [...wadah.querySelectorAll<HTMLElement>('button')].find(
      (b) => (fokus.buka !== undefined && b.dataset.ledekBuka === fokus.buka) || (fokus.lebih && b.hasAttribute('data-ledek-lebih') && !b.hidden),
    );
    (sama ?? wadah.querySelector<HTMLElement>('button:not([hidden])') ?? dlg.querySelector<HTMLElement>('[data-tutup]'))?.focus({ preventScroll: true });
  }

  /**
   * Modal hasil ditutup (Escape, ketuk latar, Back, "Lihat meja"): fokus keyboard pindah ke tombol
   * "Hasil putaran" di bar aksi, bukan lepas ke <body>. Modal ini muncul sendiri tanpa elemen pemicu,
   * jadi dom.ts tidak punya sasaran untuk mengembalikan fokus. Ditunda sampai render selesai; tidak
   * merebut fokus yang sudah dipindah ke tempat lain (mis. popup joker putaran berikutnya).
   */
  private fokusKeTombolHasil() {
    setTimeout(() => {
      if (this.hancur || adaJendelaTerbuka()) return;
      const aktif = document.activeElement;
      if (aktif && aktif !== document.body && aktif.isConnected) return;
      this.elTombol.querySelector<HTMLElement>('[data-a="hasil"]')?.focus({ preventScroll: true });
    }, 0);
  }

  /** Perbarui tombol modal hasil yang sudah terbuka tanpa menggambar ulang dialognya. */
  private perbaruiModalHasil(dlg: HTMLElement, lanjut: string, akhiri: KeadaanVoting | null, kaldu: KeadaanVoting | null, infoKaldu: string) {
    const wadah = dlg.querySelector<HTMLElement>('[data-lanjut-wadah]');
    if (wadah && lanjut !== this.htmlLanjutTerpasang) {
      const aktif = document.activeElement;
      const fokusKocok = aktif instanceof HTMLElement && wadah.contains(aktif) ? (aktif.dataset.kocok ?? '') : null;
      this.htmlLanjutTerpasang = lanjut;
      wadah.innerHTML = lanjut;
      if (fokusKocok !== null) {
        const ganti =
          wadah.querySelector<HTMLElement>(`[data-kocok="${fokusKocok}"]`) ??
          wadah.querySelector<HTMLElement>('button') ??
          dlg.querySelector<HTMLElement>('[data-tutup]');
        ganti?.focus({ preventScroll: true });
      }
    }
    const info = dlg.querySelector<HTMLElement>('[data-info-kaldu]');
    if (info) {
      if (info.textContent !== infoKaldu) info.textContent = infoKaldu;
      info.classList.toggle('tersembunyi', !infoKaldu);
    }
    // Tombol voting yang tidak berlaku lagi dibuang (misalnya "Putaran terakhir" begitu putaran
    // berikutnya pasti kaldu). Fokus jangan lepas ke <body>: pindah ke tombol lanjut (atau "Lihat meja").
    const buang = (el: HTMLButtonElement) => {
      const berfokus = el === document.activeElement;
      el.remove();
      if (berfokus) (dlg.querySelector<HTMLElement>('[data-lanjut-wadah] button') ?? dlg.querySelector<HTMLElement>('[data-tutup]'))?.focus({ preventScroll: true });
    };
    const b = dlg.querySelector<HTMLButtonElement>('[data-akhiri]');
    if (b && akhiri) this.perbaruiTombolVoting(b, akhiri, akhiri.setuju);
    else if (b) buang(b);
    const bk = dlg.querySelector<HTMLButtonElement>('[data-kaldu]');
    if (bk && !kaldu) buang(bk);
    else if (bk && kaldu) this.perbaruiTombolVoting(bk, kaldu, false);
    else if (!bk && kaldu) {
      const tempat = dlg.querySelector<HTMLButtonElement>('[data-akhiri]');
      if (tempat) tempat.insertAdjacentHTML('beforebegin', this.htmlTombolVoting('kaldu', kaldu, false));
      else dlg.querySelector('[data-deret-voting]')?.insertAdjacentHTML('beforeend', this.htmlTombolVoting('kaldu', kaldu, false));
    }
  }

  /** Teks dan atribut sibuk satu tombol voting di modal hasil yang sudah terbuka. */
  private perbaruiTombolVoting(b: HTMLButtonElement, k: KeadaanVoting, bahaya: boolean) {
    if (b.textContent !== k.teks) b.textContent = k.teks;
    b.classList.toggle('bahaya', bahaya);
    if (k.sibuk) {
      b.setAttribute('aria-disabled', 'true');
      b.setAttribute('aria-busy', 'true');
    } else {
      b.removeAttribute('aria-disabled');
      b.removeAttribute('aria-busy');
    }
  }

  private modalJoker() {
    if (this.hancur) return;
    const v = this.view!;
    const p = v.putaran!;
    const k = p.kartuDibuka;
    const nomor = p.nomor;
    const catatan = this.tutorial?.htmlCatatan('joker') ?? '';
    const label = this.tutorial?.labelTombol('joker') ?? 'OK, sudah ingat';
    bunyi('balik');
    bukaModal(
      `<div data-joker></div>
       <h2 class="rata-tengah">Putaran ${nomor} · ${p.kaldu ? TEKS_KALDU.putaran : 'Joker'}</h2>
       <p class="redup rata-tengah rapat">${esc(v.pemain[p.pengocok].nama)} ngocok dan membuka kartu:</p>
       <div class="kartu-pamer" data-kartu></div>
       <p class="rata-tengah rapat">Semua kartu <b>${esc(namaRank(k.rank))}</b> jadi joker putaran ini.</p>
       <p class="redup rata-tengah rapat">Ingat baik-baik, kartu ini tidak ditampilkan lagi.</p>
       ${catatan}
       <button type="button" class="utama" data-ok autofocus>${esc(label)}</button>`,
      (dlg) => {
        dlg.querySelector('[data-kartu]')!.appendChild(gambarKartuKeKanvas(k, lebarKartuPamer()));
        dlg.querySelector('[data-ok]')!.addEventListener('click', () => {
          this.jokerDiOk = nomor;
          // Kalau sinyal sedang putus, pesan ini hilang; nomor sambungan yang baru nanti memicu kirim ulang.
          this.siapJokerDiSambungan = this.sambunganKini();
          tutupModal();
          this.tutorial?.tandai('joker');
          // Nomor putaran ikut dikirim: meja (server baru) mengabaikan OK untuk putaran yang sudah lewat.
          this.app.kirim({ t: 'siapJoker', putaran: nomor });
        });
      },
      { bisaDitutup: false },
    );
  }

  /** Kartu teratas buangan milikku dan pemain lain sedang menimbang mau ambil apa. */
  private kartukuDiAtas(): boolean {
    const v = this.view;
    const p = v?.putaran;
    if (!v || !p || v.status !== 'putaranBerjalan' || this.info?.menungguJoker.length) return false;
    const atas = p.buangan[p.buangan.length - 1];
    return !!atas && atas.pemilik === this.saya && p.giliran !== this.saya && p.tahap === 'ambil';
  }

  /** Detak jantung selama kartumu di atas tumpukan dan lawan sedang menimbang. */
  private aturDetak(nyala: boolean) {
    if (nyala && !this.timerDetak) this.timerDetak = setInterval(() => bunyi('detak'), 950);
    if (!nyala && this.timerDetak) {
      clearInterval(this.timerDetak);
      this.timerDetak = null;
    }
  }

  private modalSelesai() {
    if (this.hancur) return;
    const pertama = !this.selesaiDitampilkan;
    this.selesaiDitampilkan = true;
    const v = this.view!;
    const info = this.info!;
    const nama = v.pemain.map((pm) => pm.nama);
    const peringkat = peringkatSeri(v.skor);
    const juara = nama.filter((_, i) => peringkat[i] === 1);
    const alasan = {
      sepakat: 'Semua sepakat berhenti.',
      batasPutaran: 'Batas putaran tercapai.',
      batasSkor: 'Ada yang mencapai batas skor.',
      kaldu: 'Putaran kaldu ditutup mentung.',
    };
    const host = !this.penonton && info.kursiSaya === info.host;
    const offline = this.app.jenis === 'offline';
    // Meja kompetisi (#51 versi 2): cuma sekali main. Ganti Main lagi dengan Kembali ke kompetisi,
    // dan tampilkan nilai kompetisi tiap peserta (pesan kompetisiHasil, bisa datang belakangan).
    const kompetisi = offline ? null : (info.kompetisi ?? null);
    // Meja sprint (hanya meja sprint lama yang masih punya batas putaran sampai di sini): tanpa Main lagi;
    // "Papan sprint" dan "Ke beranda". Penonton cuma melihat klasemennya.
    const sprint = !offline && info.sprint === true;
    const sprintSaya = sprint && !this.penonton && v.saya !== null;
    const menang = v.saya !== null && peringkat[v.saya] === 1;
    // Putaran terakhir tidak sempat tampil di modal hasil (langsung ke klasemen): ringkasannya di sini.
    const terakhir = v.riwayat.at(-1);
    // Latihan: penjelasan skor + penutup tutorial di dalam klasemen (latihan langsung ke sini).
    const penutup = this.tutorial?.htmlPenutup() ?? { skor: '', selesai: '' };
    const labelLagi = penutup.selesai ? (TEKS_TUTORIAL.selesai.tombol ?? 'Main lagi') : 'Main lagi';
    bukaModal(
      `<div data-selesai></div>
       <h2>Klasemen akhir</h2>
       <p class="juara-teks"><span aria-hidden="true">🏆</span> ${esc(juara.join(' & '))} ${juara.length > 1 ? 'juara bareng' : 'juara'}!</p>
       <p class="redup rapat">${esc(v.alasanSelesai ? alasan[v.alasanSelesai] : '')} ${jumlahPutaranSelesai(v)} putaran.</p>
       ${kompetisi ? `<div class="hasil-kompetisi" data-hasil-kompetisi aria-live="polite">${htmlHasilKompetisi(this.hasilKompetisi, v.saya)}</div>` : ''}
       ${penutup.skor}
       ${htmlKlasemen(nama, v.skor, v.saya, terakhir)}
       ${terakhir ? htmlRingkasPutaranTerakhir(terakhir, (i) => nama[i], v.saya) : ''}
       ${penutup.selesai}
       <div class="deret">
         ${
           sprintSaya
             ? `<button type="button" class="utama" data-a="papan-sprint">${esc(TEKS_SPRINT.papanSprint)}</button>`
             : sprint
               ? ''
               : kompetisi
             ? // Kompetisi ditutup sementara: tombolnya disembunyikan (Ke beranda tetap ada).
               KOMPETISI_DIBUKA
               ? `<button type="button" class="utama" data-a="kompetisi">${esc(TEKS_KOMPETISI.kembaliKompetisi)}</button>`
               : ''
             : offline
               ? `<button type="button" class="utama" data-a="lagi">${esc(labelLagi)}</button>`
               : host
                 ? '<button type="button" class="utama" data-a="lagi">Main lagi (ke lobi)</button>'
                 : ''
         }
         <button type="button" data-a="skor">Rincian skor</button>
         <button type="button" data-a="keluar">${this.penonton ? esc(TEKS_TONTONAN.berhentiLihat) : 'Ke beranda'}</button>
       </div>
       ${this.app.tutorial ? '' : this.htmlAjakanKedai()}`,
      (dlg) => {
        if (pertama) {
          dlg.querySelector('table.klasemen tbody')?.classList.add('muncul-bertahap');
          hitungNaik(dlg, durasi(900));
        }
        dlg.querySelector('[data-a=lagi]')?.addEventListener('click', () => {
          bunyi('klik');
          if (offline) {
            tutupModal();
            return this.app.mainLagiOffline();
          }
          void konfirmasi({
            judul: 'Main lagi?',
            pesan: 'Semua pemain dibawa balik ke lobi untuk permainan baru, skornya mulai dari nol lagi.',
            ya: 'Ayo, ke lobi',
          }).then((ya) => {
            if (!ya || this.hancur) return;
            tutupModal();
            this.app.kirim({ t: 'mainLagi' });
          });
        });
        dlg.querySelector('[data-a=papan-sprint]')?.addEventListener('click', () => {
          bunyi('klik');
          tutupModal();
          if (this.app.tinggalkanSprint) this.app.tinggalkanSprint(true);
          else this.app.keluarMeja();
        });
        dlg.querySelector('[data-a=kompetisi]')?.addEventListener('click', () => {
          bunyi('klik');
          tutupModal();
          if (kompetisi && this.app.kembaliKeKompetisi) this.app.kembaliKeKompetisi(kompetisi.kode);
          else this.app.keluarMeja();
        });
        dlg.querySelector('[data-a=skor]')!.addEventListener('click', () => this.bukaSkor('riwayat'));
        dlg.querySelector('[data-a=keluar]')!.addEventListener('click', () => {
          tutupModal();
          if (this.penonton) return this.app.berhentiLihat?.();
          if (sprintSaya && this.app.tinggalkanSprint) return this.app.tinggalkanSprint(false);
          this.app.keluarMeja();
        });
      },
      { bisaDitutup: false },
    );
    if (pertama && v.saya !== null && !this.penonton) {
      bunyi(menang ? 'menang' : 'kalah');
      if (menang) getar('menang');
      const hasil = menang ? 'Selamat, kamu juara!' : `Permainan selesai. Kamu peringkat ${peringkat[v.saya]}.`;
      const tutup = penutup.selesai ? ` ${teksPengumuman(TEKS_TUTORIAL.selesai.judul, TEKS_TUTORIAL.selesai.teks)}` : '';
      umumkan(hasil + (kompetisi ? this.pengumumanHasilKompetisi(v.saya) : '') + tutup);
    }
    // Penutup latihan sudah tampil: baru sekarang tutorial dianggap tuntas (tidak ditawarkan lagi).
    if (penutup.selesai) this.tutorial?.tuntaskan();
  }

  /**
   * Bagian hasil kompetisi di pengumuman klasemen akhir (pesannya datang sebelum klasemen tampil):
   * baris milikku, atau kalimat "tidak dihitung untukmu" kalau tinggal satu yang bertahan (keputusan
   * pemilik 24 Okt 2026). Diawali spasi; '' kalau belum ada pesannya atau tidak ada baris milikku.
   */
  private pengumumanHasilKompetisi(saya: number): string {
    const h = this.hasilKompetisi;
    if (!h) return '';
    if (h.tidakDihitung === 'keluar') return ` ${TEKS_KOMPETISI.tidakDihitungKeluar}`;
    const milikku = h.pemain.find((p) => p.kursi === saya);
    return milikku ? ` ${TEKS_KOMPETISI.judulHasil}: ${teksHasilKompetisi(milikku, h.minMain, h.jumlahPeringkat)}.` : '';
  }

  /**
   * Satu baris ajakan main di Kedai Madya, hanya di klasemen akhir (tidak di hasil per putaran,
   * tidak di latihan). Tautan polos ke peta; offline diberi catatan butuh internet.
   */
  private htmlAjakanKedai(): string {
    const offline = navigator.onLine === false ? ` <span class="kedai-offline">(${esc(KEDAI.catatanOffline.replace(/\.$/, ''))})</span>` : '';
    const peta = TAUTAN_KEDAI.find((t) => t.id === 'peta')!;
    return `<p class="redup rapat ajakan-kedai">Lanjut main bareng di Kedai Madya? <a href="${peta.url}" ${ATRIBUT_LUAR} data-tautan="peta" aria-label="${peta.aria}">${peta.label}</a>${offline}</p>`;
  }

  private bukaSkor(tab: 'peringkat' | 'riwayat' = 'peringkat') {
    const v = this.view;
    if (!v) return;
    const isi = (t: 'peringkat' | 'riwayat') => {
      const sekarang = this.view ?? v;
      // Meja sprint yang riwayat awalnya sudah dibuang: statistik dan riwayat hanya dari putaran yang tersisa.
      const catatan = sekarang.riwayatDibuang ? `<p class="redup rapat">${esc(teksRiwayatSprintTerakhir(sekarang.riwayat.length))}</p>` : '';
      return (
        catatan +
        (t === 'peringkat'
          ? htmlPeringkat(sekarang.pemain.map((p) => p.nama), sekarang.skor, sekarang.riwayat, this.saya)
          : htmlRiwayat((i) => sekarang.pemain[i].nama, sekarang.riwayat, this.saya))
      );
    };
    const id = `skor-${Math.random().toString(36).slice(2, 8)}`;
    const tabHtml = (t: 'peringkat' | 'riwayat', label: string) =>
      `<button type="button" role="tab" id="${id}-${t}" data-tab="${t}" aria-controls="${id}-isi" aria-selected="${t === tab}" tabindex="${t === tab ? 0 : -1}">${label}</button>`;
    bukaDialog(
      `<div class="kepala-dialog"><h2>Papan skor</h2><button type="button" class="tombol-ikon hantu tutup-dialog" data-tutup aria-label="Tutup"><span aria-hidden="true">✕</span></button></div>
       <div role="tablist" aria-label="Papan skor">${tabHtml('peringkat', 'Peringkat')}${tabHtml('riwayat', 'Riwayat putaran')}</div>
       <div class="isi-tab" id="${id}-isi" role="tabpanel" aria-labelledby="${id}-${tab}" tabindex="0">${isi(tab)}</div>`,
      (dlg) => {
        const tombolTab = [...dlg.querySelectorAll<HTMLButtonElement>('[role=tab]')];
        const panel = dlg.querySelector<HTMLElement>('[role=tabpanel]')!;
        const pilih = (b: HTMLButtonElement) => {
          const t = b.dataset.tab as 'peringkat' | 'riwayat';
          tombolTab.forEach((x) => {
            x.setAttribute('aria-selected', String(x === b));
            x.tabIndex = x === b ? 0 : -1;
          });
          panel.setAttribute('aria-labelledby', b.id);
          panel.innerHTML = isi(t);
          b.focus();
        };
        tombolTab.forEach((b, i) => {
          b.addEventListener('click', () => pilih(b));
          b.addEventListener('keydown', (e) => {
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
            e.preventDefault();
            pilih(tombolTab[(i + (e.key === 'ArrowRight' ? 1 : tombolTab.length - 1)) % tombolTab.length]);
          });
        });
      },
      { kelas: 'lebar' },
    );
  }

  private bukaLog() {
    const v = this.view;
    if (!v) return;
    bukaDialog(
      `<div class="kepala-dialog"><h2>Log permainan</h2><button type="button" class="tombol-ikon hantu tutup-dialog" data-tutup aria-label="Tutup"><span aria-hidden="true">✕</span></button></div>
       ${htmlLog(v.log)}`,
    );
  }

  private bukaMenu() {
    const offline = this.app.jenis === 'offline';
    const info = this.info;
    const bolehTempo = !this.penonton && (offline || info?.kursiSaya === info?.host);
    const bisaLayarPenuh = !!document.fullscreenEnabled;
    // Daftar pintasan hanya berguna kalau ada keyboard/mouse (HP sentuh saja: disembunyikan).
    const adaKeyboard = window.matchMedia?.('(any-pointer: fine)').matches ?? true;
    bukaModal(
      `<div class="kepala-dialog"><h2>Menu</h2><button type="button" class="tombol-ikon hantu tutup-dialog" data-tutup aria-label="Tutup"><span aria-hidden="true">✕</span></button></div>
       <p class="redup rapat">${
         offline
           ? 'Permainan offline tersimpan otomatis. Kamu bisa lanjut kapan saja dari beranda.'
           : info?.kompetisi
             ? `🏅 ${esc(TEKS_KOMPETISI.lencanaMeja)}: <b>${esc(info.kompetisi.nama)}</b>. ${esc(TEKS_KOMPETISI.aturanDikunci)}`
             : // Nonton (#60): penonton tidak diberi kode meja (yang dipegangnya kode tonton).
               this.penonton
               ? esc(TEKS_TONTONAN.menuPenonton)
               : info?.sprint
                 ? esc(TEKS_SPRINT.menuMeja)
                 : `Kode meja: <b>${esc(info?.kode)}</b>. Ajak teman gabung pakai kode ini.`
       }</p>
       <div class="menu-meja">
         <button type="button" class="utama" data-tutup>Lanjut main</button>
         <button type="button" data-m="pengaturan"><span aria-hidden="true">⚙️</span> Pengaturan</button>
         <button type="button" data-m="bantuan"><span aria-hidden="true">📖</span> Bantuan &amp; aturan</button>
         ${adaKeyboard ? '<button type="button" data-m="pintasan"><span aria-hidden="true">⌨️</span> Pintasan keyboard</button>' : ''}
         ${bisaLayarPenuh ? `<button type="button" data-m="layar"><span aria-hidden="true">⛶</span> ${document.fullscreenElement ? 'Keluar layar penuh' : 'Layar penuh'}</button>` : ''}
         <button type="button" data-m="tentang"><span aria-hidden="true">ℹ️</span> Tentang</button>
         <button type="button" data-m="keluar"${offline || this.penonton ? '' : ' class="bahaya"'}>${offline ? 'Simpan &amp; ke beranda' : this.penonton ? esc(TEKS_TONTONAN.berhentiLihat) : 'Keluar meja'}</button>
       </div>`,
      (dlg) =>
        dlg.addEventListener('click', (e) => {
          const b = (e.target as HTMLElement).closest<HTMLElement>('[data-m]');
          if (!b) return;
          bunyi('klik');
          switch (b.dataset.m) {
            case 'pengaturan':
              return bukaPengaturan({
                diMeja: true,
                tempoBot: bolehTempo
                  ? {
                      nilai: this.info?.pengaturan.tempoBot ?? 'santai',
                      ubah: (tempoBot) => {
                        this.app.kirim({ t: 'pengaturan', pengaturan: { tempoBot } });
                        if (offline) simpan.setPengaturanOffline({ ...simpan.pengaturanOffline(), tempoBot });
                        umumkan(`Tempo warga kedai: ${LABEL_TEMPO[tempoBot]}.`);
                      },
                    }
                  : undefined,
              });
            case 'bantuan':
              return bukaBantuan();
            case 'pintasan':
              return this.bukaPintasan();
            case 'tentang':
              return bukaTentang();
            case 'layar':
              tutupModal();
              if (document.fullscreenElement) void document.exitFullscreen();
              else void document.documentElement.requestFullscreen?.().catch(() => toast('Layar penuh tidak didukung di sini.'));
              return;
            case 'keluar':
              if (this.penonton) {
                tutupModal();
                return this.app.berhentiLihat?.();
              }
              if (offline) {
                tutupModal();
                return this.app.keluarMeja();
              }
              // Teks sama dengan jalur tombol Back (main.ts) lewat opsiKonfirmasiKeluar.
              void konfirmasi(
                opsiKonfirmasiKeluar({
                  asal: 'meja',
                  offline: false,
                  selesai: this.view?.status === 'selesai',
                  masukPeringkat: mejaMasukPeringkat(this.info),
                  kompetisi: !!this.info?.kompetisi,
                  sprint: this.info?.sprint === true,
                  sprintLanjut: sprintBisaDilanjut(),
                }),
              ).then((ya) => {
                if (!ya || this.hancur) return;
                tutupModal();
                // Meja sprint: sesudah keluar, papan sprint yang dibuka (putaranmu sudah di sana).
                if (this.info?.sprint === true && this.app.tinggalkanSprint) return this.app.tinggalkanSprint(true);
                this.app.kirim({ t: 'keluar' });
                this.app.keluarMeja();
              });
              return;
          }
        }),
      { label: 'Menu' },
    );
  }
}
