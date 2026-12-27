const $ = (id) => document.getElementById(id);

/* ---------- Lensa di pembuka ---------- */
{
  const box = $('lensa');
  const world = box.querySelector('.dunia');
  const raw = world.querySelector('.lapis');
  const ready = raw.cloneNode(true);
  ready.classList.add('jadi');
  raw.after(ready);

  const RESULTS = {
    wag: ['Madosi - WAG', 'Anggota grup jadi tabel'],
    gmaps: ['Madosi - GMAPS', 'Tempat, lengkap dengan nomornya'],
    warna: ['Madosi - Color Picker', 'Foto jadi palet warna'],
    views: ['Madosi - Views', 'Jumlah views di tiap post'],
    iklan: ['Madosi - Iklan', 'Skor untuk tiap iklan'],
  };
  const names = Object.keys(RESULTS);
  const buttons = [...box.querySelectorAll('[data-ke]')];
  const tile = (name) => raw.querySelector(`.u-${name}`);
  let active = 'wag';

  function mark(name) {
    active = name;
    box.className = `lensa c-${name}`;
    $('hasil').replaceChildren(Object.assign(document.createElement('b'), { textContent: RESULTS[name][0] }), ` ${RESULTS[name][1]}`);
    for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.ke === name));
  }
  function put(x, y) {
    world.style.setProperty('--x', `${x}px`);
    world.style.setProperty('--y', `${y}px`);
  }
  // Dunianya bergeser supaya lensa selalu terlihat utuh, dan tepat di tengah pada layar sempit.
  function aim(name) {
    mark(name);
    const t = tile(name);
    const em = parseFloat(getComputedStyle(world).fontSize);
    const narrow = matchMedia('(max-width: 860px)').matches;
    const x = t.offsetLeft + t.offsetWidth / 2;
    const y = t.offsetTop + t.offsetHeight / 2;
    put(x, y);
    world.style.setProperty('--dx', `${narrow ? box.clientWidth / 2 - x : Math.min(2 * em, Math.max(box.clientWidth - x - 21 * em, 20 * em - x))}px`);
    world.style.setProperty('--dy', narrow ? `${box.clientHeight * .37 - y}px` : `${y > box.clientHeight * .6 ? -11 * em : Math.max(0, 19 * em - y)}px`);
  }

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let auto = !calm.matches;
  let paused = false;
  let visible = true;
  new IntersectionObserver(([entry]) => (visible = entry.isIntersecting)).observe(box);
  setInterval(() => auto && !paused && visible && !document.hidden && aim(names[(names.indexOf(active) + 1) % names.length]), 2270);
  for (const b of buttons) b.addEventListener('click', () => {
    auto = false;
    aim(b.dataset.ke);
  });

  // Dengan mouse, lensa bisa digerakkan sendiri.
  box.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || e.target.closest('.pilih') || box.clientWidth < world.offsetWidth * .8) return;
    paused = true;
    world.style.setProperty('--t', '.12s linear');
    const edge = world.getBoundingClientRect();
    const x = e.clientX - edge.left;
    const y = e.clientY - edge.top;
    put(x, y);
    const near = names.map((n) => {
      const t = tile(n);
      return [Math.hypot(Math.max(t.offsetLeft - x, 0, x - t.offsetLeft - t.offsetWidth), Math.max(t.offsetTop - y, 0, y - t.offsetTop - t.offsetHeight)), n];
    }).sort((a, b) => a[0] - b[0])[0][1];
    if (near !== active) mark(near);
  });
  box.addEventListener('pointerleave', () => {
    world.style.removeProperty('--t');
    paused = false;
    aim(active);
  });
  box.querySelector('.pilih').addEventListener('pointerenter', () => world.style.removeProperty('--t'));
  new ResizeObserver(() => aim(active)).observe(box);
}

/* ---------- Hitung waktu ---------- */
{
  const update = () => {
    const minutes = Math.round((+$('jumlah').value * +$('detik').value) / 60);
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    $('jumlahT').textContent = Number($('jumlah').value).toLocaleString('id-ID');
    $('detikT').textContent = $('detik').value;
    $('waktu').textContent = [h && `${h} jam`, m && `${m} menit`].filter(Boolean).join(' ') || '0 menit';
  };
  $('jumlah').addEventListener('input', update);
  $('detik').addEventListener('input', update);
  update();
}

/* ---------- Salin alamat halaman extension ---------- */
$('salin').addEventListener('click', async ({ currentTarget }) => {
  const label = currentTarget.querySelector('span');
  try {
    await navigator.clipboard.writeText('chrome://extensions');
    label.textContent = 'Tersalin';
  } catch {
    getSelection().selectAllChildren(currentTarget.querySelector('code'));
    label.textContent = 'Tekan Ctrl+C';
  }
  setTimeout(() => (label.textContent = 'Salin'), 2000);
});

/* ---------- Unduhan terkunci ---------- */
// Berkasnya terenkripsi (AES-256). Password yang benar adalah satu-satunya kunci, dan tidak disimpan di halaman ini.
{
  const list = window.MADOSI_UNDUHAN ?? {};
  for (const el of document.querySelectorAll('[data-versi]')) {
    const info = list[el.dataset.versi];
    if (info) el.textContent = `Versi ${info.versi}, ZIP ${info.kb} KB`;
  }

  const files = {};
  window.madosiTerima = (id, data) => (files[id] = data);
  const load = (id) => files[id] ?? new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `unduhan/${id}.js?v=${list[id]?.versi ?? ''}`;
    script.onload = () => (files[id] ? resolve(files[id]) : reject(new Error('rusak')));
    script.onerror = () => {
      script.remove();
      reject(new Error('gagal memuat'));
    };
    document.head.append(script);
  });
  const bytes = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

  async function open(data, password) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', hash: 'SHA-256', salt: bytes(data.salt), iterations: data.iterasi }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt'],
    );
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(data.iv) }, key, bytes(data.isi));
  }
  function save(buffer, name) {
    const url = URL.createObjectURL(new Blob([buffer], { type: 'application/zip' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  /* Kotak password: satu kotak dipakai bergantian, dan selalu mulai kosong untuk setiap extension. */
  const box = $('kotak');
  const input = $('sandi');
  const button = $('buka');
  const message = $('kabar');
  let id = null; // extension yang sedang diminta, null kalau kotaknya tertutup

  function say(kind, ...content) {
    message.className = `kabar ${kind}`;
    message.replaceChildren(...content);
    input.setAttribute('aria-invalid', String(kind === 'salah'));
  }
  function ready() {
    button.disabled = false;
    button.textContent = 'Unduh';
  }
  function ask(name) {
    id = name;
    const title = list[id]?.nama ?? 'Madosi';
    $('kotakJudul').textContent = `Unduh ${title}`;
    $('kotakIkon').src = `aset/ikon-${id}.webp`;
    $('minta').href = `https://wa.me/6287863228162?text=${encodeURIComponent(`Saya mau tanya tentang Chrome Extension ${title} dan minta password trialnya`)}`;
    input.value = '';
    say('');
    ready();
    box.showModal();
    input.focus();
  }
  for (const el of document.querySelectorAll('[data-unduh]')) el.addEventListener('click', (e) => {
    e.preventDefault();
    ask(el.dataset.unduh);
  });
  box.addEventListener('close', () => {
    id = null;
    input.value = '';
  });
  $('tutup').addEventListener('click', () => box.close());
  // Klik di luar kotak menutupnya. Tekanannya harus dimulai di luar, supaya menyeret pilihan teks tidak ikut menutup.
  let outside = false;
  box.addEventListener('pointerdown', (e) => (outside = e.target === box && !inside(e)));
  box.addEventListener('click', (e) => outside && e.target === box && box.close());
  function inside({ clientX: x, clientY: y }) {
    const r = box.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  }

  input.addEventListener('input', () => message.textContent && say(''));
  $('kunci').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (button.disabled) return;
    if (!input.value) {
      say('salah', 'Isi password dulu.');
      return input.focus();
    }
    if (!window.crypto?.subtle) return say('salah', 'Browser ini tidak bisa membuka unduhan. Pakai Google Chrome terbaru dan alamat yang diawali https.');
    const wanted = id;
    button.disabled = true;
    button.textContent = 'Membuka…';
    say('');
    try {
      const data = await load(wanted);
      const zip = await open(data, input.value).catch(() => null);
      if (id !== wanted) return; // kotaknya sudah ditutup atau berganti extension
      input.value = '';
      if (zip) {
        save(zip, `${list[wanted]?.nama ?? 'Madosi'}.zip`);
        const next = Object.assign(document.createElement('a'), { href: '#pasang', textContent: 'Lanjut ke cara pasang' });
        next.addEventListener('click', () => box.close());
        say('beres', 'Unduhan dimulai. ', next);
      } else {
        say('salah', 'Password salah. Perhatikan huruf besar dan kecilnya.');
        input.focus();
      }
    } catch {
      if (id !== wanted) return;
      say('salah', 'File gagal dimuat. Cek koneksi internetmu, lalu coba lagi.');
    }
    ready();
  });
}

/* ---------- Tombol WhatsApp ---------- */
const chat = $('apung');
const downloads = document.querySelector('.unduh ul');
function placeChat() {
  chat.classList.toggle('ringkas', scrollY > 120); // di layar lebar tulisannya tetap tampil, lihat gaya.css
  // Menepi selama daftar unduhan lewat di bawahnya, supaya tombol Unduh tidak tertutup.
  const a = chat.getBoundingClientRect();
  const b = downloads.getBoundingClientRect();
  chat.classList.toggle('minggir', a.top < b.bottom + 8 && a.bottom > b.top - 8 && a.left < b.right + 8);
}
addEventListener('scroll', placeChat, { passive: true });
addEventListener('resize', placeChat);
placeChat();
