// Aplikasi: memilih layar (beranda, daftar publik, riwayat, lobi, meja) berdasarkan pesan dari meja,
// mengelola koneksi online/offline, pembaruan PWA, tombol Back, musik latar, dan wake lock.

import './gaya.css';
import { registerSW } from 'virtual:pwa-register';
import type { ViewPemain } from '@remi/engine';
import { TEKS_KURSI_KOMPETISI_LEPAS, TEKS_LOBI_KOMPETISI_BUBAR, validasiObrolan, type InfoMeja, type InfoTontonan, type PengaturanMeja } from '@remi/meja';
import { Obrolan } from './ui/obrolan';
import { lingkunganBrowser, SuaraLangsung, type SambunganSuara } from './suaraLangsung';
import { pasangPreferensi } from './preferensi';
import {
  idAcak,
  KabarKoneksi,
  KoneksiOffline,
  KoneksiOnline,
  PESAN_TERTAHAN,
  urlServer,
  type Kabar,
  type Koneksi,
  type PesanDariMeja,
  type PesanKeMeja,
  type StatusKoneksi,
} from './koneksi';
import { TEKS_KONEKSI, teksDijalankanWarga } from './konten/koneksi';
import { KOMPETISI_DIBUKA, TEKS_KOMPETISI } from './konten/kompetisi';
import { catatanDariView, kunciPermainan, simpan } from './penyimpanan';
import { bangunkanGame, buatGame, tidurkanGame, type PenampungGame } from './game/game';
import { KontrolMeja, masihGiliranku, type AppUntukMeja, type PesanHasilKompetisi, type PesanHasilSprint } from './kontrolMeja';
import { aturLaken } from './game/warnaMeja';
import {
  adalahPemainBaru,
  konfirmasiTimpaSimpanan,
  renderBeranda,
  renderDaftarPublik,
  type BerandaTerpasang,
  type StatusOnline,
  type TawaranPasangBeranda,
} from './ui/beranda';
import { bukaPetunjukPasang } from './ui/pasang';
import { TEKS_TAWARAN } from './konten/pasang';
import { PENGATURAN_LATIHAN } from './konten/tutorial';
import {
  bacaLingkunganPasang,
  caraPasang,
  keadaanPasang,
  lupakanSudahPasang,
  QUERY_TERPASANG,
  sedangTerpasang,
  sesudahPrompt,
  tandaiSudahPasang,
  tundaPasang,
  type CaraPasang,
} from './pasangAplikasi';
import { mejaMasukPeringkat, opsiKonfirmasiKeluar, renderLobi } from './ui/lobi';
import { renderRiwayat } from './ui/riwayat';
import { renderKompetisi } from './ui/kompetisi';
import { renderSprint, sprintBisaDilanjut, type SprintTerpasang } from './ui/sprint';
import { TEKS_SPRINT } from './konten/sprint';
import { bukaPengaturan } from './ui/pengaturan';
import { bukaBantuan, bukaTentang, siapkanJendelaMalas } from './ui/jendelaMalas';
import { bukaUsulan } from './ui/usulan';
import { renderTontonan, type TontonanTerpasang } from './ui/tontonan';
import { TEKS_TONTONAN } from './konten/tontonan';
import {
  adaJendelaTerbuka,
  dialogTerbuka,
  konfirmasi,
  modalTerbuka,
  pasangLandmarkUtama,
  toast,
  tutupModal,
  tutupSemuaJendela,
  umumkan,
} from './ui/dom';
import { pasangInfo } from './ui/info';
import { siapkanAudio, suasanaMusik } from './efek/suara';
import { adaJaringan } from './jaringan';
import { PESAN_MEJA_MASIH_PUTUS, renderGalatMeja, renderPemuatMeja } from './ui/pemuatMeja';
import {
  adaIsianAktif,
  bolehCek,
  CEK_BERKALA_MS,
  JEDA_TOAST_MS,
  pasangPenjawabSapa,
  PemicuCekServer,
  PengelolaPembaruan,
  pesanSesudahPembaruan,
  serverBeda,
  TEKS_PASANG,
  type InfoBuild,
  type KeadaanPembaruan,
  type PenyimpananSesi,
} from './pembaruan';
import { BUILD_SHA, BUILD_WAKTU, labelVersi, VERSI } from './versi';
import { putuskanYangBaru } from './yangBaru';

// Paling awal: jawab sapaan SW baru (jembatan transisi 0.1 → 0.2, lihat public/sw-transisi.js). Kalau
// terlambat, halaman ini dikira versi lama dan dimuat ulang begitu SW baru aktif.
pasangPenjawabSapa('serviceWorker' in navigator ? navigator.serviceWorker : null, `${VERSI}+${BUILD_SHA}`);
// Sedini mungkin: atribut tampilan (<html data-*>) sebelum layar pertama digambar, lalu audio.
pasangPreferensi();
siapkanAudio();

const BUILD: InfoBuild = { versi: VERSI, sha: BUILD_SHA, waktu: BUILD_WAKTU, label: labelVersi() };

const PESAN_SERVER_GAGAL = 'Server-nya belum bisa dihubungi, Bos. Coba lagi nanti.';
/**
 * Di beranda, pesan gagal + "Coba lagi" tampil menetap di panel online. Toast hanya cadangan
 * singkat (tanpa tombol) kalau panel itu sedang tergulir keluar layar, jadi tidak lama menutupi
 * tombol "Buat meja baru".
 */
const TOAST_GAGAL_BERANDA_MS = 4500;
/**
 * Keluar meja saat sinyal putus: pesan 'keluar' tidak bisa sampai ke server (koneksi langsung
 * ditutup), jadi server masih menganggap kursinya sekadar terputus. Pemain diberi tahu apa adanya.
 */
const PESAN_KELUAR_TAK_SAMPAI: Record<'lobi' | 'meja', string> = {
  lobi: 'Sinyalnya lagi putus, jadi server belum tahu kamu keluar. Kursimu di lobi tercatat terputus sampai host mengosongkannya.',
  meja: 'Sinyalnya lagi putus, jadi server belum tahu kamu keluar. Selama itu kursimu tercatat terputus dan dimainkan warga kedai.',
};

/** Event beforeinstallprompt (Chrome/Edge/Samsung Internet). Sekali pakai: prompt() hanya bisa sekali. */
interface PromptPasang extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform?: string }>;
}

type Layar = 'beranda' | 'publik' | 'riwayat' | 'kompetisi' | 'sprint' | 'lobi' | 'meja' | 'tontonan';

/** Layar penuh dari beranda yang belum duduk di meja (Escape/Back = kembali ke beranda). */
const LAYAR_DEPAN = new Set<Layar>(['publik', 'riwayat', 'kompetisi', 'sprint']);

/** Nonton (#60): pesan yang boleh dikirim selama menonton. Pesan meja lain (aksi, OK joker, emote…) dibuang. */
const PESAN_PENONTON = new Set<PesanKeMeja['t']>(['tonton', 'mintaLihat', 'berhentiLihat', 'keluar', 'ping', 'daftar']);

/** sessionStorage: halaman dimuat ulang oleh "Coba lagi" meja yang gagal dimuat; lanjutkan meja offline. */
const KUNCI_LANJUT = 'remi.lanjutSetelahMuatUlang';
const bacaLatihan = simpan.latihanTersimpan;
const tulisLatihan = simpan.setLatihanTersimpan;

class Aplikasi implements AppUntukMeja {
  private koneksi: Koneksi | null = null;
  private layar: Layar = 'beranda';
  private info: InfoMeja | null = null;
  private view: ViewPemain | null = null;
  private kontrol: KontrolMeja | null = null;
  /** Obrolan meja yang sedang diduduki (0.7.0): dari lobi terbawa ke meja, dibuang saat meninggalkan meja. */
  readonly obrolan = new Obrolan();
  /**
   * Obrolan suara meja online (0.9.0). Mic selalu mati tiap masuk meja; semua sambungan dan mic dibersihkan
   * saat keluar/pindah meja, ke beranda, mulai nonton, dan saat halaman ditutup.
   */
  readonly suara = new SuaraLangsung(
    lingkunganBrowser({ toast: (pesan, salah) => toast(pesan, salah), umumkan: (pesan) => umumkan(pesan) }),
    () => this.sambunganSuara(),
  );
  private game: PenampungGame | null = null;
  private beranda: BerandaTerpasang | null = null;
  private promptPasang: PromptPasang | null = null;
  private sudahDicatat = false;
  private wakeLock: { release(): Promise<void> } | null = null;
  private readonly ui = document.getElementById('ui')!;
  private readonly elGame = document.getElementById('game')!;
  private kodeAwal = new URLSearchParams(location.search).get('meja')?.toUpperCase() ?? '';
  /** Permainan offline yang sedang jalan adalah latihan dengan panduan. */
  private modeLatihan = false;
  private statusKini: StatusKoneksi = 'tersambung';
  /** Naik setiap kali tersambung (lagi) ke server; KontrolMeja memakainya untuk kirim ulang siapJoker. */
  private sambunganKe = 0;
  /** Aksi online terakhir dari beranda, untuk tombol "Coba lagi" saat server tidak terjangkau. */
  private niatOnline: (() => void) | null = null;
  /**
   * Kursi meja online ini dibuka di tab atau perangkat lain (kode 4000): jangan menyambung ulang sendiri
   * ke sesi tersimpan (dua perangkat saling rebut). Lepas begitu pemain sendiri masuk meja lagi.
   */
  private sesiDitendang = false;
  /** Dari pesan 'masuk': warga kedai sempat menjalankan sekian langkahku selama putus (dikabarkan sekali). */
  private kabarWarga = 0;
  /**
   * Hasil kompetisi permainan meja ini (pesan kompetisiHasil, #51 versi 2). Disimpan di sini karena bisa
   * datang sebelum KontrolMeja siap (Phaser masih dimuat); dilupakan saat meninggalkan meja.
   */
  private hasilKompetisi: PesanHasilKompetisi | null = null;
  /** Kabar putaran sprint terakhir yang tercatat (pesan sprintHasil); bisa datang sebelum KontrolMeja siap. */
  private hasilSprint: PesanHasilSprint | null = null;
  /** Layar Sprint yang sedang terpasang (tombol Main sprint menunggu jawaban server). */
  private layarSprint: SprintTerpasang | null = null;
  /** Sudah ada entri riwayat "penjaga" untuk menangkap tombol Back. */
  private adaJaga = false;
  // Pembaruan PWA (lihat pembaruan.ts: kapan versi baru dipasang sendiri)
  private perbaruiSW: ((muatUlang?: boolean) => Promise<void>) | null = null;
  private regSW: ServiceWorkerRegistration | null = null;
  private urlSW = '';
  private terakhirCekSW: number | null = null;
  private terakhirCekServer: number | null = null;
  private readonly pembaruan = new PengelolaPembaruan({
    build: BUILD,
    keadaan: () => this.keadaanPembaruan(),
    tersembunyi: () => document.visibilityState === 'hidden',
    aktifkanSW: () => void this.perbaruiSW?.(true),
    muatUlang: () => location.reload(),
    toast: (pesan, aksi) => toast(pesan, false, aksi ? 20000 : JEDA_TOAST_MS + 1200, aksi),
    saatTombolBerubah: (f) => this.layar === 'beranda' && this.beranda?.aturMuatUlang(f),
    penyimpanan: penyimpananSesi(),
  });
  /** Pesan 'keluar' barusan tidak terkirim karena sinyal putus (dari layar mana). */
  private keluarTakSampai: 'lobi' | 'meja' | null = null;
  /**
   * Layar meja sedang menunggu Phaser (pemuat tampil) atau menampilkan galat "Meja gagal dimuat".
   * Selama itu info meja baru cukup disimpan; KontrolMeja memakainya begitu dibuat.
   */
  private mejaTertunda = false;
  /** Nomor percobaan memuat meja; jawaban dari percobaan lama diabaikan. */
  private nomorMuatMeja = 0;
  /**
   * Chunk Phaser pernah gagal dimuat di halaman ini. Chrome mengingat import() yang gagal per URL,
   * jadi percobaan berikutnya (juga lewat Lanjutkan dari beranda) langsung memuat ulang halaman kalau sinyal ada.
   */
  private mejaPernahGagal = false;
  /**
   * Nonton (#60): tontonan yang sedang berjalan. `info` = keadaan terakhir dari server; `layar` = layar
   * penonton yang terpasang (null selagi melihat kartu pemain lewat meja biasa).
   */
  private tontonan: {
    kode: string;
    info: InfoTontonan | null;
    layar: TontonanTerpasang | null;
    berhentiSendiri: boolean;
    /** Nomor sambungan saat info terakhir datang: beda = sempat putus (izin lepas bukan karena pemainnya). */
    sambungan: number;
  } | null = null;
  /**
   * Nonton (#60): pesan tonton baru saja dikirim (dari Tonton, atau dikirim ulang koneksi sesudah sambung
   * ulang) dan belum dijawab 'tontonan'. Error yang datang selama itu = tontonnya ditolak.
   */
  private menungguTonton = false;
  /** "Yang baru" sudah beres di halaman ini (ditampilkan, disimpan diam-diam, atau tidak perlu). */
  private yangBaruBeres = false;
  /** Modul jendela "Yang baru" sedang dimuat. */
  private yangBaruDimuat = false;

  get jenis(): 'online' | 'offline' {
    return this.koneksi?.jenis ?? 'online';
  }

  get tutorial(): boolean {
    return this.modeLatihan && this.jenis === 'offline';
  }

  /** Nonton (#60): meja yang tampil adalah kartu pemain yang mengizinkan penonton ini. */
  get penonton(): boolean {
    return this.tontonan !== null;
  }

  /** Jalur kirim suara: lewat kirim() aplikasi (gerbang penonton yang sama), hanya di meja online. */
  private sambunganSuara(): SambunganSuara | null {
    const k = this.koneksi;
    if (k?.jenis !== 'online') return null;
    return { kirim: (p) => this.kirim(p), siapKirim: () => k.siapKirim(), rtt: () => k.rtt?.() ?? null, ukurRtt: () => k.ukurRtt?.() };
  }

  statusKoneksi(): StatusKoneksi {
    return this.koneksi?.jenis === 'online' ? this.statusKini : 'tersambung';
  }

  nomorSambungan(): number {
    return this.sambunganKe;
  }

  siapKirim(): boolean {
    return this.koneksi?.siapKirim() ?? false;
  }

  periksaKoneksi() {
    this.koneksi?.periksa();
  }

  selisihJam(): number {
    return this.koneksi?.selisihJam() ?? 0;
  }

  mulai() {
    // Tawaran pasang aplikasi (keputusan #46), hanya di beranda: lihat pasangAplikasi.ts.
    // Dinilai sekali sekarang, sebelum menu meja sempat meminta layar penuh (display-mode
    // fullscreen aplikasi terpasang tidak bisa dibedakan dari layar penuh API sesudahnya).
    sedangTerpasang();
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.promptPasang = e as PromptPasang;
      // Browser menawarkan pemasangan = belum terpasang di browser ini: lupakan "Sudah kupasang".
      const s = simpan.tawaranPasang();
      if (s.sudahPasang !== undefined) simpan.setTawaranPasang(lupakanSudahPasang(s));
      this.segarkanPasang();
    });
    window.addEventListener('appinstalled', () => {
      this.promptPasang = null;
      simpan.setTawaranPasang(tandaiSudahPasang(simpan.tawaranPasang(), Date.now()));
      this.segarkanPasang();
    });
    // Dibuka atau ditutup sebagai aplikasi terpasang: nilai ulang tawarannya.
    for (const q of QUERY_TERPASANG) {
      try {
        window.matchMedia?.(q).addEventListener?.('change', () => this.segarkanPasang());
      } catch {
        // matchMedia tidak tersedia: cukup dinilai saat beranda digambar.
      }
    }
    // Escape di layar penuh (Riwayat, daftar meja publik) = kembali ke beranda, sama seperti Back.
    // dom.ts menangkap Escape lebih dulu (fase capture) untuk menutup dialog yang terbuka.
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented || e.repeat || adaJendelaTerbuka()) return;
      if (!LAYAR_DEPAN.has(this.layar)) return;
      e.preventDefault();
      const dari = this.layar;
      this.tampilkanBeranda();
      if (dari === 'riwayat' || dari === 'kompetisi' || dari === 'sprint') this.beranda?.fokusNav(dari);
    });
    window.addEventListener('online', () => {
      // Sinyal kembali: sesi meja online yang tertunda disambung lagi. Label "siap" hanya kalau tidak ada
      // niat yang menunggu (pesan gagal + "Coba lagi" jangan hilang) dan tidak ada koneksi online yang
      // sedang mengabarkan statusnya sendiri.
      if (this.layar === 'beranda' && !this.lanjutkanSesi() && !this.niatOnline && this.koneksi?.jenis !== 'online') {
        this.beranda?.aturStatusOnline('siap');
      }
      this.cekPembaruan();
    });
    window.addEventListener('offline', () => this.layar === 'beranda' && this.beranda?.aturStatusOnline('offline'));
    // Halaman ditutup/ditinggal: mic dan semua sambungan suara dilepas (sambung ulang = gabung lagi, mic mati).
    window.addEventListener('pagehide', () => this.suara.hentikan());
    document.addEventListener('visibilitychange', () => {
      const terlihat = document.visibilityState === 'visible';
      // Aplikasi dibuka lagi di beranda dengan sesi meja online yang belum tersambung: sambung lagi.
      if (terlihat && this.layar === 'beranda') this.lanjutkanSesi();
      // Wake lock otomatis dilepas browser saat tab tersembunyi; minta lagi saat kembali ke meja.
      if (terlihat && this.layar === 'meja') this.mintaWakeLock();
      // Kembali terlihat: cek versi baru. Disembunyikan: momen terbaik memasang versi yang menunggu.
      if (terlihat) this.cekPembaruan();
      this.pembaruan.nilai();
    });
    this.pasangTombolKembali();
    this.pasangPembaruan();
    this.tampilkanBeranda();
    const pesanPembaruan = pesanSesudahPembaruan(penyimpananSesi(), BUILD);
    if (pesanPembaruan) toast(pesanPembaruan, false, 4000);
    // Ada sesi online yang belum selesai (misalnya aplikasi tertutup saat main): sambung lagi, juga kalau
    // sinyalnya belum ada (koneksi terus mencoba, tidak menyerah sesudah tiga kali gagal).
    if (simpan.sesi()) {
      toast(TEKS_KONEKSI.lanjutSesi);
      this.lanjutkanSesi();
    } else if (ambilLanjutSetelahMuatUlang() && simpan.mejaOffline()) {
      // Halaman dimuat ulang dari tombol "Coba lagi" meja yang gagal dimuat: kembali ke meja offline.
      this.lanjutOffline();
    } else if (bacaLatihan() && !simpan.mejaOffline()) tulisLatihan(false);
  }

  // ---------- pembaruan PWA ----------

  private pasangPembaruan() {
    this.perbaruiSW = registerSW({
      immediate: true,
      // SW baru terpasang dan menunggu: pembaruan.ts memutuskan kapan dipasang (momen aman).
      onNeedRefresh: () => this.pembaruan.versiBaruSiap(),
      // SW baru mengambil alih. Dipasang dari tab ini = muat ulang; dari tab lain = tunggu momen aman,
      // jangan memotong putaran yang sedang berjalan di tab ini.
      onNeedReload: () => this.pembaruan.swMengambilAlih(),
      onOfflineReady: () => toast('Aplikasinya sudah tersimpan di HP, Bos. Main bareng warga kedai tetap jalan tanpa sinyal.', false, 5000),
      onRegisteredSW: (swUrl, r) => {
        if (!r) return;
        this.regSW = r;
        this.urlSW = swUrl;
      },
    });
    // SW baru bisa mengambil alih tanpa lewat onNeedReload: jembatan transisi (public/sw-transisi.js)
    // langsung mengaktifkannya kalau ada jendela lama, dan workbox-window tidak mengabari halaman yang
    // memicu pemeriksaannya sendiri kurang dari semenit sesudah dibuka. Halaman yang sejak awal sudah
    // dikendalikan SW lalu berganti pengendali = versi baru sudah aktif; dimuat ulang di momen aman.
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.addEventListener('controllerchange', () => this.pembaruan.swMengambilAlih());
    }
    // Pemain yang sedang menyentuh layar tidak dikagetkan muat ulang (lihat DIAM_MS).
    const sentuh = () => {
      if (this.pembaruan.catatInteraksi()) hapusToast(TEKS_PASANG);
    };
    for (const jenis of ['pointerdown', 'keydown', 'input'] as const) document.addEventListener(jenis, sentuh, { capture: true, passive: true });
    setInterval(() => this.cekPembaruan(), CEK_BERKALA_MS);
    // Saat start: register (immediate) sudah mengecek SW; server dicek kalau ada sinyal.
    void this.cekServer();
  }

  /** Cek versi baru: service worker dan (kalau ada) build server. Dibatasi JEDA_CEK_MIN_MS. */
  private cekPembaruan() {
    void this.cekSW();
    void this.cekServer();
  }

  private async cekSW(paksa = false) {
    const r = this.regSW;
    if (!r || !navigator.onLine || r.installing || r.waiting) return;
    if (!bolehCek(this.terakhirCekSW, Date.now(), paksa)) return;
    this.terakhirCekSW = Date.now();
    try {
      // sw.js dicek dulu: r.update() saat server mati melempar galat yang tidak perlu.
      const resp = await fetch(this.urlSW, { cache: 'no-store', headers: { 'cache-control': 'no-cache' } });
      if (resp.status === 200) await r.update();
    } catch {
      // Server tidak terjangkau: coba lagi di pemicu berikutnya.
    }
  }

  /**
   * Bandingkan build client dengan server (/healthz). Kalau server sudah build lain, versi baru dicari
   * sekarang juga (SW), atau, kalau browser tidak punya service worker (mis. http di jaringan lokal),
   * halaman dimuat ulang biasa di momen aman. Build 'dev' / server tanpa sha: diabaikan.
   */
  private async cekServer(paksa = false) {
    if (!navigator.onLine || !bolehCek(this.terakhirCekServer, Date.now(), paksa)) return;
    this.terakhirCekServer = Date.now();
    let isi: unknown;
    try {
      const resp = await fetch('/healthz', { cache: 'no-store' });
      if (!resp.ok) return;
      isi = await resp.json();
    } catch {
      return;
    }
    if (!serverBeda(BUILD, isi)) return;
    if (this.regSW) await this.cekSW(true);
    else if (!('serviceWorker' in navigator)) this.pembaruan.perluMuatUlangBiasa();
  }

  /** Keadaan aplikasi untuk keputusan pembaruan (lihat momenPembaruan di pembaruan.ts). */
  private keadaanPembaruan(): KeadaanPembaruan {
    // Meja dinilai dari yang tampil (KontrolMeja), bukan this.view: view terbaru bisa sudah 'selesai'
    // padahal panel mentung atau animasi akhir putaran masih di layar.
    const tampil = this.layar === 'meja' ? this.kontrol?.keadaanTampil() : undefined;
    return {
      // Layar penonton dinilai seperti daftar meja publik: muat ulang hanya saat tab tersembunyi.
      layar: this.layar === 'tontonan' ? 'publik' : this.layar,
      jenis: this.koneksi?.jenis ?? null,
      statusMeja: tampil?.status ?? null,
      mejaSiap: !!this.kontrol,
      mejaSibuk: tampil?.sibuk ?? false,
      klasemenTampil: tampil?.klasemen ?? false,
      selesaiTercatat: this.sudahDicatat,
      dialogTerbuka: dialogTerbuka(),
      modalTerbuka: modalTerbuka(),
      sedangMengetik: adaIsianAktif(),
      menungguServer: !!this.niatOnline && this.koneksi?.jenis === 'online',
    };
  }

  /** Layar/view berganti: momen aman untuk memasang versi baru mungkin sudah tiba. */
  private nilaiPembaruan() {
    this.pembaruan.nilai();
  }

  // ---------- tombol Back ----------

  /**
   * Back (Android/browser) tidak langsung keluar aplikasi: tutup dialog teratas → tutup modal yang
   * boleh ditutup → di meja/lobi minta konfirmasi keluar → layar lain kembali ke beranda.
   * Caranya: selalu ada satu entri riwayat "penjaga" di atas entri dasar; Back memakan penjaga itu,
   * lalu penjaga dipasang lagi. Di beranda tanpa jendela terbuka, penjaga tidak dipasang lagi,
   * jadi Back berikutnya keluar seperti biasa.
   */
  private pasangTombolKembali() {
    window.addEventListener('popstate', () => {
      this.adaJaga = false;
      void this.tanganiKembali();
    });
    // Jendela baru (modal/dialog) atau pindah layar: pastikan Back tertangkap lagi.
    const amati = new MutationObserver(() => {
      if (adaJendelaTerbuka()) this.pastikanJaga();
    });
    for (const id of ['modal', 'lapisan-dialog']) {
      const el = document.getElementById(id);
      if (el) amati.observe(el, { childList: true });
    }
  }

  private pastikanJaga() {
    if (this.adaJaga) return;
    this.adaJaga = true;
    history.pushState({ remiJaga: true }, '');
  }

  /** Tutup jendela teratas kalau boleh ditutup. True kalau ada yang ditutup. */
  private tutupJendelaTeratas(): boolean {
    const lapisan = document.getElementById('lapisan-dialog');
    const modal = document.getElementById('modal');
    const wadah = lapisan?.lastElementChild ? lapisan : modal?.firstElementChild ? modal : null;
    const latar = wadah?.lastElementChild as HTMLElement | null | undefined;
    if (!wadah || !latar) return false;
    const sebelum = wadah.childElementCount;
    // Sama seperti mengetuk latar: jendela wajib (popup joker, panel mentung) tidak ikut tertutup.
    latar.click();
    return wadah.childElementCount < sebelum || !latar.isConnected;
  }

  private async tanganiKembali() {
    if (adaJendelaTerbuka()) {
      if (this.tutupJendelaTeratas() || this.layar !== 'meja') return this.pastikanJaga();
    }
    switch (this.layar) {
      case 'beranda':
        // Penjaga sudah terpakai: Back berikutnya keluar dari aplikasi.
        return toast('Tekan Back sekali lagi untuk keluar.', false, 2000);
      case 'publik':
      case 'riwayat':
      case 'kompetisi':
      case 'sprint':
        this.pastikanJaga();
        return this.tampilkanBeranda();
      case 'tontonan':
        this.pastikanJaga();
        return this.berhentiNonton();
      case 'lobi':
      case 'meja':
        this.pastikanJaga();
        // Penonton yang sedang melihat kartu pemain: kembali ke tontonan buangan.
        if (this.layar === 'meja' && this.tontonan) return this.berhentiLihat();
        // Baki tombol 😀 atau lembar obrolan terbuka: Back menutupnya dulu (kembali ke meja), tidak menawarkan keluar meja.
        if (this.layar === 'meja' && this.kontrol?.tutupObrolanTerbuka()) return;
        // Jendela pilih susunan joker (#63) wajib dipilih: Back tidak menawarkan keluar meja.
        if (this.layar === 'meja' && this.kontrol?.menahanKeluar()) return;
        return this.konfirmasiKeluar(this.layar);
    }
  }

  /** Minta konfirmasi lalu keluar dari lobi/meja (Back, atau tombol beranda di galat meja). */
  private async konfirmasiKeluar(asal: 'lobi' | 'meja') {
    const offline = this.jenis === 'offline';
    // Teks sama dengan tombol keluar di lobi dan menu meja (ui/lobi.ts).
    const ya = await konfirmasi(
      opsiKonfirmasiKeluar({
        asal,
        offline,
        selesai: asal === 'meja' && this.view?.status === 'selesai',
        masukPeringkat: asal === 'meja' && !offline && mejaMasukPeringkat(this.info),
        kompetisi: !offline && !!this.info?.kompetisi,
        sprint: !offline && this.info?.sprint === true,
        sprintLanjut: sprintBisaDilanjut(),
      }),
    );
    // Layar sudah berganti selagi dialog terbuka (mis. host memulai permainan dari lobi):
    // teks konfirmasinya sudah tidak berlaku, jadi jangan keluar.
    if (!ya || this.layar !== asal) return;
    // Keluar dari lobi kompetisi: kembali ke detail kompetisinya (daftar meja), bukan ke beranda.
    const kompetisi = asal === 'lobi' && !offline ? this.info?.kompetisi?.kode : undefined;
    // Keluar dari meja sprint: ke papan sprint (putaran yang selesai sudah tercatat di sana).
    if (!offline && this.info?.sprint === true) return this.tinggalkanSprint(true);
    if (!offline) this.kirim({ t: 'keluar' });
    this.keluarMeja(true, kompetisi);
  }

  // ---------- koneksi ----------

  private pasangKoneksi(k: Koneksi) {
    this.suara.hentikan();
    this.koneksi?.tutup();
    this.koneksi = k;
    this.obrolan.kosongkan();
    this.info = null;
    this.view = null;
    this.hasilKompetisi = null;
    this.hasilSprint = null;
    this.statusKini = 'menyambung';
    k.saatPesan((p) => {
      if (this.koneksi === k) this.terimaPesan(p);
    });
    const pemicuCek = new PemicuCekServer();
    // Dihitung di setiap status, layar apa pun, supaya "putus" yang terjadi di meja tidak dikabarkan
    // ulang di lobi dan "Tersambung lagi." hanya muncul sesudah ada kabar putus.
    const kabarKoneksi = new KabarKoneksi();
    k.saatStatus((s) => {
      if (this.koneksi !== k || k.jenis === 'offline') return;
      const sebelum = this.statusKini;
      this.statusKini = s;
      if (s === 'tersambung' && sebelum !== 'tersambung') {
        this.sambunganKe++;
        // Koneksi mengirim ulang pesan tonton yang diingatnya (#60).
        if (this.tontonan) this.menungguTonton = true;
      }
      this.saatStatusBerubah(s, kabarKoneksi.status(s));
      // Meja: kunci aksi lewat sambungan lama dilepas, tombol aksi ikut status sambungan.
      if (this.layar === 'meja') this.kontrol?.koneksiBerubah();
      // Setiap sambungan yang berhasil: pastikan client ini build yang sama dengan server, tanpa jeda
      // minimum (server bisa saja baru di-deploy ulang, juga sebelum sambungan pertama).
      const paksa = pemicuCek.status(s);
      if (paksa !== null && sebelum !== 'tersambung') void this.cekServer(paksa);
    });
  }

  /** `kabar` dari KabarKoneksi koneksi ini: null = tidak ada yang perlu dikabarkan. */
  private saatStatusBerubah(s: StatusKoneksi, kabar: Kabar | null) {
    if (this.layar === 'beranda' || LAYAR_DEPAN.has(this.layar)) {
      if (s !== 'gagal') {
        // Mode lanjut sesi tidak pernah 'gagal': selama belum tersambung, beranda bilang apa yang dicoba.
        const lanjut = this.koneksi?.melanjutkanSesi === true && s !== 'tersambung';
        this.beranda?.aturStatusOnline(lanjut ? 'melanjutkan' : s === 'terputus' ? 'menyambung' : s);
        return;
      }
      // Jangan coba terus di belakang layar dari beranda: niat yang tertahan bisa tiba-tiba
      // terkirim lama kemudian. Pemain bisa menekan "Coba lagi" kapan saja. Koneksinya ditutup di
      // sini, jadi 'gagal' hanya ditangani sekali per koneksi.
      this.koneksi?.tutup();
      this.koneksi = null;
      this.layarSprint?.aturSibuk(false);
      const cobaLagi = this.niatOnline ? () => this.cobaLagiOnline() : null;
      if (this.layar === 'beranda' && this.beranda) {
        this.beranda.aturStatusOnline('gagal', cobaLagi);
        // Pembaca layar tetap diberi tahu; toast (identik tidak menumpuk) hanya kalau pesannya tak terlihat.
        if (this.beranda.pesanGagalTerlihat()) umumkan(PESAN_SERVER_GAGAL, true);
        else toast(PESAN_SERVER_GAGAL, true, TOAST_GAGAL_BERANDA_MS);
      } else {
        toast(PESAN_SERVER_GAGAL, true, 8000, cobaLagi ? { label: 'Coba lagi', jalankan: cobaLagi } : undefined);
      }
      return;
    }
    // Di meja, indikator koneksi di bar atas (KontrolMeja membaca statusKoneksi()) sudah memberi tahu.
    if (this.layar === 'meja') return;
    if (kabar === 'putus') toast('Koneksi putus, mencoba menyambung lagi…', true);
    if (kabar === 'pulih') toast('Tersambung lagi.');
  }

  private cobaLagiOnline() {
    const niat = this.niatOnline;
    // Tombol "Coba lagi" yang basi (pemain sudah pindah ke meja/lobi) tidak boleh mengganti koneksi.
    if (!niat || (this.layar !== 'beranda' && !LAYAR_DEPAN.has(this.layar))) return;
    if (this.layar === 'beranda') this.beranda?.aturStatusOnline('menyambung');
    if (this.layar === 'sprint') this.layarSprint?.aturSibuk(true);
    niat();
  }

  /**
   * Koneksi online yang dipakai (dibuat kalau belum ada). `lanjutSesi`: melanjutkan sesi meja tersimpan,
   * terus mencoba tanpa pernah 'gagal'; niat lain (buat, gabung, daftar) mematikannya.
   */
  private pakaiOnline(lanjutSesi = false): Koneksi {
    if (this.koneksi?.jenis !== 'online') {
      this.pasangKoneksi(
        new KoneksiOnline(urlServer(), () => simpan.nama() || 'Pemain', { lanjutSesi, pakaiSesiTersimpan: !this.sesiDitendang }),
      );
    } else this.koneksi.aturLanjutSesi(lanjutSesi);
    return this.koneksi!;
  }

  /**
   * Sesi meja online tersimpan yang belum tersambung (aplikasi dibuka ulang, sinyal baru kembali, atau
   * percobaan sebelumnya gagal): sambung lagi dari beranda. Tidak sesudah kursi dibuka di tab/perangkat
   * lain (kode 4000), dan meja offline yang sedang dipakai tidak diganti. True kalau dimulai.
   */
  private lanjutkanSesi(): boolean {
    if (this.koneksi || this.layar !== 'beranda' || this.sesiDitendang || !simpan.sesi()) return false;
    this.niatOnline = () => this.pakaiOnline(true);
    const k = this.pakaiOnline(true);
    if (k.melanjutkanSesi && this.statusKini !== 'tersambung') this.beranda?.aturStatusOnline('melanjutkan');
    return true;
  }

  /** Kirim pesan online dari beranda; diingat untuk "Coba lagi" kalau server tidak terjangkau. */
  private kirimOnline(p: PesanKeMeja) {
    this.niatOnline = () => this.pakaiOnline().kirim(p);
    this.niatOnline();
  }

  kirim(p: PesanKeMeja) {
    // Penonton tidak pernah mengirim aksi meja, walau tombol yang tersisa di meja sempat memanggilnya.
    if (this.tontonan && !PESAN_PENONTON.has(p.t)) return;
    const k = this.koneksi;
    if (p.t === 'keluar' && k?.jenis === 'online' && !k.siapKirim()) {
      // Tidak diantrikan: pemanggil langsung menutup koneksi lewat keluarMeja(). Ingat untuk
      // memberi tahu pemain bahwa kursinya belum dilepas.
      this.keluarTakSampai = this.layar === 'lobi' ? 'lobi' : 'meja';
      return;
    }
    k?.kirim(p);
  }

  private terimaPesan(p: PesanDariMeja) {
    switch (p.t) {
      case 'masuk':
        // Duduk di meja (buat/gabung) mengakhiri tontonan (#60); server sudah melepasnya.
        if (this.tontonan) {
          this.tontonan.layar?.lepas();
          this.tontonan = null;
          this.menungguTonton = false;
          this.view = null;
          // Meja penonton (kalau sedang lihat kartu) dibongkar: meja pemain dibuat baru, bukan dipakai ulang.
          if (this.layar === 'meja') this.sembunyikanGame();
        }
        // Pemain sendiri masuk meja (lagi): sesi ini miliknya, boleh disambung ulang otomatis lagi.
        this.sesiDitendang = false;
        // Meja lain = obrolan mulai kosong; meja yang sama (sambung ulang) = obrolannya tetap.
        this.obrolan.pakaiMeja(p.kode);
        // Suara: meja lain = bersih dulu; gabung (lagi) begitu info meja datang.
        if (this.koneksi?.jenis === 'online') this.suara.masukMeja(p.kode, p.token);
        if (typeof p.dijalankanWarga === 'number' && Number.isFinite(p.dijalankanWarga) && p.dijalankanWarga > 0) {
          this.kabarWarga = Math.floor(p.dijalankanWarga);
        }
        break;
      case 'meja':
        this.info = p.info;
        this.suara.aturInfo(p.info, { online: this.jenis === 'online', penonton: this.tontonan !== null });
        this.niatOnline = null;
        this.koneksi?.aturLanjutSesi(false);
        // Lobi/meja kompetisi memakai laken biru (dilepas lagi saat meninggalkan meja).
        aturLaken(p.info.kompetisi ? 'kompetisi' : 'biasa');
        if (p.info.status === 'lobi') this.tampilkanLobi();
        else this.tampilkanMeja();
        // View 'selesai' bisa datang lebih dulu dari info meja (kode & kursi bot): catat sekarang.
        this.catatJikaSelesai();
        break;
      case 'view':
        this.view = p.view;
        this.catatJikaSelesai();
        if (this.layar === 'meja') this.kontrol?.perbarui(null, p.view);
        if (this.kabarWarga) this.kabarkanLangkahWarga(p.view);
        this.nilaiPembaruan();
        break;
      case 'aksiDiterima':
        this.kontrol?.aksiDiterima(p.id);
        break;
      case 'error': {
        // Nonton (#60): meja yang ditonton sudah tidak ada (server dinyalakan ulang tanpa mejanya).
        if (this.tontonan && p.pesan.includes('nggak ketemu') && p.pesan.includes(this.tontonan.kode)) {
          toast('Mejanya sudah bubar, Bos.', true);
          return this.keluarTontonan();
        }
        // Nonton (#60): pesan tonton ditolak (penuh, belum mulai, nggak bisa ditonton, meja hilang).
        if (this.menungguTonton && p.pesan !== PESAN_TERTAHAN) {
          this.menungguTonton = false;
          this.koneksi?.lupakanTontonan();
          if (this.tontonan) {
            toast(p.pesan, true);
            return this.keluarTontonan();
          }
        }
        // Meja sesi ini (bukan kode lain yang salah ketik) sudah tidak ada. Sesi di memori koneksi dipakai
        // lebih dulu: localStorage bisa gagal ditulis atau ditimpa tab lain.
        const kodeSesi = this.koneksi?.sesiAktif()?.kode ?? simpan.sesi()?.kode ?? null;
        const mejaHilang = p.pesan.includes('nggak ketemu') && (kodeSesi ? p.pesan.includes(kodeSesi) : this.layar === 'lobi' || this.layar === 'meja');
        if (mejaHilang) {
          simpan.setSesi(null);
          this.koneksi?.lupakanSesi();
          this.koneksi?.aturLanjutSesi(false);
          this.niatOnline = null;
          // Meja hilang biasanya karena server dinyalakan ulang, sering kali dengan build baru: cek
          // sekarang juga (tanpa jeda minimum), supaya versi baru dipasang begitu pemain di beranda.
          void this.cekServer(true);
          if (this.layar === 'beranda') {
            this.beranda?.aturStatusOnline('siap');
            return toast('Meja terakhir sudah tidak ada.');
          }
          // Meja hilang (mis. server baru dinyalakan ulang) padahal layar lobi/meja masih tampil.
          if (this.layar === 'lobi' || this.layar === 'meja') {
            // Meja kompetisi (lobi dibubarkan selagi HP terkunci, simpanannya dibuang saat server mulai
            // ulang, atau dihapus karena lama kosong): ke detail kompetisinya, seperti pesan keluar
            // {kompetisi} dari server. Sebabnya tidak diketahui (kompetisinya bisa saja masih jalan), jadi
            // teksnya netral, bukan TEKS_LOBI_KOMPETISI_BUBAR.
            // Selama kompetisi ditutup tujuannya beranda, jadi pesannya pesan meja biasa.
            const kompetisi = KOMPETISI_DIBUKA ? this.info?.kompetisi?.kode : undefined;
            toast(kompetisi ? TEKS_KOMPETISI.mejaHilang : 'Mejanya sudah bubar, Bos. Balik ke beranda ya.', true);
            return this.keluarMeja(true, kompetisi);
          }
        }
        // Turunkan yang ditolak server memakai pesan umum yang sama dengan di HP (#63). Dibaca sebelum
        // saatError, yang melepas kunci aksi yang menunggu.
        const pesan = p.pesan !== PESAN_TERTAHAN ? (this.kontrol?.teksPenolakan(p.pesan) ?? p.pesan) : p.pesan;
        // Meja: aksi atau tombol yang menunggu jawaban sudah dijawab (ditolak), kuncinya lepas sekarang.
        this.kontrol?.saatError(p.pesan !== PESAN_TERTAHAN);
        if (this.layar === 'beranda') this.beranda?.aturStatusOnline('tersambung');
        // Main sprint ditolak server (penuh, server tanpa papan, …): tombolnya bisa ditekan lagi.
        if (this.layar === 'sprint') this.layarSprint?.aturSibuk(false);
        toast(pesan, true);
        break;
      }
      case 'daftar':
        this.layar = 'publik';
        this.niatOnline = null;
        this.sembunyikanGame();
        suasanaMusik('beranda');
        renderDaftarPublik(
          this.ui,
          p.meja,
          (kode) => this.gabung(simpan.nama() || 'Pemain', kode),
          // Lewat kirimOnline: kalau koneksi sudah ditutup karena gagal, "Segarkan" menyambung lagi.
          () => this.kirimOnline({ t: 'daftar', tonton: true }),
          () => this.tampilkanBeranda(),
          (kode) => this.mulaiTonton(kode),
        );
        this.pastikanJaga();
        break;
      case 'emote': {
        // Penonton (#60) tidak ikut obrolan (meja juga tidak pernah mengirimnya ke penonton).
        if (this.tontonan) break;
        const kursi = this.info?.kursi[p.kursi];
        // Label warga kedai dinilai SEKALI saat pesan tiba (kursi warga kedai = celetukan warga) dan
        // tidak pernah dinilai ulang: kursi pemain yang nanti Keluar diteruskan warga kedai dengan nama
        // yang sama, tapi pesan-pesannya yang lama tetap pesan orang.
        const baris =
          kursi && typeof p.isi === 'string'
            ? { nama: kursi.nama, isi: p.isi, w: Date.now(), milikku: p.kursi === this.info?.kursiSaya, ...(kursi.jenis === 'bot' ? { warga: true as const } : {}) }
            : undefined;
        // Di meja, barisnya masuk obrolan bersamaan dengan gelembungnya (ikut ditunda selama animasi,
        // supaya celetukan tidak mendahului pentungan yang belum terbuka). Di lobi tidak ada animasi.
        if (this.kontrol) this.kontrol.terimaEmote(p.kursi, p.isi, baris);
        else if (baris) this.obrolan.tambah(baris);
        break;
      }
      case 'obrolan': {
        // Riwayat obrolan meja ini (duduk atau tersambung kembali): menggantikan isi sekarang.
        const pesan = this.tontonan ? null : validasiObrolan(p.pesan);
        if (pesan) this.obrolan.ganti(pesan);
        break;
      }
      case 'ledek':
        this.kontrol?.terimaLedek(p.dari, p.ke, p.isi);
        break;
      case 'suara':
      case 'suaraSinyal':
        // Penonton tidak pernah ikut suara (meja juga tidak pernah mengirimnya ke penonton).
        if (!this.tontonan) this.suara.terimaPesan(p);
        break;
      case 'tontonan':
        return this.terimaTontonan(p.info);
      case 'tontonMeja':
        // Hanya selama penonton ini memang sedang melihat kartu pemain itu (pesan basi diabaikan).
        if (!this.tontonan || this.tontonan.info?.melihat !== p.info.kursiSaya) return;
        this.info = p.info;
        if (this.layar !== 'meja') {
          this.tontonan.layar?.lepas();
          this.tontonan.layar = null;
        }
        this.tampilkanMeja();
        return;
      case 'tontonView':
        if (!this.tontonan || this.tontonan.info?.melihat !== p.view.saya) return;
        this.view = p.view;
        if (this.layar === 'meja') this.kontrol?.perbarui(null, p.view);
        return;
      case 'tontonSelesai':
        if (!this.tontonan) return;
        toast(p.alasan);
        return this.keluarTontonan();
      case 'sprintSaya':
        // Token sprint HP ini (27 Nov 2026): disimpan untuk Lanjut sprint; null = sudah tidak bisa dilanjut.
        if (this.tontonan) break;
        simpan.setSprintSaya(p.token === null ? null : { token: p.token, minggu: p.minggu });
        if (this.layar === 'sprint') this.layarSprint?.segarkanAksi();
        break;
      case 'sprintHasil':
        // Satu putaran sprint sudah tercatat: tampil sebaris di hasil putaran meja sprint.
        if (this.tontonan) break;
        this.hasilSprint = p;
        this.kontrol?.terimaHasilSprint(p);
        break;
      case 'kompetisiHasil':
        // Nilai dan naik-turun peringkat kompetisi (#51 versi 2), tampil di klasemen akhir meja.
        this.hasilKompetisi = p;
        this.kontrol?.terimaHasilKompetisi(p);
        break;
      case 'keluar': {
        const ditendang = p.alasan.includes('tab atau perangkat lain');
        // Kursinya dipegang tab/perangkat lain: sesi disimpan (bisa masuk lagi lewat kode), tapi jangan
        // disambung ulang sendiri, nanti saling rebut.
        if (ditendang) this.sesiDitendang = true;
        // Meja sprint ditutup server (dijeda, sudah lewat minggunya, atau dari server 0.10.1–0.10.2 yang masih
        // punya "Mulai dari 0"): ke layar Sprint.
        if (this.info?.sprint === true && !this.tontonan) {
          toast(p.alasan);
          this.keluarMeja(!ditendang, undefined, true);
          break;
        }
        // Kompetisi ditutup sementara: jangan menyuruh ke layar Kompetisi, pemain dibawa ke beranda.
        if (!KOMPETISI_DIBUKA) {
          const alasan =
            p.alasan === TEKS_LOBI_KOMPETISI_BUBAR
              ? TEKS_KOMPETISI.lobiBubarDitutup
              : p.alasan === TEKS_KURSI_KOMPETISI_LEPAS
                ? TEKS_KOMPETISI.kursiLepasDitutup
                : p.alasan;
          toast(alasan);
          this.keluarMeja(!ditendang);
          break;
        }
        toast(p.alasan);
        // Lobi kompetisi yang dibubarkan karena kompetisinya sudah selesai, atau kursi lobi kompetisi
        // yang sudah dilepas: langsung ke detail kompetisinya (klasemen dan daftar meja). Server baru
        // menyebut kodenya; server lama hanya mengirim alasan lobi dibubarkan.
        const kodeDariServer = typeof p.kompetisi === 'string' && /^[A-Z0-9]{5}$/.test(p.kompetisi) ? p.kompetisi : undefined;
        const kompetisi = kodeDariServer ?? (p.alasan === TEKS_LOBI_KOMPETISI_BUBAR ? this.info?.kompetisi?.kode : undefined);
        this.keluarMeja(!ditendang, kompetisi);
        break;
      }
      default:
        break;
    }
  }

  /**
   * Kabar sekali sesudah tersambung lagi: warga kedai sempat menjalankan langkah kursiku selama putus
   * (jumlahnya dari server, pesan 'masuk'). Tanpa nama kartu; rinciannya di Log.
   */
  private kabarkanLangkahWarga(v: ViewPemain) {
    const n = this.kabarWarga;
    this.kabarWarga = 0;
    const teks = teksDijalankanWarga(n, masihGiliranku(v, this.info));
    toast(teks, false, 7000);
    umumkan(teks);
  }

  private catatJikaSelesai() {
    const v = this.view;
    // Penonton (#60) tidak mencatat permainan orang lain di riwayatnya.
    if (!v || this.tontonan) return;
    if (v.status !== 'selesai') {
      this.sudahDicatat = false;
      return;
    }
    if (this.sudahDicatat) return;
    // Butuh info meja (kode untuk penanda online, kursi untuk tanda bot); dicoba lagi saat datang.
    if (!this.info) return;
    this.sudahDicatat = true;
    if (this.tutorial) {
      // Latihan tidak dicatat di riwayat/statistik. Tutorial baru ditandai tuntas oleh KontrolMeja
      // setelah penutupnya tampil di klasemen akhir (keluar sebelum itu: latihan ditawarkan lagi).
      tulisLatihan(false);
    } else {
      // Online: meja yang selesai tetap ada di server dan sesinya disambung lagi tiap aplikasi
      // dibuka, jadi view 'selesai' yang sama bisa datang berkali-kali. Penanda persisten
      // mencegah klasemennya tercatat ulang. Offline tidak perlu: simpanannya dihapus di bawah.
      const kunci = this.jenis === 'online' ? kunciPermainan(this.info.kode, v) : null;
      simpan.tambahRiwayat(catatanDariView(v, this.jenis, this.info.kursi, Date.now()), kunci);
    }
    if (this.jenis === 'offline') simpan.setMejaOffline(null);
  }

  // ---------- layar ----------

  /** Beranda ditinggalkan / diganti: lepas pendengarnya supaya tidak menumpuk. */
  private tinggalkanBeranda() {
    this.beranda?.lepas();
    this.beranda = null;
  }

  private sembunyikanGame() {
    this.kontrol?.hancurkan();
    this.kontrol = null;
    this.mejaTertunda = false;
    this.tinggalkanBeranda();
    this.elGame.style.visibility = 'hidden';
    // Meja tidak tampil: hentikan loop Phaser supaya HP tidak menggambar kanvas tersembunyi.
    if (this.game) tidurkanGame(this.game.game);
    void this.wakeLock?.release().catch(() => undefined);
    this.wakeLock = null;
  }

  private tampilkanBeranda() {
    this.suara.hentikan();
    this.layar = 'beranda';
    this.sembunyikanGame();
    aturLaken('biasa');
    tutupModal();
    suasanaMusik('beranda');
    const online: StatusOnline = !navigator.onLine
      ? 'offline'
      : this.koneksi?.jenis === 'online' && this.statusKini !== 'tersambung'
        ? this.koneksi.melanjutkanSesi
          ? 'melanjutkan'
          : 'menyambung'
        : 'siap';
    this.beranda = renderBeranda(
      this.ui,
      {
        buatMeja: (nama) => this.kirimOnline({ t: 'buat', nama, pengaturan: { jumlahPemain: 4 } }),
        gabung: (nama, kode) => this.gabung(nama, kode),
        lihatPublik: () => this.kirimOnline({ t: 'daftar', tonton: true }),
        lihatRiwayat: () => {
          this.layar = 'riwayat';
          this.tinggalkanBeranda();
          renderRiwayat(this.ui, () => this.tampilkanBeranda());
          this.pastikanJaga();
        },
        lihatKompetisi: () => this.tampilkanKompetisi(),
        lihatSprint: () => this.tampilkanSprint(),
        mainOffline: (nama, pengaturan, pengocokSaya) => this.mainOffline(nama, pengaturan, pengocokSaya),
        lanjutOffline: () => this.lanjutOffline(),
        latihan: (nama) => this.mulaiLatihan(nama),
        bantuan: () => bukaBantuan(),
        pengaturan: () =>
          bukaPengaturan({
            mulaiLatihan: () => this.mulaiLatihan(simpan.nama() || 'Pemain'),
            // Gerbang yang sama dengan tombol latihan di beranda: simpanan offline tidak hilang diam-diam.
            bolehLatihan: () => konfirmasiTimpaSimpanan('Latihan pakai slot simpanan yang sama.'),
          }),
        // Dari beranda, Tentang ikut menawarkan Usul fitur (dari menu ☰ meja tidak).
        tentang: () => bukaTentang({ usulFitur: () => bukaUsulan() }),
        usulFitur: () => bukaUsulan(),
        pasangAplikasi: this.tawaranPasang(),
        muatUlang: this.pembaruan.tombol(),
      },
      { kodeAwal: this.kodeAwal, statusOnline: online },
    );
    // Versi baru yang tertunda (mis. keluar dari meja di tengah putaran) dipasang/ditawarkan sekarang.
    this.nilaiPembaruan();
    this.cekYangBaru();
  }

  // ---------- "Yang baru" sesudah pembaruan (permintaan pemilik, 0.8.0) ----------

  /**
   * Beranda benar-benar tampil dan pemain bebas: tidak sedang melanjutkan meja online (sesi tersimpan),
   * tidak menunggu jawaban server, tidak di meja offline, dan tidak ada jendela lain.
   */
  private bolehYangBaru(): boolean {
    return (
      this.layar === 'beranda' &&
      !!this.beranda &&
      !simpan.sesi() &&
      !this.niatOnline &&
      this.koneksi?.jenis !== 'offline' &&
      !adaJendelaTerbuka()
    );
  }

  /**
   * Sekali per versi, hanya di beranda: jendela "Yang baru di versi X" (ui/yangBaru.ts). Pemain baru
   * (tawaran latihan tampil) cukup disimpan versinya tanpa jendela. Kalau aplikasi dibuka langsung ke
   * meja/lobi, ditunggu sampai beranda tampil lagi. Modul gagal dimuat = dicoba lagi lain kali, diam-diam.
   */
  private cekYangBaru() {
    if (this.yangBaruBeres || this.yangBaruDimuat || !this.bolehYangBaru()) return;
    const k = putuskanYangBaru(simpan.versiDilihat(), VERSI, adalahPemainBaru());
    if (k.jenis !== 'tampil') {
      if (k.jenis === 'diam') simpan.setVersiDilihat(VERSI);
      this.yangBaruBeres = true;
      return;
    }
    this.yangBaruDimuat = true;
    import('./ui/yangBaru').then(
      (m) => {
        this.yangBaruDimuat = false;
        if (this.yangBaruBeres) return;
        const daftar = m.daftarYangBaru(k.dari, VERSI);
        if (daftar.length && !this.bolehYangBaru()) return;
        this.yangBaruBeres = true;
        simpan.setVersiDilihat(VERSI);
        if (!daftar.length) return;
        m.bukaYangBaru(VERSI, daftar, {
          catatanLengkap: () => bukaTentang({ usulFitur: () => bukaUsulan(), bukaCatatan: true }),
        });
      },
      () => {
        this.yangBaruDimuat = false;
      },
    );
  }

  // ---------- pasang aplikasi (keputusan #46, hanya beranda) ----------

  /** Tawaran pasang untuk beranda sekarang, atau null kalau tidak ada yang bisa ditawarkan. */
  private tawaranPasang(): TawaranPasangBeranda | null {
    const k = keadaanPasang(caraPasang(bacaLingkunganPasang(!!this.promptPasang)), simpan.tawaranPasang(), Date.now());
    if (!k) return null;
    return { melayang: k.melayang, pasang: () => this.jalankanPasang(k.cara), nanti: () => this.nantiPasang() };
  }

  /** Perbarui ubin dan tombol melayang tanpa menggambar ulang beranda. Di layar lain: tidak ada apa-apa. */
  private segarkanPasang() {
    if (this.layar === 'beranda') this.beranda?.aturPasang(this.tawaranPasang());
  }

  /** "Nanti saja": tombol melayang disembunyikan 3 hari, ubin menu tetap ada. */
  private nantiPasang() {
    simpan.setTawaranPasang(tundaPasang(simpan.tawaranPasang(), Date.now()));
    toast(TEKS_TAWARAN.toastNanti, false, 4500);
  }

  /** Ubin menu atau tombol melayang ditekan: prompt browser, atau dialog petunjuk sesuai browser. */
  private jalankanPasang(cara: CaraPasang) {
    const e = this.promptPasang;
    if (cara === 'prompt' && e) return void this.jalankanPrompt(e);
    // Tawaran basi (prompt sudah terpakai): petunjuk sesuai browser ini.
    const petunjuk = cara === 'prompt' ? caraPasang(bacaLingkunganPasang(false)) : cara;
    if (!petunjuk || petunjuk === 'prompt') return this.segarkanPasang();
    bukaPetunjukPasang({
      cara: petunjuk,
      nanti: () => {
        this.nantiPasang();
        this.segarkanPasang();
      },
      sudah: () => {
        // iOS tidak punya event appinstalled: pemain sendiri yang bilang sudah.
        simpan.setTawaranPasang(tandaiSudahPasang(simpan.tawaranPasang(), Date.now()));
        toast(TEKS_TAWARAN.toastSudah);
        this.segarkanPasang();
      },
    });
  }

  private async jalankanPrompt(e: PromptPasang) {
    // Sekali pakai: event yang sama tidak bisa memanggil prompt() lagi.
    this.promptPasang = null;
    let hasil: 'accepted' | 'dismissed' | null = null;
    try {
      await e.prompt();
      hasil = (await e.userChoice).outcome;
    } catch {
      // Browser menolak prompt (mis. sudah dipakai): tawaran dinilai ulang di bawah.
    }
    if (hasil) simpan.setTawaranPasang(sesudahPrompt(simpan.tawaranPasang(), hasil, Date.now()));
    this.segarkanPasang();
  }

  private gabung(nama: string, kodeMentah: string) {
    const kode = kodeMentah.trim().toUpperCase();
    if (!/^[A-Z0-9]{5}$/.test(kode)) {
      this.beranda?.aturStatusOnline(navigator.onLine ? 'siap' : 'offline');
      return toast('Kode meja 5 huruf/angka, Bos.', true);
    }
    // Pemain sendiri memilih masuk (lagi): termasuk kembali ke kursi yang tadi dibuka di perangkat lain.
    this.sesiDitendang = false;
    const sesi = simpan.sesi();
    // Tiket kompetisi (#51) ikut dikirim: server memakainya kalau mejanya meja kompetisi.
    const tiket = simpan.tiketKompetisi().map(({ kode: k, token }) => ({ kode: k, token }));
    this.kirimOnline({ t: 'gabung', kode, nama, token: sesi?.kode === kode ? sesi.token : undefined, ...(tiket.length ? { tiket } : {}) });
  }

  /**
   * Layar Kompetisi (#51). Buka meja kompetisi lewat jalur online yang sama dengan Buat meja (aturan
   * mejanya ditimpa kompetisi di server), duduk lewat jalur gabung (tiket ikut dikirim). `kode`:
   * langsung ke detail kompetisi itu (Kembali ke kompetisi dari klasemen akhir, lobi yang dibubarkan).
   */
  private tampilkanKompetisi(kode?: string) {
    // Kompetisi ditutup sementara (0.7.0): semua jalan masuk (beranda, kembali dari meja/lobi
    // kompetisi, lobi yang dibubarkan) berakhir di beranda dengan kabar yang sama.
    if (!KOMPETISI_DIBUKA) {
      this.tampilkanBeranda();
      toast(TEKS_KOMPETISI.dirombak);
      return;
    }
    this.layar = 'kompetisi';
    this.niatOnline = null;
    this.sembunyikanGame();
    aturLaken('biasa');
    tutupModal();
    suasanaMusik('beranda');
    renderKompetisi(
      this.ui,
      {
        kembali: () => {
          this.tampilkanBeranda();
          this.beranda?.fokusNav('kompetisi');
        },
        buatMeja: (k, token) => this.kirimOnline({ t: 'buat', nama: simpan.nama() || 'Pemain', pengaturan: {}, kompetisi: { kode: k, token } }),
        duduk: (kodeMeja) => this.gabung(simpan.nama() || 'Pemain', kodeMeja),
      },
      kode,
    );
    this.pastikanJaga();
  }

  /**
   * Layar Sprint (25 Nov 2026): pembuka, Main sprint, dan papan sprint. Sprint hanya online; meja
   * sprintnya dibuat server lewat pesan {t:'sprint'} di jalur online yang sama dengan Buat meja.
   */
  private tampilkanSprint() {
    this.layar = 'sprint';
    this.niatOnline = null;
    this.sembunyikanGame();
    aturLaken('biasa');
    tutupModal();
    suasanaMusik('beranda');
    this.layarSprint = renderSprint(this.ui, {
      kembali: () => {
        this.tampilkanBeranda();
        this.beranda?.fokusNav('sprint');
      },
      main: () => this.mulaiSprint(),
      lanjut: (token) => this.lanjutSprint(token),
    });
    this.pastikanJaga();
  }

  /**
   * Meja sprint baru: server membuat mejanya dan langsung memulai permainan. Hanya kalau HP ini belum punya
   * sprint minggu ini (tanpa "Mulai dari 0" sejak 0.10.3).
   */
  private mulaiSprint() {
    this.sesiDitendang = false;
    this.kirimOnline({ t: 'sprint', nama: simpan.nama() || 'Pemain' });
  }

  /** Lanjutkan sprint HP ini (27 Nov 2026): server memuat permainan yang sama dan mengirim `masuk`. */
  private lanjutSprint(token: string) {
    this.sesiDitendang = false;
    this.kirimOnline({ t: 'sprint', nama: simpan.nama() || 'Pemain', lanjut: token });
  }

  /**
   * Tinggalkan meja sprint (Keluar dari menu atau Back, atau klasemen akhir meja sprint lama): putaran
   * yang sudah selesai sudah tercatat. Sejak 27 Nov 2026 server hanya menjeda sprint-nya (disimpan, bisa
   * dilanjut dari layar Sprint sampai Senin); meja sprint 0.10.0 dilepas kursinya seperti dulu. Lalu ke
   * papan sprint (`papan`) atau beranda. Kalau sinyal sedang putus, pesan keluar tidak dikirim: server
   * menyimpannya sendiri sesudah lama tidak tersambung, jadi tetap bisa dilanjut.
   */
  tinggalkanSprint(papan: boolean) {
    if (this.koneksi?.jenis === 'online' && this.koneksi.siapKirim()) this.koneksi.kirim({ t: 'keluar' });
    this.keluarMeja(true, undefined, papan);
  }

  /** Klasemen akhir meja kompetisi: keluar dari meja, lalu buka detail kompetisinya. */
  kembaliKeKompetisi(kode: string) {
    this.kirim({ t: 'keluar' });
    this.keluarMeja(true, kode);
  }

  private mainOffline(nama: string, pengaturan: Partial<PengaturanMeja>, pengocokSaya: boolean, latihan = false) {
    this.niatOnline = null;
    simpan.setMejaOffline(null);
    // Permainan offline baru: "jangan tanya lagi" di susun akhir (#64) dari permainan lama tidak berlaku.
    simpan.setTanpaPengingatSusun(null);
    this.modeLatihan = latihan;
    tulisLatihan(latihan);
    // Latihan: nama warga kedai urutan tetap (lawannya selalu sama); main biasa: urutan acak.
    this.pasangKoneksi(KoneksiOffline.baru(nama, pengaturan, pengocokSaya ? 0 : undefined, { urutanNamaTetap: latihan }));
  }

  private mulaiLatihan(nama: string) {
    this.mainOffline(nama, PENGATURAN_LATIHAN, true, true);
  }

  private lanjutOffline() {
    const k = KoneksiOffline.lanjutkan();
    if (!k) {
      toast('Simpanan permainannya sudah nggak bisa dilanjutkan, jadi dihapus.', true);
      tulisLatihan(false);
      return this.tampilkanBeranda();
    }
    this.modeLatihan = bacaLatihan();
    this.niatOnline = null;
    this.pasangKoneksi(k);
  }

  mainLagiOffline() {
    this.mainOffline(simpan.nama() || 'Pemain', simpan.pengaturanOffline(), false);
  }

  /**
   * Tinggalkan meja: ke beranda, ke detail kompetisi `kompetisi` (meja kompetisi, #51 versi 2), atau
   * (`keSprint`) ke layar Sprint (papan sprint).
   */
  keluarMeja(hapusSesi = true, kompetisi?: string, keSprint = false) {
    // Penonton (#60): "keluar" dari meja yang ditonton = kembali ke tontonan buangan.
    if (this.tontonan) return this.berhentiLihat();
    const takSampai = this.keluarTakSampai;
    this.keluarTakSampai = null;
    if (this.koneksi?.jenis === 'online' && hapusSesi) simpan.setSesi(null);
    this.suara.hentikan();
    this.koneksi?.tutup();
    this.koneksi = null;
    this.obrolan.kosongkan();
    this.info = null;
    this.view = null;
    this.hasilKompetisi = null;
    this.hasilSprint = null;
    this.kodeAwal = '';
    this.niatOnline = null;
    history.replaceState(history.state, '', location.pathname);
    if (kompetisi) this.tampilkanKompetisi(kompetisi);
    else if (keSprint) this.tampilkanSprint();
    else this.tampilkanBeranda();
    if (takSampai) toast(PESAN_KELUAR_TAK_SAMPAI[takSampai], true, 9000);
  }

  // ---------- nonton (#60) ----------

  /** Mulai menonton meja `kode` dari daftar meja publik. */
  private mulaiTonton(kode: string) {
    this.suara.hentikan();
    this.tontonan = null;
    this.menungguTonton = true;
    this.kirimOnline({ t: 'tonton', kode, nama: simpan.nama() || 'Penonton', token: simpan.tokenPenonton(idAcak) });
  }

  /** Keadaan tontonan baru dari server: layar penonton, atau meja pemain yang mengizinkan. */
  private terimaTontonan(info: InfoTontonan) {
    const lama = this.tontonan?.kode === info.kode ? this.tontonan : null;
    const sebelum = lama?.info ?? null;
    const sempatPutus = !!lama && lama.sambungan !== this.sambunganKe;
    this.niatOnline = null;
    this.menungguTonton = false;
    this.tontonan = lama ?? { kode: info.kode, info: null, layar: null, berhentiSendiri: false, sambungan: this.sambunganKe };
    this.tontonan.info = info;
    this.tontonan.sambungan = this.sambunganKe;
    this.kabarTontonan(sebelum, info, sempatPutus);
    // Meja pemain itu tampil begitu tontonMeja datang (dikirim bersamaan, sesudah pesan ini).
    if (info.melihat !== null) return;
    this.tontonan.berhentiSendiri = false;
    if (this.layar === 'tontonan' && this.tontonan.layar) return this.tontonan.layar.perbarui(info);
    this.tampilkanTontonan();
  }

  /** Kabar singkat saat permintaan dijawab atau izin dicabut (tanpa menyebut kartu apa pun). */
  private kabarTontonan(sebelum: InfoTontonan | null, info: InfoTontonan, sempatPutus = false) {
    if (!sebelum) return;
    const nama = (i: number) => info.pemain[i]?.nama ?? '';
    if (sebelum.melihat === null && info.melihat !== null) {
      const t = TEKS_TONTONAN.diizinkan(nama(info.melihat));
      toast(t);
      umumkan(t);
      return;
    }
    if (sebelum.melihat !== null && info.melihat === null && !this.tontonan?.berhentiSendiri) {
      // Sambungan penonton sendiri yang putus: bukan pemainnya yang berhenti membagi.
      const t = sempatPutus ? TEKS_TONTONAN.izinLepasPutus : TEKS_TONTONAN.berhentiDibagi(nama(sebelum.melihat));
      toast(t);
      umumkan(t);
      return;
    }
    // Permintaan yang hangus karena sambungan putus juga bukan penolakan dari pemainnya.
    if (sempatPutus) return;
    info.pemain.forEach((p, i) => {
      if (sebelum.pemain[i]?.minta === 'menunggu' && p.minta === 'jeda') {
        const t = TEKS_TONTONAN.ditolak(p.nama);
        toast(t);
        umumkan(t);
      }
    });
  }

  private tampilkanTontonan() {
    const t = this.tontonan;
    if (!t?.info) return;
    if (this.layar !== 'tontonan') tutupSemuaJendela();
    this.layar = 'tontonan';
    this.info = null;
    this.view = null;
    this.sembunyikanGame();
    aturLaken('biasa');
    tutupModal();
    suasanaMusik('beranda');
    t.layar?.lepas();
    t.layar = renderTontonan(this.ui, t.info, {
      minta: (kursi) => this.kirim({ t: 'mintaLihat', kursi }),
      berhenti: () => this.berhentiNonton(),
    });
    this.pastikanJaga();
    this.nilaiPembaruan();
  }

  /** Penonton berhenti melihat kartu pemain: kembali ke tontonan buangan. */
  berhentiLihat() {
    const t = this.tontonan;
    if (!t) return;
    t.berhentiSendiri = true;
    this.kirim({ t: 'berhentiLihat' });
    if (t.info) t.info = { ...t.info, melihat: null, pemain: t.info.pemain.map((p) => (p.minta === 'dilihat' ? { ...p, minta: 'bisa' as const } : p)) };
    this.tampilkanTontonan();
  }

  /** Berhenti menonton: kabari server, lalu ke daftar meja publik lagi. */
  private berhentiNonton() {
    if (!this.tontonan) return;
    // Sambungan belum siap: tidak perlu dikirim (server melepas penonton saat sambungannya tertutup, dan
    // koneksi sudah tidak akan menonton lagi); jangan lewat jalur "kursi belum dilepas" milik pemain.
    if (this.koneksi?.siapKirim()) this.kirim({ t: 'keluar' });
    this.keluarTontonan(true);
  }

  /** Tontonan berakhir (sendiri atau dari server): ke daftar meja publik (atau beranda kalau putus). */
  private keluarTontonan(keDaftar = true) {
    this.tontonan?.layar?.lepas();
    // Meja penonton (kalau sedang lihat kartu) dibongkar selagi masih mode penonton.
    if (this.tontonan && this.layar === 'meja') this.sembunyikanGame();
    this.tontonan = null;
    this.menungguTonton = false;
    this.koneksi?.lupakanTontonan();
    this.info = null;
    this.view = null;
    if (keDaftar && this.koneksi?.jenis === 'online') {
      // Koneksi tetap dipakai untuk daftar meja publik.
      this.sembunyikanGame();
      this.kirimOnline({ t: 'daftar', tonton: true });
      return;
    }
    this.koneksi?.tutup();
    this.koneksi = null;
    this.tampilkanBeranda();
  }

  private tampilkanLobi() {
    // Dialog dari layar lain (mis. menu meja) tidak ikut terbawa ke lobi.
    if (this.layar !== 'lobi') tutupSemuaJendela();
    this.layar = 'lobi';
    this.sembunyikanGame();
    tutupModal();
    suasanaMusik('beranda');
    renderLobi(
      this.ui,
      this.info!,
      (p) => this.kirim(p),
      () => {
        // Lobi kompetisi: kembali ke detail kompetisinya (daftar meja), bukan ke beranda.
        const kompetisi = this.info?.kompetisi?.kode;
        this.kirim({ t: 'keluar' });
        this.keluarMeja(true, kompetisi);
      },
      {
        obrolan: this.obrolan,
        suara: this.suara,
        // Sambungan belum siap: pesan ditahan (draf tetap), sama seperti tombol meja.
        alasanTolak: () => (this.koneksi?.jenis === 'online' && (this.statusKini !== 'tersambung' || !this.koneksi.siapKirim()) ? TEKS_KONEKSI.nyambung : ''),
      },
    );
    this.pastikanJaga();
    this.nilaiPembaruan();
  }

  private tampilkanMeja() {
    if (this.layar === 'meja') {
      if (this.kontrol) return this.kontrol.perbarui(this.info, null);
      // Pemuat/galat sedang tampil: info terbaru sudah di this.info, dipakai saat meja siap.
      if (this.mejaTertunda) return;
    }
    // Dialog milik layar sebelumnya (mis. konfirmasi "Keluar dari meja?" di lobi saat host
    // memulai) tidak boleh ikut melayang di atas meja dengan teks yang sudah tidak berlaku.
    if (this.layar !== 'meja') tutupSemuaJendela();
    this.layar = 'meja';
    this.tinggalkanBeranda();
    this.elGame.style.visibility = 'visible';
    suasanaMusik('meja');
    this.siapkanMeja();
    window.dispatchEvent(new Event('resize'));
    this.mintaWakeLock();
    this.pastikanJaga();
  }

  /**
   * Pasang KontrolMeja begitu Phaser siap. Selama chunk Phaser diunduh (kunjungan pertama, sinyal lambat)
   * tampil pemuat "Nyiapin meja…"; kalau gagal dimuat, tampil galat dengan "Coba lagi" dan "Kembali ke
   * beranda" (simpanan offline tetap ada), bukan kanvas kosong tanpa jalan keluar.
   * `ulang`: percobaan dari tombol Coba lagi; kalau gagal lagi padahal sinyal ada, halaman dimuat ulang
   * (Chrome mengingat import() yang gagal per URL, jadi import ulang saja tidak cukup).
   */
  private siapkanMeja(ulang = false) {
    const nomor = ++this.nomorMuatMeja;
    // Game yang sudah ada dibangunkan; game baru menyalakan loop-nya sendiri saat boot.
    if (this.game) bangunkanGame(this.game.game);
    else this.game = buatGame(this.elGame);
    const penampung = this.game;
    const akar = this.ui;
    this.mejaTertunda = true;
    // Kalau Phaser sudah siap, pemuat ini diganti KontrolMeja di microtask yang sama (tidak sempat tampil).
    renderPemuatMeja(akar);
    penampung.scene.then(
      (scene) => {
        // Sudah pindah layar sebelum Phaser siap: tidurkan lagi loop yang baru menyala.
        if (this.layar !== 'meja') return tidurkanGame(penampung.game);
        if (nomor !== this.nomorMuatMeja || this.kontrol) return;
        this.mejaTertunda = false;
        this.kontrol = new KontrolMeja(this, scene, akar);
        this.kontrol.perbarui(this.info, this.view);
        if (this.hasilKompetisi) this.kontrol.terimaHasilKompetisi(this.hasilKompetisi);
        if (this.hasilSprint) this.kontrol.terimaHasilSprint(this.hasilSprint);
      },
      async (e: unknown) => {
        console.error('meja gagal dimuat', e);
        // Percobaan berikutnya membuat game baru (import ulang), bukan menunggu promise yang sudah ditolak.
        if (this.game === penampung) this.game = null;
        if (nomor !== this.nomorMuatMeja || this.layar !== 'meja' || this.kontrol) return;
        const pernahGagal = this.mejaPernahGagal;
        this.mejaPernahGagal = true;
        if ((ulang || pernahGagal) && (await adaJaringan())) {
          if (nomor === this.nomorMuatMeja && this.layar === 'meja') {
            // Sesudah dimuat ulang, permainan offline langsung dilanjutkan (sesi online tersambung lagi sendiri).
            if (this.jenis === 'offline') tandaiLanjutSetelahMuatUlang();
            location.reload();
          }
          return;
        }
        if (nomor !== this.nomorMuatMeja || this.layar !== 'meja') return;
        this.tampilkanGalatMeja(ulang ? PESAN_MEJA_MASIH_PUTUS : undefined);
      },
    );
  }

  private tampilkanGalatMeja(pesan?: string) {
    this.mejaTertunda = true;
    const nomor = this.nomorMuatMeja;
    const galat = renderGalatMeja(this.ui, {
      pesan,
      cobaLagi: async () => {
        galat.aturSibuk(true);
        const nyambung = await adaJaringan();
        // Pemain sudah keluar dari meja (Back) atau percobaan lain sudah berjalan.
        if (nomor !== this.nomorMuatMeja || this.layar !== 'meja' || !galat.el.isConnected) return;
        galat.aturSibuk(false);
        if (!nyambung) return galat.aturPesan(PESAN_MEJA_MASIH_PUTUS);
        this.siapkanMeja(true);
      },
      keBeranda: () => void this.konfirmasiKeluar('meja'),
    });
  }

  private mintaWakeLock() {
    if (this.wakeLock) return;
    const nav = navigator as Navigator & { wakeLock?: { request(t: 'screen'): Promise<{ release(): Promise<void> }> } };
    void nav.wakeLock
      ?.request('screen')
      .then((w) => {
        // Sudah pindah layar selagi menunggu izin: lepas lagi.
        if (this.layar !== 'meja') return void w.release().catch(() => undefined);
        this.wakeLock = w;
        (w as unknown as EventTarget).addEventListener?.('release', () => {
          if (this.wakeLock === w) this.wakeLock = null;
        });
      })
      .catch(() => undefined);
  }
}

pasangLandmarkUtama();
pasangInfo();
const aplikasi = new Aplikasi();
aplikasi.mulai();

// Penanda sekali pakai (sessionStorage, hanya tab ini) bahwa halaman dimuat ulang untuk melanjutkan meja offline.
function tandaiLanjutSetelahMuatUlang(): void {
  try {
    sessionStorage.setItem(KUNCI_LANJUT, '1');
  } catch {
    // Penyimpanan sesi tidak tersedia: pemain tinggal menekan Lanjutkan di beranda.
  }
}

function ambilLanjutSetelahMuatUlang(): boolean {
  try {
    const ada = sessionStorage.getItem(KUNCI_LANJUT) === '1';
    sessionStorage.removeItem(KUNCI_LANJUT);
    return ada;
  } catch {
    return false;
  }
}
/** sessionStorage, atau null kalau tidak bisa diakses (mode privat tertentu, data situs diblokir). */
function penyimpananSesi(): PenyimpananSesi | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/** Hapus toast dengan teks tertentu (mis. "Pakai versi terbaru…" yang dibatalkan karena pemain menyentuh layar). */
function hapusToast(pesan: string): void {
  for (const el of document.querySelectorAll<HTMLElement>('#toast .toast')) if (el.dataset.pesan === pesan) el.remove();
}

siapkanJendelaMalas();
// Untuk debug/uji saat pengembangan (mis. cek aplikasi.tutorial dari Playwright).
if (import.meta.env.DEV) (window as unknown as { __remiApp: Aplikasi }).__remiApp = aplikasi;
