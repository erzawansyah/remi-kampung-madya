// Tombol 😀 celetukan dan emoji di meja (0.11.0, usul pemilik sesudah 0.8.0 memindahkan celetukan ke dalam
// obrolan). Tombol bulat kecil di ujung kanan baris "Nama · skor" diriku (tata letaknya dicadangkan
// tataMeja.ts lewat ModelTata.tombolCepat, jadi tidak menutupi kartu dan bar aksi tidak menyempit). Diketuk =
// baki kecil di atasnya berisi SEMUA celetukan lalu SEMUA emoji DAFTAR_EMOTE (sama dengan baki 😊 obrolan,
// htmlIsiBakiCepat), bisa digulir. Satu ketukan = terkirim lewat gerbang obrolan yang sama (kirimObrolan:
// sambungan belum siap, jeda 1,2 detik) lalu bakinya tertutup. Ditutup juga lewat ketuk di luar, Escape,
// Back, tombolnya lagi, jendela yang terbuka (#ui inert), lembar obrolan dibuka, dan keluar dari meja.
//
// Isinya hanya DAFTAR_EMOTE; pesan orang tidak pernah lewat sini. Gelembung tetap dari pesan `emote` meja.

import type { KotakLayar } from '../game/MejaScene';
import { TEKS_OBROLAN } from '../konten/obrolan';
import { esc } from './dom';
import { htmlIsiBakiCepat, kirimObrolan, sisaJedaKirim, type Obrolan } from './obrolan';

/** Jarak baki dari tombolnya (px CSS), termasuk ekor kecil penunjuk tombol. */
const JARAK_BAKI = 10;
/** Jarak minimal baki dari bar atas dan tepi layar (px CSS). */
const TEPI = 8;

const SVG_SENYUM =
  '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0"/><path d="M9 9.5h.01M15 9.5h.01" stroke-width="3"/></svg>';

export interface OpsiCeletukCepat {
  /** #ui meja: tombol dan baki jadi anaknya (ikut inert saat ada jendela). */
  akar: HTMLElement;
  obrolan: Obrolan;
  /** Kirim emote ke meja (pesan `emote`, jalur yang sama dengan baki obrolan). */
  kirim: (isi: string) => void;
  /** Alasan belum bisa mengirim (sambungan belum siap); '' = boleh. */
  alasanTolak: () => string;
  /** Tautan "Buka obrolan" di bawah baki. */
  bukaObrolan: () => void;
  /** Tinggi bar atas (px CSS) yang tidak boleh ditutupi baki. */
  tinggiAtas: () => number;
  /** Bunyi klik dll. (opsional, supaya modul ini tidak bergantung pada efek). */
  saatKetuk?: () => void;
}

export class CeletukCepat {
  readonly tombol: HTMLButtonElement;
  private baki: HTMLElement | null = null;
  private kotak: KotakLayar | null = null;
  private timerJeda: ReturnType<typeof setTimeout> | null = null;
  private readonly pengamat: MutationObserver | null;
  private hancur = false;

  constructor(private readonly o: OpsiCeletukCepat) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tombol-cepat';
    b.hidden = true;
    b.setAttribute('aria-expanded', 'false');
    b.setAttribute('aria-controls', 'baki-cepat');
    b.setAttribute('aria-label', TEKS_OBROLAN.labelBaki);
    b.innerHTML = SVG_SENYUM;
    b.addEventListener('click', (ev) => {
      o.saatKetuk?.();
      if (this.terbuka) this.tutup(true);
      else this.buka(ev.detail === 0);
    });
    o.akar.appendChild(b);
    this.tombol = b;
    // Jendela terbuka (popup joker, panel mentung, hasil, dialog) = #ui dibuat inert: baki ditutup.
    this.pengamat =
      typeof MutationObserver === 'undefined'
        ? null
        : new MutationObserver(() => {
            if (this.o.akar.inert) this.tutup(false);
          });
    this.pengamat?.observe(o.akar, { attributes: true, attributeFilter: ['inert'] });
  }

  get terbuka(): boolean {
    return this.baki !== null;
  }

  /** Posisi tombol (kotak di layar dari scene.kotakLayar('tombolCepat')); null = tidak ada baris namaku. */
  aturPosisi(k: KotakLayar | null): void {
    if (this.hancur) return;
    this.kotak = k && k.w > 0 && k.h > 0 ? k : null;
    if (!this.kotak) {
      this.tutup(false);
      this.tombol.hidden = true;
      return;
    }
    this.tombol.hidden = false;
    const s = this.tombol.style;
    const x = `${Math.round(this.kotak.x)}px`;
    const y = `${Math.round(this.kotak.y)}px`;
    const w = `${Math.round(this.kotak.w)}px`;
    if (s.left !== x) s.left = x;
    if (s.top !== y) s.top = y;
    if (s.width !== w) s.width = s.height = w;
    if (this.baki) this.letakkanBaki(this.baki);
  }

  /** Cadangan kalau perubahan inert tidak teramati (detak kontrolMeja). */
  periksa(): void {
    if (this.baki && (this.o.akar.inert || this.tombol.hidden)) this.tutup(false);
  }

  /** Buka baki. Dari keyboard fokus langsung ke pesan pertama; dari sentuhan ke bakinya saja. */
  buka(dariKeyboard = false): void {
    if (this.hancur || this.baki || this.tombol.hidden || this.o.akar.inert) return;
    const el = document.createElement('div');
    el.id = 'baki-cepat';
    el.className = 'baki-cepat';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', TEKS_OBROLAN.labelBaki);
    el.tabIndex = -1;
    el.innerHTML = `
      <div class="isi-baki-cepat">${htmlIsiBakiCepat({ judul: false })}</div>
      <button type="button" class="tautan buka-obrolan" data-buka-obrolan>${esc(TEKS_OBROLAN.bukaObrolan)} <span aria-hidden="true">›</span></button>`;
    el.addEventListener('click', (ev) => {
      const t = ev.target as HTMLElement;
      if (t.closest('[data-buka-obrolan]')) {
        this.o.saatKetuk?.();
        this.tutup(false);
        return this.o.bukaObrolan();
      }
      const b = t.closest<HTMLButtonElement>('[data-emote]');
      if (!b || b.disabled) return;
      if (kirimObrolan(this.o.obrolan, b.dataset.emote!, this.o)) {
        this.o.obrolan.gulir = null;
        this.tutup(true);
      }
    });
    this.o.akar.appendChild(el);
    this.baki = el;
    this.letakkanBaki(el);
    this.aturJeda();
    this.tombol.setAttribute('aria-expanded', 'true');
    this.tombol.setAttribute('aria-label', TEKS_OBROLAN.tutupCepat);
    this.tombol.classList.add('aktif');
    document.addEventListener('pointerdown', this.saatSentuhLuar, true);
    if (dariKeyboard) el.querySelector<HTMLElement>('[data-emote]:not(:disabled)')?.focus({ preventScroll: true });
    else el.focus({ preventScroll: true });
  }

  /** Tutup baki. `kembalikanFokus` = fokus kembali ke tombol 😀 (Escape, kirim, tombolnya sendiri). */
  tutup(kembalikanFokus: boolean): void {
    if (!this.baki) return;
    document.removeEventListener('pointerdown', this.saatSentuhLuar, true);
    const diBaki = this.baki.contains(document.activeElement);
    this.baki.remove();
    this.baki = null;
    if (this.timerJeda) clearTimeout(this.timerJeda);
    this.timerJeda = null;
    this.tombol.setAttribute('aria-expanded', 'false');
    this.tombol.setAttribute('aria-label', TEKS_OBROLAN.labelBaki);
    this.tombol.classList.remove('aktif');
    if ((kembalikanFokus || diBaki) && !this.tombol.hidden && !this.o.akar.inert) this.tombol.focus({ preventScroll: true });
  }

  hancurkan(): void {
    this.tutup(false);
    this.hancur = true;
    this.pengamat?.disconnect();
    this.tombol.remove();
  }

  /** Ketuk di luar baki dan tombolnya = tutup (ketukannya tetap diteruskan ke yang diketuk). */
  private readonly saatSentuhLuar = (ev: Event) => {
    const t = ev.target as Node | null;
    if (!t || this.baki?.contains(t) || this.tombol.contains(t)) return;
    this.tutup(false);
  };

  /** Masih dalam jeda kirim: tombol pesan dimatikan sampai jedanya lewat. */
  private aturJeda(): void {
    const baki = this.baki;
    if (!baki) return;
    const sisa = sisaJedaKirim(this.o.obrolan);
    baki.querySelectorAll<HTMLButtonElement>('[data-emote]').forEach((b) => (b.disabled = sisa > 0));
    if (this.timerJeda) clearTimeout(this.timerJeda);
    this.timerJeda = sisa > 0 ? setTimeout(() => this.aturJeda(), sisa + 20) : null;
  }

  /** Baki rata kanan dengan tombolnya, tepat di atasnya; tingginya dibatasi ruang sampai bar atas. */
  private letakkanBaki(el: HTMLElement): void {
    const k = this.kotak;
    if (!k) return;
    const lebarLayar = document.documentElement.clientWidth || window.innerWidth;
    const kanan = Math.max(TEPI, lebarLayar - (k.x + k.w));
    const bawah = k.y - JARAK_BAKI;
    const maks = Math.max(120, bawah - this.o.tinggiAtas() - TEPI);
    el.style.right = `${Math.round(kanan)}px`;
    el.style.top = `${Math.round(bawah)}px`;
    el.style.maxHeight = `${Math.round(maks)}px`;
    // Ekor baki menunjuk ke tengah tombol.
    el.style.setProperty('--ekor-kanan', `${Math.round(k.w / 2 - 6)}px`);
  }
}
