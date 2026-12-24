{
  const CAT = [
    ["top", "Największe marki"],
    ["rpg", "RPG i anime"],
    ["film", "Filmy i bajki"],
    ["sport", "Sport i inne"],
    ["oth", "Inne serie"],
    ["gen", "Reszta według gatunku"],
  ];
  const GEN = [
    "Platformówki",
    "RPG",
    "Strategie",
    "Przygodowe",
    "Akcja",
    "Strzelanki",
    "Bijatyki",
    "Wyścigi",
    "Sport",
    "Logiczne",
    "Symulacje",
    "Karty, plansza, quizy",
    "Minigry i muzyka",
    "Flippery",
    "Bez gatunku",
    "Zbiory klasyków",
    "Zestawy 2w1 i więcej",
  ];
  const RN = { N: "Nintendo Life", G: "GamesRadar+", R: "Retro Dodo", T: "Time Extension", D: "Digital Trends", C: "Claude" };
  const LAB = { y: "Biorę", m: "Może", n: "Odpada", u: "Bez decyzji", a: "Wszystkie" };
  const $ = (i) => document.getElementById(i),
    $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
  const ico = (n) => `<svg aria-hidden="true"><use href="#${n}"/></svg>`;
  const pl = (n) => (n === 1 ? "gra" : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? "gry" : "gier");
  const size = (mb) =>
    mb < 1 ? Math.ceil(mb * 1024) + " KB" : mb < 1000 ? Math.round(mb) + " MB" : (mb / 1024).toFixed(1).replace(".", ",") + " GB";
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const NET = !!window.GD;
  /* Kolory */
  const FC = ["#d8152d", "#0a5fd0", "#ffc21a", "#12873f", "#f26a1b", "#0a8088", "#2aa7e0"];
  const DVX = { "3ds": "#d8152d", sw: "#ffc21a", ps4: "#0a5fd0", x360: "#12873f" };
  const GC = [
    "#d8152d",
    "#0a5fd0",
    "#12873f",
    "#0a8088",
    "#f26a1b",
    "#22386b",
    "#a81440",
    "#ffc21a",
    "#2aa7e0",
    "#e8437a",
    "#6b8a0c",
    "#8a5426",
    "#ff8a3c",
    "#46587a",
    "#3f6f96",
    "#0b7a4b",
    "#5a6b86",
  ];
  const on = (c) => {
    const n = parseInt(c.slice(1), 16);
    return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 130 ? "#141a26" : "#fff";
  };
  const cc = (c) => `--c:${c};--o:${on(c)}`;
  const gc = (g) => cc(GC[Math.max(0, GEN.indexOf(g.g))]);
  /* Zdjęcia i rysunki konsol */
  const PH = { n3ds: "3ds", switch: "sw", ps4: "ps4", x360: "x360" };
  const src = (k) => (NET ? GD.ic[k] : k + ".webp");
  document.documentElement.style.setProperty("--fl", `url(${src("tex/tile")})`);
  document.documentElement.style.setProperty("--gr", `url(${src("tex/grain")})`);
  const PC = matchMedia("(min-width:1000px)");
  const icon = (p) => src(PH[p] ? "ph/" + PH[p] : "ic/" + p);
  const UI = "lista3ds-ui";
  const lsk = (p) => (p === "gba" ? "gba-lista-v1" : "lista3ds-" + p);
  let LS = true;
  try {
    localStorage.setItem("lista-t", "1");
    localStorage.removeItem("lista-t");
  } catch (e) {
    LS = false;
  }
  const load = (k, d) => {
    try {
      return JSON.parse(localStorage.getItem(k)) || d;
    } catch (e) {
      return d;
    }
  };
  /* Zapis wyborów. Druga otwarta karta mogła w międzyczasie zapisać nowsze wybory, więc najpierw je dołączam
     (wygrywa nowszy wpis), a dopiero potem zapisuję całość. Nieudany zapis pokazuje czerwony pasek. */
  let saveErr = false;
  const keep = (k, v) => {
    if (k !== UI) {
      wtLater();
      const o = load(k, null);
      if (o && typeof o === "object") for (const i in o) if (at(o[i]) > at(v[i])) v[i] = o[i];
    }
    const s = JSON.stringify(v);
    try {
      localStorage.setItem(k, s);
    } catch (e) {
      try {
        localStorage.removeItem("wtyczka-v1");
        localStorage.setItem(k, s);
        return;
      } catch (e2) {}
      if (k !== UI && !saveErr) {
        saveErr = true;
        const b = document.createElement("div");
        b.id = "saveerr";
        b.setAttribute("role", "alert");
        b.innerHTML =
          'Przeglądarka nie zapisuje wyborów (brak miejsca albo tryb prywatny). Po zamknięciu strony mogą zniknąć. <button class="btn" data-bk="o">Zapisz kopię wyborów</button>';
        document.body.prepend(b);
      }
    }
  };
  let CT = {},
    DEV = [],
    DV = null,
    PL = [],
    P = {},
    pid = "",
    ST = {},
    CAT_ = {},
    G = [],
    by = {},
    groups = [],
    gk = {},
    st = {},
    ui = Object.assign({ tab: "konsole", kg: "", ls: "y", lg: "", sf: "a", md: "" }, load(UI, {})),
    hist = [],
    limit = 60,
    query = "";

  /* Wybory. st[id]='y|sekundy'; wygrywa nowszy wpis */
  const val = (g) => {
    const s = st[g.i];
    return s != null ? s.split("|")[0] : "";
  };
  const at = (s) => (s == null ? 0 : +s.split("|")[1] || 0);
  const now = () => Math.floor(Date.now() / 1000);
  const put = (gs, v) => {
    const t = now();
    for (const g of gs) st[g.i] = v + "|" + Math.max(t, at(st[g.i]) + 1);
    keep(lsk(sk(pid)), st);
    push(
      sk(pid),
      gs.map((g) => g.i),
    );
  };
  /* Historia do „Cofnij”: wpisy [klucz platformy, id gry, poprzedni wybór]; działa w każdej zakładce i po zmianie platformy */
  const rec = (l) => {
    const h = l.map(([K, i]) => [K, i, ST[K][i] == null ? "" : ST[K][i].split("|")[0]]);
    if (!h.length) return;
    hist.push(h);
    if (hist.length > 200) hist.shift();
  };
  const putRaw = (K, l) => {
    const m = ST[K],
      t = now();
    for (const [i, v] of l) m[i] = v + "|" + Math.max(t, at(m[i]) + 1);
    keep(lsk(K), m);
    push(
      K,
      l.map((x) => x[0]),
    );
  };
  const act = (gs, v) => {
    rec(gs.map((g) => [sk(pid), g.i]));
    put(gs, v);
    if (gs.length > 1) toast(`Zmieniono ${gs.length} ${pl(gs.length)}`);
    marks();
  };
  const undo = () => {
    const h = hist.pop();
    if (!h) return false;
    const byK = {};
    for (const [K, i, v] of h) (byK[K] = byK[K] || []).push([i, v]);
    for (const K in byK) putRaw(K, byK[K]);
    toast("");
    marks();
    return true;
  };
  /* Pasek „Zmieniono N gier · Cofnij” po zmianie wielu gier naraz */
  let toastT = 0;
  const toast = (t) => {
    let e = $("toast");
    if (!e) {
      e = document.createElement("div");
      e.id = "toast";
      e.setAttribute("role", "status");
      e.innerHTML = '<span></span><button class="btn" id="tundo">Cofnij</button>';
      document.body.append(e);
    }
    clearTimeout(toastT);
    e.hidden = !t;
    if (!t) return;
    e.firstChild.textContent = t;
    toastT = setTimeout(() => (e.hidden = true), 9000);
  };
  const same = (gs) => {
    const v = val(gs[0]);
    return gs.every((g) => val(g) === v) ? v : "";
  };
  const pickG = (id) => (id[0] === "@" ? gk[id.slice(1)].gs : [by[id]]);

  /* Zapis w chmurze: dokument na konsolę i platformę (lists/main = GBA na 3DS); duże katalogi dzielone na części ~n */
  const sk = (p) => (DV.id === "3ds" ? p : DV.id + "-" + p),
    pidOf = (K) => K.split("-").pop(),
    zOf = (K) => CT[pidOf(K)].z || 1;
  const shard = (K, i) => {
    const z = zOf(K);
    return z < 2 ? 0 : parseInt(i.slice(0, 4), 16) % z;
  };
  let ready = false,
    timer = 0,
    busy = false;
  const dirty = new Set();
  const SYN = "Wybory zapisują się same, także między telefonem a komputerem.";
  const sync = (t) => {
    $("sync").textContent = t;
  };
  const later = (ms) => {
    clearTimeout(timer);
    timer = setTimeout(flush, ms);
  };
  function push(K, ids) {
    syMark(K, ids);
    for (const i of ids) dirty.add(K + "~" + shard(K, i));
    if (ready) later(900);
  }
  async function flush() {
    if (busy || !ready) return;
    busy = true;
    let bad = false;
    for (const q of [...dirty]) {
      const [K, n] = q.split("~"),
        o = {};
      for (const i in ST[K]) if (shard(K, i) == n) o[i] = ST[K][i];
      dirty.delete(q);
      try {
        await db.doc("lists/" + (K === "gba" ? "main" : K) + (+n ? "~" + n : "")).set({ s: o });
        sync(SYN);
      } catch (e) {
        bad = true;
        dirty.add(q);
        sync("Zapis w chmurze chwilowo nie działa. Wybory są w tej przeglądarce.");
      }
    }
    busy = false;
    if (dirty.size) later(bad ? 6000 : 900);
  }
  let db = null,
    assets = null,
    docs = [],
    CA = {},
    C = {};
  async function cloud() {
    if (NET) {
      for (const e of $$("[data-full]")) e.remove();
      $("bout").hidden = $("save").hidden = $("saveall").hidden = false;
      sync(LS ? "Wybory zapisują się w tej przeglądarce. Kopię zapiszesz i wczytasz przyciskami obok." : NOLS);
      dl = {
        save: async ({ filename, data }) => {
          const a = document.createElement("a");
          a.href = URL.createObjectURL(new Blob([data], { type: /json$/.test(filename) ? "application/json" : "text/plain" }));
          a.download = filename;
          document.body.append(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(a.href), 9000);
        },
      };
      return;
    }
    const use = async (n) => {
      try {
        return window.claude ? await window.claude.use(n) : null;
      } catch (e) {
        return null;
      }
    };
    use("downloads").then((d) => {
      if (d) {
        dl = d;
        $("save").hidden = $("saveall").hidden = $("bout").hidden = false;
        for (const e of $$("[data-full]")) e.hidden = false;
        if (ui.tab === "konsole") konsole();
      }
    });
    db = await use("db");
    if (!db) {
      sync("Wybory zapisują się tylko w tej przeglądarce.");
      return;
    }
    db.collection("lists").onSnapshot(
      (q) => {
        const cached = q.metadata && q.metadata.fromCache;
        let ch = false;
        const seen = {};
        for (const d of q.docs) {
          const [a, n = 0] = d.id.split("~"),
            K = a === "main" ? "gba" : a;
          if (!ST[K]) continue;
          const o = d.data().s || {},
            m = ST[K];
          seen[K + "~" + n] = 1;
          let c = false,
            mine = false;
          for (const k in o)
            if (at(o[k]) > at(m[k])) {
              m[k] = o[k];
              c = true;
            }
          for (const k in m) if (shard(K, k) == n && at(m[k]) > at(o[k])) mine = true;
          if (c) {
            ch = true;
            keep(lsk(K), m);
          }
          if (mine && !cached) dirty.add(K + "~" + n);
        }
        if (ch) {
          if (ui.tab === "konsole") konsole();
          else if (ui.tab === "serie") marks();
          else view();
        }
        if (cached) return;
        for (const K in ST)
          for (const k in ST[K]) {
            const q = K + "~" + shard(K, k);
            if (!seen[q]) dirty.add(q);
          }
        ready = true;
        sync(SYN);
        if (dirty.size && !busy) later(900);
      },
      () => sync("Nie udało się połączyć z zapisem w chmurze. Wybory są w tej przeglądarce."),
    );
    db.collection("covers").onSnapshot(
      (q) => {
        docs = q.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((d) => /^[\w-]{8,80}$/.test(d.a))
          .sort((a, b) => a.t - b.t);
        CA = {};
        for (const d of docs) {
          const c = (CA[d.pl || "gba"] = CA[d.pl || "gba"] || {});
          for (const i in d.m || {}) c[i] = { u: d.a, W: +d.w, H: +d.h, p: d.m[i].map(Number), d: d.id };
        }
        C = CA[pid] || {};
        covUi();
        if (!impBusy) redraw();
      },
      () => {},
    );
    assets = await use("assets");
    covUi();
  }

  /* Synchronizacja przez Dysk Google. Skrypt Google Apps Script na koncie użytkowniczki trzyma wybory w pliku
     na jej Dysku i scala je (wygrywa nowszy wpis). Adres skryptu z kluczem („kod synchronizacji”) jest tylko
     w pamięci tej przeglądarki, nigdy w kodzie strony. Strona wysyła zmienione wybory kilka sekund po kliknięciu
     i pobiera nowe przy starcie, po powrocie do karty i co kilka minut. */
  const SYK = "synchronizacja-v1",
    SYRE = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]{20,}\/exec\?k=[\w-]{16,}$/;
  let sy = (() => {
      try {
        const o = JSON.parse(localStorage.getItem(SYK) || "null");
        return o && SYRE.test(o.u) ? o : null;
      } catch (e) {
        return null;
      }
    })(),
    syD = {},
    syAll = true,
    syBusy = false,
    syIn = false,
    syT = 0,
    syW = "";
  const syKeep = () => {
    try {
      if (sy) localStorage.setItem(SYK, JSON.stringify(sy));
      else localStorage.removeItem(SYK);
    } catch (e) {}
  };
  function syMark(K, ids) {
    if (!sy || syIn) return;
    const s = (syD[K] = syD[K] || new Set());
    for (const i of ids) s.add(i);
    syLater(4000);
  }
  const syLater = (ms) => {
    clearTimeout(syT);
    syT = setTimeout(syGo, ms);
  };
  const odswiezWidok = () => {
    if (ui.tab === "konsole") konsole();
    else if (ui.tab === "karty") marks();
    else view();
  };
  async function syGo() {
    if (!sy || syBusy) return;
    if (document.hidden && !Object.keys(syD).length) return;
    syBusy = true;
    const wyslane = syD,
      s = {};
    syD = {};
    if (syAll) {
      for (const K in ST) if (Object.keys(ST[K]).length) s[K] = ST[K];
    } else
      for (const K in wyslane) {
        s[K] = {};
        for (const i of wyslane[K]) if (ST[K] && ST[K][i] != null) s[K][i] = ST[K][i];
      }
    const w = wtO && wtO !== syW ? wtO : "";
    try {
      const r = await fetch(sy.u, { method: "POST", body: JSON.stringify({ s, x: dodatkiKopia(), w }) });
      if (!r.ok) throw Error("serwer odpowiada " + r.status);
      const d = await r.json();
      if (!d.ok) throw Error(d.blad || "błąd skryptu");
      syIn = true;
      let n = 0;
      try {
        n = merge(d.s || {});
        dodatkiWczytaj(d.x);
      } finally {
        syIn = false;
      }
      if (w) syW = w;
      syAll = false;
      sy.t = Date.now();
      sy.e = "";
      syKeep();
      if (n) odswiezWidok();
    } catch (e) {
      for (const K in wyslane) {
        const z = (syD[K] = syD[K] || new Set());
        for (const i of wyslane[K]) z.add(i);
      }
      sy.e = e && e.message ? e.message : String(e);
      syKeep();
      syLater(60000);
    } finally {
      syBusy = false;
      syUi();
      if (Object.keys(syD).length && !sy.e) syLater(4000);
    }
  }
  function syUi() {
    const e = $("sys"),
      gdzie = sy ? "" : "Wybory są tylko w tej przeglądarce. ";
    const godz = (t) => new Date(t).toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" });
    const t = !sy
      ? "Wybory są tylko w tej przeglądarce. Połącz z Dyskiem Google, żeby mieć je na każdym urządzeniu."
      : sy.e
        ? `Synchronizacja chwilowo nie działa (${sy.e}). Wybory są bezpieczne w tej przeglądarce; spróbuję ponownie za minutę.`
        : sy.t
          ? `Połączono z Dyskiem Google. Ostatnia synchronizacja: ${godz(sy.t)}.`
          : "Połączono z Dyskiem Google. Synchronizuję…";
    if (e) e.textContent = t;
    if ($("sync")) $("sync").textContent = sy ? t : gdzie + "Kopię zapiszesz i wczytasz przyciskami obok.";
    if ($("sybtn")) $("sybtn").textContent = sy ? "Synchronizuj teraz" : "Wklej kod synchronizacji";
    if ($("syoff")) $("syoff").hidden = !sy;
  }
  function syUstaw(u) {
    u = (u || "").trim();
    if (!SYRE.test(u)) return false;
    sy = { u, t: 0, e: "" };
    syAll = true;
    syKeep();
    syUi();
    syGo();
    return true;
  }
  function syStart() {
    // link parujący: …/#sync=<kod>; po odczytaniu usuwam go z paska adresu
    const m = /^#sync=(.+)$/.exec(location.hash);
    if (m) {
      history.replaceState(null, "", location.pathname + location.search);
      const u = decodeURIComponent(m[1]);
      if (!sy || sy.u !== u) {
        if (SYRE.test(u) && confirm("Połączyć tę przeglądarkę z Twoim Dyskiem Google? Wybory z tego urządzenia i z Dysku połączą się, a potem będą synchronizować się same."))
          syUstaw(u);
      }
    }
    syUi();
    if (sy) syGo();
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && sy && Date.now() - (sy.t || 0) > 20000) syGo();
      if (document.hidden && Object.keys(syD).length) syGo();
    });
    setInterval(() => {
      if (sy && !document.hidden) syGo();
    }, 300000);
  }

  /* Obrazki z publicznych zbiorów. u: linie „[nr zbioru]rodzaje|plik” (b okładka, s ekran, t tytuł) albo „@…” ze sklepu; „~” = inna wersja gry */
  let REP = [];
  const OKI = {};
  const J = "https://cdn.jsdelivr.net/gh/",
    W = "https://raw.githubusercontent.com/";
  const gh = (r, b, f) => [J + r + "@" + b + "/" + f, W + r + "/" + b + "/" + f];
  function shots(g) {
    const o = [],
      lib = (CT[pid] || {}).rp;
    for (let l of (g.u || "").split("\n")) {
      if (!l) continue;
      let v = 0;
      if (l[0] === "~") {
        v = 1;
        l = l.slice(1);
      }
      const add = (k, us) => o.push({ k, v, us });
      if (/^https:/.test(l)) add("b", [l]);
      else if (l[0] === "@") {
        const c = l[1],
          r = l.slice(2);
        if (c === "n") add("b", ["https://img-eshop.cdn.nintendo.net/i/" + r + ".jpg"]);
        else if (c === "p" || c === "e")
          add("b", [
            `https://store.playstation.com/store/api/chihiro/00_09_000/container/${c === "p" ? "US" : "GB"}/en/999/${r}/image?w=360&h=360`,
          ]);
        else if (c === "x") {
          const f = "titles/" + r + "/artwork/";
          add("b", gh("xenia-manager/x360db", "main", f + "boxart.jpg"));
        } else if (c === "1" || c === "2") add("b", gh(`xlenore/${c === "1" ? "psx" : "ps2"}-covers`, "main", `covers/default/${r}.jpg`));
        else if (c === "g") add("b", ["https://art.gametdb.com/ds/coverS/" + r + ".png"]);
        else if (c === "h") add("b", ["https://art.gametdb.com/3ds/coverM/" + r + ".jpg"]);
        else if (c === "c" || c === "w") {
          const [ks, id] = r.split("|"),
            N = { b: "banner", s: "screenshots/screenshot_1", t: "top_image", i: "icon" };
          for (const k of ks)
            add(k === "i" ? "b" : k, gh("ghost-land/3dsdb", "main", `db/3ds/${c === "c" ? "base" : "dsiware"}/${id}/${N[k]}.jpg`));
        }
      } else {
        const m = /^(\d*)([bst]+)\|(.*)$/.exec(l);
        if (!m) continue;
        const r = REP[m[1] === "" ? lib : +m[1]],
          N = { b: "Boxarts", s: "Snaps", t: "Titles" };
        for (const k of m[2])
          add(k, gh("libretro-thumbnails/" + r, r === "Sega_-_Naomi" ? "main" : "master", `Named_${N[k]}/${encodeURIComponent(m[3])}.png`));
      }
    }
    const w = (x) => (x.v ? 10 : 0) + (x.k === "b" ? 0 : x.k === "s" ? 1 : 2);
    return o.sort((a, b) => w(a) - w(b));
  }
  const small = (u) =>
    /chihiro/.test(u)
      ? [wsrv(u, 240), u.replace("w=360&h=360", "w=240&h=240")]
      : /raw\.githubusercontent|jsdelivr/.test(u)
        ? []
        : [wsrv(u, 240), u];
  const wsrv = (u, w) => `https://wsrv.nl/?url=${encodeURIComponent(u)}&w=${w}&output=webp&q=75`;
  /* chain: pełne obrazki; mini: małe wersje na kafelki */
  const chain = (g) => shots(g).flatMap((x) => x.us);
  const mini = (g) =>
    shots(g).flatMap((x) =>
      x.k === "b" && /^https:\/\/(cdn\.jsd|raw)/.test(x.us[0]) ? [wsrv(x.us[x.us.length - 1], 240), ...x.us] : small(x.us[0]),
    );
  /* Gotowe zestawy: 64 małe okładki w jednym pliku ok/<platforma>-<nr>.avif, g.c=[numer,szer,wys] */
  let late = "";
  const OKP = !NET || GD.ok,
    SW = 1344,
    SH = 1408,
    WARM = {};
  const OKU = {},
    okf = (p, k) => (NET ? `ok/${p}-${k}.avif` : (OKU[p] || [])[k] || "");
  /* W Claude okładki platformy leżą w jednym pliku; tu dzielę go z powrotem na zestawy */
  const unpack = async (p) => {
    const n = CT[p].ok;
    if (!n) return;
    const x = await fetch(`okb/${p}.avif`);
    if (!x.ok) throw 0;
    const b = await x.arrayBuffer();
    let o = 0;
    OKU[p] = n.map((l) => {
      const u = URL.createObjectURL(new Blob([new Uint8Array(b, o, l)], { type: "image/avif" }));
      o += l;
      return u;
    });
  };
  function warm(p, K, n) {
    if (!OKP) return Promise.resolve();
    if (!NET && !OKU[p]) {
      if (!CT[p].ok) return Promise.resolve();
      OKU[p] = [];
      return unpack(p)
        .then(() => warm(p, K, n))
        .then(
          () => {
            if (late === p && pid === p) redraw();
          },
          () => {
            delete OKU[p];
          },
        );
    }
    const w = (WARM[p] = WARM[p] || []),
      m = Math.ceil(K.G.reduce((a, g) => Math.max(a, g.c ? g.c[0] + 1 : 0), 0) / 64);
    const go = (k) =>
      w[k] ||
      (w[k] = (() => {
        const i = new Image();
        i.src = okf(p, k);
        return i.decode().catch(() => {});
      })());
    const a = [];
    for (let k = 0; k < Math.min(m, n); k++) a.push(go(k));
    const f = Promise.all(a);
    // na telefonie nie pobieram w tle wszystkich zestawów okładek platformy; pobierają się, gdy są widoczne
    if (matchMedia("(pointer:coarse)").matches || (navigator.connection && navigator.connection.saveData)) return f;
    f.then(() => {
      let k = n;
      const next = () => {
        if (k < m) go(k++).then(next);
      };
      next();
      next();
    });
    return f;
  }
  /* Okładki z sieci idą kolejką: najpierw to, co widać, spokojnym tempem. Sklepy blokują, gdy pobiera się za szybko */
  const QH = new Set(),
    QL = [],
    PF = new Set();
  let qN = 0,
    qBad = 0,
    qStop = 0,
    qLast = 0,
    qT = 0;
  const qio = new IntersectionObserver(
    (es) => {
      for (const e of es)
        if (e.isIntersecting) {
          qio.unobserve(e.target);
          if (e.target.dataset.q) {
            QH.add(e.target);
            qgo();
          }
        }
    },
    { rootMargin: "700px" },
  );
  const scan = () => {
    for (const i of $$("img[data-q]:not([data-w])")) {
      i.dataset.w = 1;
      qio.observe(i);
    }
  };
  function qgo() {
    clearTimeout(qT);
    const t = Date.now();
    if (t < qStop) {
      qT = setTimeout(qgo, qStop - t);
      return;
    }
    while (qN < 8) {
      const gap = QH.size ? 90 : 350;
      if (Date.now() - qLast < gap) {
        qT = setTimeout(qgo, gap);
        return;
      }
      let i = null;
      for (const x of QH) {
        QH.delete(x);
        if (x.isConnected && x.dataset.q) {
          i = x;
          break;
        }
      }
      if (!i) {
        const u = QL.shift();
        if (!u) return;
        if (PF.has(u)) continue;
        i = new Image();
        i.referrerPolicy = "no-referrer";
        i.dataset.q = u;
      }
      qLast = Date.now();
      qN++;
      const u = i.dataset.q;
      delete i.dataset.q;
      PF.add(u);
      let d = 0;
      const end = (ok) => {
        if (d++) return;
        qN--;
        qBad = ok ? 0 : qBad + 1;
        if (qBad > 14) {
          qBad = 0;
          qStop = Date.now() + 40000;
        }
        qgo();
      };
      i.addEventListener("load", () => end(1), { once: true });
      i.addEventListener("error", () => end(0), { once: true });
      i.src = u;
    }
  }
  function ahead(gs) {
    if (!NET) return;
    QL.length = 0;
    for (const g of gs) {
      if (QL.length > 150) break;
      if ((g.c && OKP) || !g.u || local(g)) continue;
      const u = mini(g)[0];
      if (u && !PF.has(u)) QL.push(u);
    }
    qgo();
  }
  /* Okładki dociągnięte na dysk skryptem pobierz-okladki.py: okl/<platforma>.js to spis */
  const LOC = {};
  const local = (g, p = pid) => LOC[p] && LOC[p].get(g.i);
  function spis(p) {
    if (!NET || !GD.ok || !/^(switch|ps4)$/.test(p)) return Promise.resolve();
    return new Promise((r) => {
      const e = document.createElement("script");
      e.src = `okl/${p}.js?${Math.floor(Date.now() / 60000)}`;
      e.onload = () => {
        const m = new Map();
        for (const x of ((window.OKL || {})[p] || "").split(" "))
          if (x) m.set(x.replace("*", ""), `okl/${p}/${x.endsWith("*") ? x.slice(0, -1) + ".jpg" : x + ".webp"}`);
        LOC[p] = m;
        e.remove();
        r();
      };
      e.onerror = () => {
        e.remove();
        r();
      };
      document.head.append(e);
    });
  }

  const RT = { cd: 0.72, box: 0.76, gba: 1 };
  const ph = (g) =>
    `<span class="ph" style="${gc(g)}"><img src="${icon(pid)}" alt=""><b class="${g.t.length > 30 ? "l" : ""}">${esc(g.t)}</b></span>`;
  function pic(g, big = 0, c = C[g.i]) {
    const r = RT[(CT[pid] || {}).sh] || 0.76;
    if (c) {
      const [x, y, w, h] = c.p,
        f = (a, b) => (b > 0 ? (a / b) * 100 : 0);
      return `<span class="pic" role="img" aria-label="${esc(g.t)}" style="--r:${w / h};background-image:url(/_blob/${c.u});background-size:${(c.W / w) * 100}% ${(c.H / h) * 100}%;background-position:${f(x, c.W - w)}% ${f(y, c.H - h)}%"></span>`;
    }
    const net = (l, b) => {
      const q = (b ? "b" : "") + pid + g.i,
        k = OKI[q] || { n: 0, r },
        u = l[k.n];
      return u
        ? [
            k.r,
            `<img ${b || OKI[q] ? "src" : "data-q"}="${esc(u)}" alt="${esc(g.t)}" decoding="${OKI[q] ? "sync" : "async"}" referrerpolicy="no-referrer" data-im="${g.i}" data-b="${b ? 1 : ""}" data-n="${k.n}">`,
          ]
        : null;
    };
    if (g.c && OKP && okf(pid, g.c[0] >> 6)) {
      const [n, w, h] = g.c,
        x = ((n % 64) % 8) * 168,
        y = ((n % 64) >> 3) * 176,
        f = (a, b) => (b > 0 ? (a / b) * 100 : 0),
        // małe kafelki tylko z gotowego zestawu (bez drugiej kopii z sieci, oszczędza dane na telefonie)
        o = NET && big ? net(chain(g), big) : null;
      return `<span class="pic sh" role="img" aria-label="${esc(g.t)}" style="--r:${w / h}"><i style="background:url(${okf(pid, n >> 6)}) ${f(x, SW - w)}% ${f(y, SH - h)}%/${(SW / w) * 100}% ${(SH / h) * 100}%"></i>${o ? o[1] : ""}</span>`;
    }
    if (local(g))
      return `<span class="pic sh" role="img" aria-label="${esc(g.t)}" style="--r:1"><i style="background:url(${local(g)}) center/cover"></i>${big && g.u ? (net(chain(g), 1) || [])[1] || "" : ""}</span>`;
    if (NET && g.u) {
      const o = net(big ? [...mini(g).slice(0, 1), ...chain(g)] : mini(g), big);
      if (o) return `<span class="pic cz" style="--r:${o[0]}">${ph(g)}${o[1]}</span>`;
    }
    return ph(g).replace('style="', `style="--r:${r};`);
  }
  document.addEventListener(
    "load",
    (e) => {
      const i = e.target;
      if (i.tagName !== "IMG") return;
      if (i.dataset.im) {
        const p = i.parentNode,
          r = Math.max(0.45, Math.min(2.4, i.naturalWidth / i.naturalHeight || 1));
        if (!p.classList.contains("sh")) {
          p.style.setProperty("--r", r);
        }
        p.classList.remove("cz");
        p.classList.add("ok");
        OKI[(i.dataset.b ? "b" : "") + pid + i.dataset.im] = { n: +i.dataset.n, r };
      } else if ("sh" in i.dataset && i.naturalWidth <= 340) i.classList.add("px");
    },
    true,
  );
  document.addEventListener(
    "error",
    (e) => {
      const i = e.target;
      if (i.tagName !== "IMG") return;
      if (i.dataset.im) {
        const g = by[i.dataset.im],
          n = +i.dataset.n + 1,
          u = g && (i.dataset.b ? (g.c && OKP ? chain(g) : [...mini(g).slice(0, 1), ...chain(g)]) : mini(g))[n];
        if (u) {
          i.dataset.n = n;
          if (i.dataset.b) i.src = u;
          else {
            i.dataset.q = u;
            QH.add(i);
            qgo();
          }
        } else {
          const q = i.parentNode,
            t = +(i.dataset.r || 0);
          q.classList.remove("cz");
          if (t < 3 && !q.classList.contains("sh")) {
            i.dataset.r = t + 1;
            setTimeout(() => {
              if (!i.isConnected) return;
              i.dataset.n = 0;
              i.dataset.q = mini(g)[0];
              QH.add(i);
              qgo();
            }, [25e3, 9e4, 3e5][t]);
          } else i.remove();
        }
      } else if ("sh" in i.dataset) {
        const u = i.dataset.sh;
        if (u) {
          i.dataset.sh = "";
          i.src = u;
        } else i.remove();
      }
    },
    true,
  );
  /* dodatkowe obrazki: ekran z gry i ekran tytułowy */
  function more2(g) {
    if (!NET) return "";
    const s = shots(g).filter((x) => !x.v),
      o = s
        .slice(1)
        .filter((x) => x.k !== "b")
        .slice(0, 2);
    return o.length
      ? `<div class="shots">${o.map((x) => `<img src="${esc(x.us[0])}" data-sh="${esc(x.us[1] || "")}" alt="Ekran z gry ${esc(g.t)}" loading="lazy" referrerpolicy="no-referrer">`).join("")}</div>`
      : "";
  }
  function fan(gs) {
    const w = (g) => (C[g.i] || (NET && g.u) ? 0 : 1),
      s = [...gs].sort((a, b) => w(a) - w(b) || (b.r || "").length - (a.r || "").length || (b.b || 0) - (a.b || 0)).slice(0, 3);
    return `<span class="fan${s.length === 2 ? " two" : ""}" aria-hidden="true">${s
      .reverse()
      .map((g) => pic(g))
      .join("")}</span>`;
  }

  function head() {
    const c = DVX[DV.id],
      r = document.documentElement.style;
    r.setProperty("--dv", c);
    r.setProperty("--don", on(c));
    const i = $("hi"),
      s = ui.tab === "konsole" || !G.length ? src("ph/" + DV.id) : icon(pid);
    if (i.getAttribute("src") !== s) i.src = s;
    i.hidden = false;
  }
  function side() {
    if (!DV || !PC.matches) return;
    let t = 0;
    for (const d of DEV)
      for (const [p] of d.l) {
        const m = ST[d.id === "3ds" ? p : d.id + "-" + p];
        for (const k in m) if (m[k][0] === "y") t++;
      }
    $("btot").textContent = `${t} ${pl(t)} na listach`;
    const h = DEV.map(
      (d) =>
        `<button data-dv="${d.id}" aria-pressed="${d === DV}" style="${cc(DVX[d.id])}"><b>${d.n}</b><img src="${src("ph/" + d.id)}" alt=""></button>`,
    ).join("");
    if ($("devs").innerHTML !== h) $("devs").innerHTML = h;
    $("cap").textContent = P[pid] ? P[pid].n : "";
    let mk = null;
    const l = PL.map((p) => {
      const y = tally(p.id).y,
        c = p.mk !== mk ? ((mk = p.mk), p.mk ? `<h3>${p.mk}</h3>` : "") : "";
      return `${c}<button data-p="${p.id}" aria-current="${p.id === pid && ui.tab !== "konsole"}"><img src="${icon(p.id)}" alt="" loading="lazy"><span>${esc(p.n)}</span>${y ? `<b>${y}</b>` : ""}</button>`;
    }).join("");
    if ($("plist").dataset.k !== l.length + DV.id + pid + ui.tab + t) {
      const y = $("plist").scrollTop;
      $("plist").innerHTML = l;
      $("plist").scrollTop = y;
      $("plist").dataset.k = l.length + DV.id + pid + ui.tab + t;
    }
  }
  function marks() {
    window.BX && BX.mk && BX.mk();
    if (DV) {
      head();
      side();
    }
    setTimeout(scan);
    if (ui.tab === "konsole" || !G.length) {
      let n = 0,
        m = 0;
      for (const p of PL) {
        const t = tally(p.id);
        n += t.y;
        m += t.m;
      }
      $("ttl").textContent = DV ? DV.t : "";
      $("tot").innerHTML =
        `<b>${n} ${pl(n)}</b> · może ${m} · ${PL.length} ${PL.length % 10 > 1 && PL.length % 10 < 5 && (PL.length < 12 || PL.length > 14) ? "platformy" : "platform"}`;
      $("bar").innerHTML = "";
      $("bar").hidden = true;
      return;
    }
    $("ttl").textContent = P[pid].n;
    $("bar").hidden = false;
    const c = { y: 0, m: 0, n: 0, "": 0 };
    let mb = 0;
    for (const g of G) {
      const v = val(g);
      c[v]++;
      if (v === "y") mb += g.m || 0;
    }
    $("bar").innerHTML =
      `<i style="width:${(c.y / G.length) * 100}%;background:currentColor"></i><i style="width:${(c.m / G.length) * 100}%;background:currentColor;opacity:.6"></i><i style="width:${(c.n / G.length) * 100}%;background:currentColor;opacity:.25"></i>`;
    $("tot").innerHTML = `<b>${c.y} ${pl(c.y)}</b> ${mb ? `· ${size(mb)} ` : ""}· zostało ${c[""]}`;
    $("undo").disabled = !hist.length;
    for (const b of $$("[data-id]")) {
      const v = same(pickG(b.dataset.id));
      b.setAttribute("aria-pressed", v === b.dataset.v);
    }
    for (const e of $$("[data-g]")) e.dataset.s = same(pickG(e.dataset.g));
    for (const e of $$("[data-c]")) {
      const gs = gk[e.dataset.c].gs;
      e.textContent = `${gs.filter((g) => val(g) === "y").length} z ${gs.length} na liście`;
    }
    for (const v of ["y", "m", "n", "u", "a"]) {
      const e = $("n-" + v);
      if (e) e.textContent = v === "a" ? G.length : c[v === "u" ? "" : v];
    }
  }

  /* Konsole */
  function tally(p) {
    const m = ST[sk(p)],
      o = P[p],
      c = { y: 0, m: 0, n: 0 };
    let left = o.c;
    for (const k in m) {
      const v = m[k].split("|")[0];
      if (v) {
        c[v]++;
        left--;
      }
    }
    for (const i of o.d)
      if (m[i] == null) {
        c.y++;
        left--;
      }
    c.u = Math.max(0, left);
    return c;
  }
  const SPD = { 2: "Działa płynnie", 1: "Zależy od gry", 0: "Za słaba konsola", 3: "Eksperymentalnie", 9: "Szybkość niesprawdzona" };
  const NAT = ["gba", "ds", "dsi"];
  const NOLS = "Ta przeglądarka nie zapisuje wyborów w pobranym pliku. Zanim zamkniesz stronę, zapisz kopię, a potem ją wczytaj.";
  function speed(p) {
    if (p.v === 5) return "";
    const L = (v, x = "") =>
      `<small class="spd v${v}">${x}${v === 2 && DV.id === "3ds" && NAT.includes(p.id) ? "Działa sprzętowo" : SPD[v]}</small>`;
    if (DV.id !== "3ds") return L(p.v);
    const [o, w] = p.v;
    if (ui.md) return L(ui.md === "o" ? o : w);
    return o === w ? L(o) : L(w, "New: ") + L(o, "Old: ");
  }
  function konsole() {
    $("dev").innerHTML = DEV.map(
      (d) =>
        `<button data-dv="${d.id}" aria-pressed="${d === DV}" style="${cc(DVX[d.id])}"><b>${d.n}</b><img src="${src("ph/" + d.id)}" alt="">${d === DV ? ico("ok") : ""}</button>`,
    ).join("");
    const T = NET
      ? LS
        ? ""
        : NOLS
      : dl && /^(sw|ps4)$/.test(DV.id)
        ? "Okładki gier na Switcha i PS4 zobaczysz tylko w wersji na komputer, bo tutaj strona nie może ich pobierać z sieci. Pozostałe platformy mają okładki na miejscu."
        : "";
    $("tip").hidden = !T;
    $("tipt").textContent = T;
    $("tipb").innerHTML = NET
      ? '<button class="btn main" data-bk="o">Zapisz kopię</button><button class="btn" data-bk="i">Wczytaj kopię</button>'
      : '<button class="btn main" data-full>Pobierz wersję z okładkami</button>';
    $("model").innerHTML =
      DV.id !== "3ds"
        ? ""
        : "<p>Jaki masz model? Pokażę, co na nim ruszy.</p>" +
          [
            ["w", "New 3DS / New 2DS"],
            ["o", "Old 3DS / 2DS"],
            ["", "Nie wiem"],
          ]
            .map(([k, l]) => `<button data-md="${k}" aria-pressed="${ui.md === k}">${l}</button>`)
            .join("");
    const mk = [...new Set(PL.map((p) => p.mk))];
    $("klist").innerHTML = mk
      .map(
        (m) =>
          `<section${m ? ` style="--sp:${Math.min(6, PL.filter((p) => p.mk === m).length)}"` : ' class="nt"'}>${m ? `<h2>${m}</h2>` : ""}<div class="grid${m ? "" : " ng"}">${PL.filter(
            (p) => p.mk === m,
          )
            .map((p) => {
              const t = tally(p.id);
              return `<button class="con${m ? "" : " nat"}" data-p="${p.id}" style="${cc(m ? FC[(PL.indexOf(p) + (PL[1].mk ? 0 : 6)) % 7] : DVX[DV.id])}"><span class="ci"><img src="${icon(p.id)}" alt="" loading="lazy"></span><h3>${esc(p.n)}</h3>${speed(p)}<span class="sp"></span><span class="pb"><i style="width:${(t.y / p.c) * 100}%"></i></span><small>${t.y} z ${p.c} na liście</small></button>`;
            })
            .join("")}</div>${!m && DV.x ? `<p class="soft" style="margin:16px 0 0;font-size:15px">${DV.x}</p>` : ""}</section>`,
      )
      .join("");
    marks();
  }
  async function loadP(p) {
    if (CAT_[p]) return CAT_[p];
    if (NET) return (CAT_[p] = prep(p, await GD.get(p)));
    const x = await fetch(p === "gba" ? "games.json" : `p/${p}.json`);
    if (!x.ok) throw Error("load");
    return (CAT_[p] = prep(p, await x.json()));
  }
  let seq = 0;
  async function openP(p, t) {
    const dv = DV,
      n = ++seq,
      o = await loadP(p);
    late = "";
    await Promise.race([
      Promise.all([warm(p, o, 3), spis(p)]),
      wait(NET ? 900 : 2500).then(() => {
        late = p;
      }),
    ]);
    if (n !== seq || dv !== DV) return;
    for (const i of ["ds", "dg", "slist", "stage", "rows", "ser2"]) $(i).innerHTML = "";
    if (pid !== p || st !== ST[sk(p)]) {
      hist = [];
      limit = 60;
      query = "";
      $("q").value = "";
      if (lsPrzed != null) {
        ui.ls = lsPrzed;
        lsPrzed = null;
      }
      ui.kg = ui.lg = "";
      ui.sf = "a";
    }
    pid = p;
    ui.pd = { ...ui.pd, [DV.id]: p };
    keep(UI, ui);
    st = ST[sk(p)];
    ({ G, by, groups, gk } = o);
    C = CA[p] || {};
    cur = null;
    const has = new Set(G.map((g) => g.g)),
      op =
        '<option value="">Wszystkie gatunki</option>' +
        GEN.filter((n) => has.has(n))
          .map((n) => `<option value="${esc(n)}">${n === "Bez gatunku" ? "Gatunek nieznany" : esc(n)}</option>`)
          .join("");
    for (const i of ["kg", "lg"]) {
      $(i).innerHTML = op;
      $(i).value = ui[i];
    }
    $("emu").textContent = (P[p].e ? `Emulator: ${P[p].e}. ` : "") + (P[p].x || "");
    from3();
    impMsg = impBusy ? impMsg : "";
    covUi();
    if (t) tab(t);
  }
  const src3 = () =>
    DV.id !== "3ds" && DEV[0].l.some((x) => x[0] === pid) ? Object.entries(ST[pid]).filter(([i, v]) => by[i] && v[0] !== "|") : [];
  function from3() {
    const n = src3().length;
    $("from3ds").hidden = !n;
    $("from3ds").textContent = `Skopiuj wybory z 3DS (${n})`;
  }
  async function allText() {
    const o = [];
    for (const p of PL) {
      if (!tally(p.id).y) continue;
      const c = await loadP(p.id),
        m = ST[sk(p.id)];
      const l = c.G.filter((g) => (m[g.i] != null ? m[g.i].split("|")[0] : "") === "y");
      if (l.length) o.push(`${p.n} (${l.length})\n${l.map((g) => g.t).join("\n")}`);
    }
    return o.join("\n\n");
  }

  /* Marki */
  let more = {};
  function series() {
    const chips = [["a", "Wszystkie"], ["u", "Do wyboru"], ...CAT];
    $("sch").innerHTML = chips.map(([k, l]) => `<button data-sf="${k}" aria-pressed="${ui.sf === k}">${l}</button>`).join("");
    const show = (s) => ui.sf === "a" || (ui.sf === "u" ? s.gs.some((g) => !val(g)) : s.c === ui.sf);
    const h = CAT.map(([c, l]) => {
      const a = groups.filter((s) => s.c === c && show(s));
      const m = more[c] ? 1e9 : 36;
      return a.length
        ? `<section><h2>${l}</h2><div class="grid">${a
            .slice(0, m)
            .map(
              (s, i) =>
                `<div class="tile" data-g="@${s.k}" style="${c === "gen" ? gc(s.gs[0]) : cc(FC[(i + CAT.findIndex((x) => x[0] === c) * 2) % 7])}"><button data-o="${s.k}"><span class="fw">${fan(s.gs)}</span><h3>${esc(s.l)}</h3><small data-c="${s.k}"></small></button><div class="duo"><button data-id="@${s.k}" data-v="n" aria-label="Odpada cała seria ${esc(s.l)}">${ico("no")}</button><button data-id="@${s.k}" data-v="y" aria-label="Biorę całą serię ${esc(s.l)}">${ico("ok")}</button></div></div>`,
            )
            .join(
              "",
            )}${a.length > m ? `<button class="btn rest" data-more="${c}">Pokaż jeszcze ${a.length - m}</button>` : ""}</div></section>`
        : "";
    }).join("");
    ahead(groups.flatMap((s) => [...s.gs].sort((a, b) => (b.r || "").length - (a.r || "").length || (b.b || 0) - (a.b || 0)).slice(0, 8)));
    $("slist").innerHTML =
      h || '<div class="empty"><h2>Wszystkie marki wybrane</h2><p class="soft">Gotowe tytuły znajdziesz w zakładce Lista.</p></div>';
    marks();
  }
  const gn = (g) => (g.g === "Bez gatunku" ? "" : g.g);
  const meta = (g) => [gn(g), g.y, g.r && g.r !== "C" ? "polecana" : ""].filter(Boolean).join(" · ");
  const tile = (g) =>
    `<div class="gi" data-g="${g.i}" style="${gc(g)}"><button data-d="${g.i}"><span class="box th">${pic(g)}</span><span class="tt" style="display:block"><b>${esc(g.t)}</b><small><em>Może · </em>${esc(meta(g))}</small></span></button><div class="duo"><button data-id="${g.i}" data-v="n" aria-label="Odpada: ${esc(g.t)}">${ico("no")}</button><button data-id="${g.i}" data-v="y" aria-label="Biorę: ${esc(g.t)}">${ico("ok")}</button></div></div>`;
  const row = (g) =>
    `<div class="row" data-g="${g.i}"><span class="box th" aria-hidden="true">${pic(g)}</span><button class="tt" data-d="${g.i}"><b>${esc(g.t)}</b><small><em>Może · </em>${esc(meta(g))}</small></button><span class="kol">${esc(gn(g))}</span><span class="kol">${g.y || ""}</span><span class="kol">${esc(g.d || g.p || "")}</span><span class="kol">${g.m ? size(g.m) : ""}</span><div class="two2"><button data-id="${g.i}" data-v="n" aria-label="Odpada: ${esc(g.t)}">${ico("no")}</button><button data-id="${g.i}" data-v="y" aria-label="Biorę: ${esc(g.t)}">${ico("ok")}</button></div></div>`;
  const trio = (id) =>
    `<div class="act">${["n", "m", "y"].map((v) => `<button data-id="${id}" data-v="${v}">${ico({ n: "no", m: "may", y: "ok" }[v])}${LAB[v]}</button>`).join("")}</div>`;
  const shut = `<div class="dh"><button class="rnd" data-x aria-label="Zamknij">${ico("no")}</button></div>`;
  let openS = "",
    openG = "",
    dl2 = 80;
  function show(i) {
    const d = $(i);
    if (d.open) {
      pan();
      return;
    }
    const f = document.activeElement;
    if (PC.matches) {
      d.show();
      if (f && f.isConnected) f.focus({ preventScroll: true });
    } else d.showModal();
    d.scrollTop = 0;
    pan();
  }
  const pan = () => {
    const o = $("dg").open || $("ds").open;
    document.body.classList.toggle("pan", o && PC.matches);
    for (const e of $$(".tu")) e.classList.remove("tu");
    if (!o) return;
    for (const e of $$(`main [data-d="${$("dg").open ? openG : ""}"],main [data-o="${$("ds").open ? openS : ""}"]`))
      e.parentNode.classList.add("tu");
  };
  for (const i of ["ds", "dg"]) $(i).addEventListener("close", pan);
  PC.addEventListener("change", () => {
    for (const i of ["ds", "dg"]) $(i).close();
    view();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && PC.matches && !document.querySelector("dialog:modal")) {
      const d = $("dg").open ? $("dg") : $("ds").open ? $("ds") : null;
      if (d) {
        e.preventDefault();
        d.close();
      }
    } else if (e.key === "/" && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey && G.length && !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) {
      e.preventDefault();
      tab("lista");
      $("q").focus();
    }
  });
  function serDlg(k) {
    if (openS !== k || !$("ds").open) dl2 = 80;
    openS = k;
    const s = gk[k];
    $("ds").innerHTML =
      `${shut}<div class="db"><div class="hero" style="${gc(s.gs[0])}">${fan(s.gs)}</div><h2>${esc(s.l)}</h2><p class="soft" data-c="${k}"></p>${trio("@" + k)}${s.gs.slice(0, dl2).map(row).join("")}${s.gs.length > dl2 ? `<button class="btn" id="dmore" style="width:100%;margin-top:14px">Pokaż więcej (${s.gs.length - dl2})</button>` : ""}</div>`;
    marks();
    show("ds");
  }
  const links = (g) => {
    const q = encodeURIComponent(g.t + " " + CT[pid].q).replace(/'/g, "%27");
    return `<div class="lk"><a class="btn" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${q}%20gameplay">Gameplay</a><a class="btn" target="_blank" rel="noopener" href="https://www.google.com/search?udm=2&q=${q}">Okładka i screeny</a></div>`;
  };
  const facts = (g) => {
    const who = [gn(g), g.y, g.d || g.p, g.m ? "ok. " + size(g.m) : ""].filter(Boolean).join(" · ");
    return `<p class="soft">${esc(who)}</p>${g.n ? `<p>${esc(g.n)}</p>` : ""}${window.BX && BX.opis ? BX.opis(g) : ""}${g.r ? `<p class="soft">${g.r === "C" ? "Wybrana przez Claude, a nie z rankingu" : "Polecają: " + [...g.r].map((x) => RN[x]).join(", ")}</p>` : ""}${g.a ? `<p class="soft">Inny tytuł: ${esc(g.a.join(", "))}</p>` : ""}${g.x ? `<p class="soft">${esc(g.x)}</p>` : ""}${NET && /^~/.test(g.u || "") ? '<p class="soft">Obrazek pochodzi z wersji na inną platformę.</p>' : ""}`;
  };
  function gameDlg(i) {
    openG = i;
    if ($("dg").open) $("dg").scrollTop = 0;
    const g = by[i];
    $("dg").innerHTML =
      `${shut}<div class="db"><div class="hero box" style="${gc(g)}">${pic(g, 1)}</div><h2>${esc(g.t)}</h2>${facts(g)}${more2(g)}${trio(i)}${links(g)}${window.BX && BX.wersje ? BX.wersje(g, "d") : ""}${assets ? `<div class="lk"><button class="btn" data-one="${i}">${ico("img")}${C[i] ? "Zmień obrazek" : "Dodaj obrazek"}</button></div>` : ""}</div>`;
    marks();
    show("dg");
  }

  /* Karty */
  let cur = null;
  const queue = () => G.filter((g) => !val(g) && (!ui.kg || g.g === ui.kg)).sort((a, b) => a.o - b.o);
  function card() {
    const q = queue();
    cur = q[0] || null;
    $("act").hidden = !cur;
    $("left").textContent = q.length ? `Zostało ${q.length}` : "";
    if (!cur) {
      $("stage").innerHTML =
        '<div class="card"><div class="empty"><h2>Tu już wszystko wybrane</h2><p class="soft">Zmień gatunek powyżej albo zajrzyj do zakładki Lista po gotowe tytuły.</p></div></div>';
      $("ser2").innerHTML = "";
      $("nast").innerHTML = "";
      return;
    }
    const g = cur,
      s = gk[g.s],
      n = s.gs.filter((x) => !val(x)).length;
    $("stage").innerHTML =
      `<div class="card" id="card" style="${gc(g)}"><span class="stamp y">Biorę</span><span class="stamp n">Odpada</span><div class="box" style="${gc(g)}">${pic(g, 1)}</div><div class="ct"><h2 class="${g.t.length > 34 ? "l" : ""}">${esc(g.t)}</h2>${facts(g)}${more2(g)}${links(g)}${window.BX && BX.wersje ? BX.wersje(g, "k") : ""}</div></div>`;
    $("nast").innerHTML =
      q.length > 1
        ? '<p class="soft">Następne</p><div>' +
          q
            .slice(1, 9)
            .map((x) => `<span class="box" title="${esc(x.t)}">${pic(x)}</span>`)
            .join("") +
          "</div>"
        : "";
    if (NET)
      for (const x of q.slice(1, 4)) {
        const u = chain(x)[0];
        if (u) {
          const i = new Image();
          i.referrerPolicy = "no-referrer";
          i.src = u;
        }
      }
    ahead(q.slice(1, 60));
    $("ser2").innerHTML = n > 1 ? `<button data-m="n">Odrzuć pozostałe z „${esc(s.l)}” (${n})</button>` : "";
  }
  function choose(v) {
    if (!cur) return;
    const c = $("card"),
      g = cur;
    cur = null;
    act([g], v);
    if (c && v !== "m" && !matchMedia("(prefers-reduced-motion:reduce)").matches) {
      c.classList.remove("drag");
      c.style.transform = `translateX(${v === "y" ? 130 : -130}%) rotate(${v === "y" ? 12 : -12}deg)`;
      setTimeout(card, 170);
    } else card();
  }

  /* Lista */
  const norm = (s) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  const SO = {
    a: (a, b) => 0,
    r: (a, b) =>
      (b.r && b.r !== "C" ? b.r.length + 1 : b.r ? 1 : 0) - (a.r && a.r !== "C" ? a.r.length + 1 : a.r ? 1 : 0) || (b.b || 0) - (a.b || 0),
    n: (a, b) => (b.y || 0) - (a.y || 0),
    s: (a, b) => (a.y || 9999) - (b.y || 9999),
    g: (a, b) => GEN.indexOf(a.g) - GEN.indexOf(b.g),
  };
  /* Wyszukiwanie: bez wielkości liter, akcentów i interpunkcji; słowa w dowolnej kolejności („zelda minish”),
     a pisownia łączna też pasuje („spiderman” = „Spider-Man”, „mariokart” = „Mario Kart”) */
  const normS = (s) =>
    norm(s)
      .replace(/ł/g, "l")
      .replace(/['’`´]/g, "")
      .replace(/&/g, " and ")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  function found() {
    const q = normS(query),
      l = filt(q);
    return ui.so && ui.so !== "a" ? [...l].sort(SO[ui.so] || SO.a) : l;
  }
  // filtr karty pamięci 3DS (karta.js): „na karcie” liczy też inną wersję tej samej gry (BX.naKarcie z dodatki.js)
  const kartaF = () => !!(window.KARTA && KARTA.jest() && DV && DV.id === "3ds" && window.BX && BX.naKarcie);
  function filt(q, bezKarty) {
    const w = q ? q.split(" ") : [],
      q0 = q.replace(/ /g, ""),
      kf = !bezKarty && ui.lk && kartaF() ? ui.lk : "";
    return G.filter((g) => {
      const v = val(g);
      return (
        (ui.ls === "a" || (ui.ls === "u" ? !v : v === ui.ls)) &&
        (!ui.lg || g.g === ui.lg) &&
        (!q || w.every((x) => g.f.includes(x)) || g.f0.includes(q0)) &&
        (!kf || (kf === "k") === BX.naKarcie(pid, g.i))
      );
    });
  }
  const listText = () =>
    found()
      .map((g) => g.t)
      .join("\n");
  function list() {
    let kc = "";
    if (kartaF()) {
      const b = filt(normS(query), true),
        k = b.filter((g) => BX.naKarcie(pid, g.i)).length;
      kc =
        '<span class="lsep" aria-hidden="true"></span>' +
        [
          ["k", "Na karcie", k],
          ["b", "Brak na karcie", b.length - k],
        ]
          .map(([v, t, n]) => `<button data-lk="${v}" aria-pressed="${ui.lk === v}">${t} <span>${n}</span></button>`)
          .join("");
    }
    $("lch").innerHTML =
      ["y", "m", "n", "u", "a"]
        .map((v) => `<button data-ls="${v}" aria-pressed="${ui.ls === v}">${LAB[v]} <span id="n-${v}"></span></button>`)
        .join("") + kc;
    const f = (lastF = found());
    $("sum").textContent =
      `${f.length} ${pl(f.length)}, ${f.some((g) => g.m) ? `razem ok. ${size(f.reduce((a, g) => a + (g.m || 0), 0))}` : "bez danych o rozmiarze"}`;
    $("copy").disabled = !f.length;
    const gr = (ui.vw || (NET ? "g" : "r")) === "g";
    for (const b of $$("[data-vw]")) b.setAttribute("aria-pressed", (b.dataset.vw === "g") === gr);
    $("rows").className = gr && f.length ? "sh" : "";
    $("rows").innerHTML = f.length
      ? f
          .slice(0, limit)
          .map(gr ? tile : row)
          .join("")
      : '<div class="empty"><h2>Nic tu nie ma</h2><p class="soft">Zmień status, gatunek albo szukane słowo.</p></div>';
    $("next").hidden = f.length <= limit;
    $("lso").value = ui.so || "a";
    ahead(f.slice(limit, limit + 150));
    $("txt").hidden = true;
    marks();
  }
  /* Doczytywanie listy: dopisuję kolejną porcję z wyniku zapamiętanego przy ostatnim odświeżeniu, zamiast filtrować
     od nowa. Inaczej gry oznaczone w „Bez decyzji” znikały znad ekranu, lista podskakiwała i dało się przeoczyć gry. */
  let lastF = null;
  function listMore(n) {
    if (!lastF || !$("rows").children.length) {
      limit += n;
      list();
      return;
    }
    const gr = (ui.vw || (NET ? "g" : "r")) === "g",
      part = lastF.slice(limit, limit + n);
    limit += n;
    $("rows").insertAdjacentHTML("beforeend", part.map(gr ? tile : row).join(""));
    $("next").hidden = lastF.length <= limit;
    ahead(lastF.slice(limit, limit + 150));
    marks();
  }
  function view() {
    if (ui.tab === "konsole") konsole();
    else if (ui.tab === "serie") series();
    else if (ui.tab === "karty") {
      marks();
      card();
    } else list();
  }
  function redraw() {
    view();
    if ($("ds").open) serDlg(openS);
    if ($("dg").open) gameDlg(openG);
  }
  function tab(t) {
    if (ui.tab !== t || PC.matches) for (const i of ["ds", "dg"]) if ($(i).open) $(i).close();
    ui.tab = t;
    keep(UI, ui);
    for (const x of ["konsole", "serie", "karty", "lista"]) {
      $(x).hidden = x !== t;
      $("t-" + x).setAttribute("aria-selected", x === t);
    }
    view();
  }

  /* Okładki: pliki użytkowniczki -> arkusze po 25 -> assets + db */
  let impBusy = false,
    impMsg = "",
    covOpen = false;
  const key = (s) =>
    norm(s)
      .replace(/\([^)]*\)|\[[^\]]*\]/g, " ")
      .replace(/\b(the|a|an|and|version)\b/g, " ")
      .replace(/[^a-z0-9]/g, "");
  function match(n, { by, keys }, p) {
    const b = n.replace(/\.[a-z0-9]+$/i, "");
    if (p === "gba" && /^4 Games on One Game Pak/.test(b)) return /Nicktoons/.test(b) ? "BI7" : /Racing/.test(b) ? "BI4" : "BI6";
    if (p === "gba" && /^[A-Z0-9]{4}$/.test(b) && by[b.slice(0, 3)]) return b.slice(0, 3);
    return keys[key(b)] || keys[key(b.replace(/_/g, " "))];
  }
  const score = (f) => {
    const n = f.name,
      p = (f.webkitRelativePath || "") + n;
    return (
      (/\(USA/.test(n) ? 4 : /\((World|Europe)/.test(n) ? 3 : /\(Japan/.test(n) ? 1 : 2) -
      (/\((Beta|Proto|Demo|Sample|Kiosk|Pirate|Unl)/i.test(n) ? 9 : 0) +
      (/box|cover|okład/i.test(p) ? 20 : 0) -
      (/title/i.test(p) ? 5 : 0)
    );
  };
  async function bitmap(f) {
    try {
      return await createImageBitmap(f);
    } catch (e) {
      const u = URL.createObjectURL(f);
      try {
        const i = new Image();
        i.src = u;
        await i.decode();
        return i;
      } finally {
        setTimeout(() => URL.revokeObjectURL(u), 2000);
      }
    }
  }
  async function upload(b) {
    for (let k = 0; ; k++) {
      try {
        return await assets.upload(b);
      } catch (e) {
        if (k > 2 || !/store_unavailable|rate_limited|upstream_error/.test(e && e.code)) throw e;
        await wait(3000 * (k + 1));
      }
    }
  }
  const which = (f) => {
    for (const x of (f.webkitRelativePath || "").split("/").slice(0, -1)) {
      const k = x.replace(/_/g, " ");
      const p = Object.keys(CT).find((p) => CT[p].libs.includes(k) || k === "okladki-" + p);
      if (p) return p;
    }
    return pid;
  };
  async function imp(files, only) {
    if (impBusy || !assets || !db) return;
    const by_ = new Map();
    for (const f of files) {
      const p = only ? pid : which(f);
      by_.has(p) ? by_.get(p).push(f) : by_.set(p, [f]);
    }
    const msgs = [];
    impBusy = true;
    covOpen = true;
    for (const [p, fs] of by_) {
      try {
        msgs.push((by_.size > 1 ? CT[p].n + ": " : "") + (await impOne(p, fs, only)));
      } catch (e) {
        msgs.push(CT[p].n + ": nie udało się wczytać.");
      }
    }
    impBusy = false;
    impMsg = msgs.join(" ");
    covUi();
    redraw();
  }
  async function impOne(p, files, only) {
    const K = await loadP(p),
      { by, G } = K;
    const best = new Map();
    let miss = 0;
    for (const f of files) {
      if (!/^image\/|\.(png|jpe?g|webp|gif|bmp)$/i.test(f.type || f.name)) continue;
      const i = only || match(f.name, K, p);
      if (!i) {
        miss++;
        continue;
      }
      const s = score(f);
      if (!best.has(i) || best.get(i)[1] < s) best.set(i, [f, s]);
    }
    const it = [...best].map(([i, [f]]) => [by[i], f]).sort((a, b) => a[0].o - b[0].o);
    if (!it.length) return "żaden plik nie pasuje do gier z listy. Nazwa pliku musi być tytułem gry, np. „Golden Sun (USA).png”.";
    let done = 0,
      bad = 0,
      err = "";
    const S = p === "gba" ? 300 : 256,
      N = 5,
      T = Date.now();
    for (let a = 0; a < it.length && !err; a += N * N) {
      const part = it.slice(a, a + N * N),
        cols = Math.min(N, part.length),
        cv = document.createElement("canvas");
      cv.width = cols * S;
      cv.height = Math.ceil(part.length / N) * S;
      const x = cv.getContext("2d"),
        m = {};
      x.imageSmoothingQuality = "high";
      for (let k = 0; k < part.length; k++) {
        try {
          const b = await bitmap(part[k][1]),
            W = b.width || b.naturalWidth,
            H = b.height || b.naturalHeight,
            z = Math.min(S / W, S / H),
            w = Math.max(4, Math.round(W * z)),
            h = Math.max(4, Math.round(H * z)),
            X = (k % N) * S,
            Y = Math.floor(k / N) * S;
          x.imageSmoothingEnabled = z < 1;
          x.drawImage(b, X, Y, w, h);
          m[part[k][0].i] = [X + 1, Y + 1, w - 2, h - 2];
          if (b.close) b.close();
        } catch (e) {
          bad++;
        }
        done++;
        impMsg = `${CT[p].n}: wczytuję ${done} z ${it.length}…`;
        covUi(done / it.length);
      }
      if (!Object.keys(m).length) continue;
      try {
        const blob = await new Promise((r) => cv.toBlob(r, "image/jpeg", 0.86)),
          u = await upload(blob);
        await db.doc("covers/c" + T + "-" + a).set({ pl: p, a: u.id, w: cv.width, h: cv.height, t: T + a, m });
      } catch (e) {
        err =
          (e && e.code === "quota_or_state") || (e && e.code === "quota_exceeded")
            ? "Skończyło się miejsce na obrazki. Te wczytane do tej pory zostają."
            : "Wczytywanie przerwane przez błąd zapisu. Spróbuj jeszcze raz za chwilę.";
      }
      cv.width = cv.height = 0;
    }
    await wait(600);
    const C = CA[p] || {};
    for (const d of docs.filter((d) => (d.pl || "gba") === p && Object.keys(d.m || {}).every((i) => C[i] && C[i].d !== d.id)))
      try {
        await db.doc("covers/" + d.id).delete();
        await assets.delete(d.a);
      } catch (e) {}
    const n = Object.keys(C).length;
    return (
      err ||
      `Obrazek ma teraz ${n} z ${G.length} gier.` +
        (miss ? ` Pominięte pliki spoza listy: ${miss}.` : "") +
        (bad ? ` Nie dało się otworzyć: ${bad}.` : "")
    );
  }
  function covUi(p) {
    const n = Object.keys(C).length;
    $("cov2").hidden = !assets;
    $("cdel").hidden = !assets || !n;
    $("cov2").textContent = n ? `Okładki (${n} z ${G.length})` : "Własne okładki";
    $("cdel").textContent = "Usuń okładki tej platformy";
    $("cov").hidden = !(assets && (impBusy || covOpen || (!n && !ui.ch && dl && !G.some((g) => g.c))));
    $("ch").textContent = n && !impBusy ? "Okładki" : "Dodaj okładki";
    $("cp").textContent =
      impMsg ||
      `Najprościej: pobierz wersję z okładkami i otwórz ją w przeglądarce. Możesz też zostać tutaj i wskazać folder z okładkami lub screenami, a strona sama dopasuje je do gier. ${/^(switch|ps4|x360|xbla)$/.test(pid) ? "Plik musi mieć nazwę gry. Zbiór libretro prawie nie ma okładek tej platformy." : `W zbiorze libretro ta platforma to „${CT[pid] ? CT[pid].libs[0] : ""}”. Możesz też wskazać folder z wieloma platformami naraz.`}`;
    $("cb").hidden = impBusy;
    $("pg").hidden = !impBusy;
    if (p != null) $("pg").firstChild.style.width = p * 100 + "%";
    $("chide").textContent = n ? "Gotowe" : "Później";
  }
  $("fdir").onchange = $("ffil").onchange = (e) => {
    const f = [...e.target.files];
    e.target.value = "";
    if (f.length) imp(f);
  };
  let one = "";
  $("fone").onchange = (e) => {
    const f = [...e.target.files];
    e.target.value = "";
    if (f.length) imp(f, one);
  };

  let dl = null;
  function prep(p, G) {
    const nat = /^(switch|ps4|n3ds)$/.test(p),
      SER = CT[p].ser,
      O = { top: 0, rpg: 1, oth: 2, gen: 3, sport: 4, film: 5 },
      sm = {},
      pos = {},
      by = {},
      keys = {},
      gk = {},
      extra = {};
    SER.forEach((s, i) => {
      sm[s[0]] = s;
      pos[s[0]] = i;
    });
    for (const g of G) {
      by[g.i] = g;
      const s = sm[g.s];
      g.f = normS([g.t, ...(g.a || []), s ? s[1] : "", g.d || "", g.p || ""].join(" "));
      g.f0 = g.f.replace(/ /g, "");
      for (const t of [g.t, ...(g.q || []), ...(g.a || [])]) {
        const k = key(t);
        if (k && !(k in keys)) keys[k] = g.i;
      }
      if (!s) (extra[g.g] = extra[g.g] || []).push(g);
      g.o =
        (g.g.startsWith("Zestawy") ? 9e6 : 0) +
        O[s ? s[2] : "gen"] * 1e6 +
        (s ? pos[g.s] * 1e3 : GEN.indexOf(g.g) * 1e3) -
        (g.r ? (g.r === "C" ? 5e7 : g.r.length * 1e8) : 0) +
        (nat && !g.b && !g.r ? 1e7 : 0);
    }
    const m = {};
    for (const g of G) if (sm[g.s]) (m[g.s] = m[g.s] || []).push(g);
    const groups = SER.filter((s) => m[s[0]]).map(([k, l, c]) => ({ k, l, c, gs: m[k] }));
    GEN.forEach((n, i) => {
      if (extra[n]) {
        const k = "g" + i;
        extra[n].forEach((g) => (g.s = k));
        groups.push({ k, l: n === "Bez gatunku" ? "Gatunek nieznany" : n, c: "gen", gs: extra[n] });
      }
    });
    for (const s of groups) gk[s.k] = s;
    return { G, by, groups, gk, keys };
  }
  let opening = Promise.resolve();
  const fail = () => {
    $("tot").textContent = "Nie udało się wczytać gier. Spróbuj jeszcze raz.";
  };
  function setDev(id, t) {
    DV = DEV.find((d) => d.id === id) || DEV[0];
    ui.dv = DV.id;
    keep(UI, ui);
    more = {};
    PL = DV.l.map(([id, v, e, x]) => ({ id, v, e, x, ...CT[id] }));
    P = {};
    for (const p of PL) P[p.id] = p;
    for (const i of ["ds", "dg", "slist", "stage", "rows", "ser2"]) $(i).innerHTML = "";
    G = [];
    pid = "";
    st = {};
    tab("konsole");
    const w = (ui.pd || {})[DV.id];
    opening = openP(P[w] ? w : PL[0].id, t);
    opening.then(marks, fail);
  }
  function start(d) {
    CT = d.cat;
    DEV = d.dev;
    REP = d.rep || [];
    for (const v of DEV)
      for (const [p] of v.l) {
        const K = v.id === "3ds" ? p : v.id + "-" + p;
        ST[K] = load(lsk(K), {});
      }
    if (NET && GD.st) merge(GD.st);
    /* Druga karta albo okno zapisało wybory: dołączam nowsze i odświeżam widok */
    addEventListener("storage", (e) => {
      if (!e.key || e.key === UI || e.key === "wtyczka-v1" || !e.newValue) return;
      const K = Object.keys(ST).find((K) => lsk(K) === e.key);
      if (!K) return;
      let o = null,
        c = false;
      try {
        o = JSON.parse(e.newValue);
      } catch (x) {}
      if (!o || typeof o !== "object") return;
      for (const i in o)
        if (at(o[i]) > at(ST[K][i])) {
          ST[K][i] = o[i];
          c = true;
        }
      if (!c) return;
      wtLater();
      if (ui.tab === "konsole") konsole();
      else if (ui.tab === "karty") marks();
      else view();
    });
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    $("cred").innerHTML = CRED;
    if (!("webkitdirectory" in document.createElement("input"))) $("cdir").hidden = true;
    if (ui.pid && !ui.pd) ui.pd = { "3ds": ui.pid };
    const t = ui.tab;
    setDev(ui.dv || "3ds", t === "konsole" ? "" : t);
    cloud();
    wtLater();
    syStart();
  }
  const CRED =
    'Okładki i ekrany z gier wczytują się na bieżąco z publicznych zbiorów: <a href="https://github.com/libretro-thumbnails">libretro-thumbnails</a>, <a href="https://github.com/ghost-land/3dsdb">3dsdb</a>, <a href="https://github.com/xenia-manager/x360db">x360db</a>, <a href="https://github.com/xlenore/psx-covers">psx-covers i ps2-covers</a>, <a href="https://www.gametdb.com/">GameTDB</a>, eShop i PlayStation Store. Potrzebny jest internet. Prawa do nich mają wydawcy gier.';
  /* Wspólne dla biblioteki i wtyczki: sprowadza tytuł do porównywalnej postaci */
  const WT = (() => {
    const ROM = {
      ii: "2",
      iii: "3",
      iv: "4",
      v: "5",
      vi: "6",
      vii: "7",
      viii: "8",
      ix: "9",
      xi: "11",
      xii: "12",
      xiii: "13",
      xiv: "14",
      xv: "15",
      xvi: "16",
      wwii: "ww2",
    };
    const STOP = new Set("the a an and n i marvels part volume vol".split(" "));
    const SKR = [
      [/\b(the )?legend of zelda\b/g, "zelda"],
      [/\bgrand theft auto\b/g, "gta"],
      [/\bcall of duty\b/g, "cod"],
      [/\bneed for speed\b/g, "nfs"],
      [/\bred dead redemption\b/g, "rdr"],
      [/\bgran turismo\b/g, "gt"],
      [/\bmortal kombat\b/g, "mk"],
      [/\bassassins creed\b/g, "ac"],
      [/\b(tom clancys|sid meiers|ea sports)\b/g, " "],
      [/\bbrothers\b/g, "bros"],
      [/\bversus\b/g, "vs"],
      [/\bspider man\b/g, "spiderman"],
      [/\bgame of (the )?year\b/g, "goty"],
    ];
    /* Wydania: ta sama gra, inne pudełko */
    const ED = new Set(
      "deluxe gold goty ultimate definitive complete standard remastered remaster hd collectors collector limited premium steelbook launch special enhanced legendary anniversary director directors cut edition edycja edycje wersja version kompletna kolekcjonerska specjalna".split(
        " ",
      ),
    );
    /* Słowa z ogłoszeń, które nic nie mówią o tytule */
    const SZ = new Set(
      "gra gry gier game games videogame na do od po z ze w we dla for on of is bez dlc oraz lub nowa nowy nowe nowka folia folii zafoliowana uzywana uzywany uzywane stan bdb db idealny idealna dobry bardzo jak plyta plyty plyt plytka disc disk cd box pudelko pudelkowa pudelkowe pudelku okladka kartridz kartridza kartridge cartridge cart kod klucz key digital cyfrowa download komplet pl eng en eng ang de fr eu eur pal ntsc usa us uk jp polska polski polskie polskim polsku polskiej jezyk jezyku dubbing napisy angielska pierwsze drugie trzecie wydanie sklep gratis wysylka szybka dzis 24h faktura fv vat premiera preorder przedsprzedaz hit hits unikat okazja tanio oryginal oryginalna oryginalny sony microsoft nintendo playstation xbox only exclusive platinum greatest essentials selects marvel disney pixar disneys free demo sale nowosc szt sztuka sprzedam wymiana zamiana warszawa krakow day one xbx marka rozmiar wiek pegi".split(
        " ",
      ),
    );
    const ZLE = new Set(
      "kontroler kontrolery pad pady gamepad joycon etui pokrowiec figurka figurki amiibo plakat plakaty poster poradnik guide ksiazka komiks koszulka bluza kubek brelok maskotka pluszak naklejka naklejki skin skiny ost soundtrack winyl vinyl funko ladowarka kabel sluchawki szklo podkladka lampka plecak puzzle klocki artbook voucher doladowanie season".split(
        " ",
      ),
    );
    const PL = [
      ["3ds", "(new )?(nintendo )?(3ds|2ds)( xl)?"],
      ["sw2", "(nintendo )?switch ?2|nsw2|ns2"],
      ["sw", "(nintendo )?switch( (lite|oled))?|nsw"],
      ["ps5", "(sony )?(playstation|play station|ps) ?5"],
      ["ps4", "(sony )?(playstation|play station|ps) ?4"],
      ["ps3", "(sony )?(playstation|play station|ps) ?3"],
      ["ps2", "(sony )?(playstation|play station|ps) ?2"],
      ["ps1", "(sony )?(playstation|play station|ps) ?1|psx|psone"],
      ["vita", "(ps |playstation |play station )?vita|psvita"],
      ["psp", "psp|playstation portable"],
      ["x360", "(microsoft )?xbox ?360|x ?360"],
      ["xone", "(microsoft )?xbox ?one|xone|xb1"],
      ["xs", "(microsoft )?xbox ?series( ?(x|s))*|xsx|xss"],
      ["wiiu", "(nintendo )?wii ?u"],
      ["wii", "(nintendo )?wii"],
      ["gba", "(nintendo )?game ?boy advance|gba"],
      ["gbc", "(nintendo )?game ?boy colou?r|gbc"],
      ["gb", "(nintendo )?game ?boy"],
      ["gc", "(nintendo )?game ?cube|ngc"],
      ["n64", "nintendo ?64|n64"],
      ["snes", "super nintendo|super nes|snes"],
      ["nes", "nes|pegasus"],
      ["ds", "nintendo ?dsi?|n?ds( lite)?|dsi"],
      ["md", "(sega )?(mega ?drive|genesis)"],
      ["dc", "(sega )?dreamcast"],
      ["sat", "(sega )?saturn"],
      ["gg", "game ?gear"],
      ["sms", "master ?system"],
      ["pc", "pc|steam|windows|epic games"],
    ].map(([c, r]) => [c, new RegExp("(?<![^ ])(?:" + r + ")(?![^ ])", "g")]);
    const prosto = (s) =>
      s
        .normalize("NFD")
        .replace(/[\u0300-\u036f\u2122\u00ae\u00a9]/g, "")
        .toLowerCase()
        .replace(/[łøđ²³ßæ]/g, (c) => ({ ł: "l", ø: "o", đ: "d", "²": "2", "³": "3", ß: "ss", æ: "ae" })[c])
        .replace(/['’`´]/g, "")
        .replace(/&/g, " and ");
    const slowa = (s) => s.replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    function tytul(s) {
      return s.replace(/^\s*([^,()]{2,60}), (the|a|an)\b/i, "$2 $1");
    }
    /* → lista słów bez rodzajników, rzymskie liczby jako arabskie */
    function tok(s) {
      s =
        " " +
        slowa(prosto(tytul(s))).replace(/(?<![^ ])(gta|fifa|nba|fc|cod|nfs|mk|gt|rdr|tekken|persona|f)(\d{1,2})(?![^ ])/g, "$1 $2") +
        " ";
      for (const [r, z] of SKR) s = s.replace(r, z);
      return s
        .split(" ")
        .filter(Boolean)
        .map((w) => ROM[w] || w)
        .filter((w) => !STOP.has(w));
    }
    /* platformy wymienione w tekście */
    function plat(s, zb = new Set()) {
      s = slowa(prosto(s)).replace(/(\d) (gb|tb)(?![^ ])/g, "$1$2");
      for (const [c, r] of PL)
        s = s.replace(r, () => {
          zb.add(c);
          return "|";
        });
      return zb;
    }
    const bezNaw = (s) => s.replace(/\(([^)]*)\)|\[([^\]]*)\]/g, " ");
    /* "Minecraft: PlayStation 4 Edition" → "Minecraft" */
    const bezWyd = (s) =>
      s.replace(/[:\-–]?\s*\b(new\s+)?(nintendo\s+)?(playstation|ps|xbox|nintendo|switch|wii|3ds)[\s\w]{0,8}edition\b/i, "");
    const zlep = (t) => t.join("");
    /* klucze szukania dla tytułu z listy: [sklejony tekst, czy to skrót do rdzenia, liczba słów] */
    function klucze(t) {
      const o = new Map(),
        dodaj = (a, ed) => {
          if (!a.length) return;
          const k = zlep(a);
          if (k.length > 1 && !o.has(k)) o.set(k, [k, ed, a.length]);
        };
      const a = tok(bezNaw(t)),
        b = tok(bezWyd(bezNaw(t)));
      dodaj(a, 0);
      dodaj(b, 0);
      const c = b.filter((w, i) => !i || !ED.has(w));
      if (c.length < b.length && /\D/.test(zlep(c))) dodaj(c, 1);
      const d = b[0] && /^disneys?$/.test(b[0]) ? b.slice(1) : null;
      if (d && d.length > 1) dodaj(d, 0);
      return [...o.values()];
    }
    return { tok, plat, klucze, zlep, bezNaw, bezWyd, tytul, ED, SZ, ZLE, PL, slowa, prosto };
  })();
  /* Wtyczka do sklepów: biblioteka odkłada w pamięci przeglądarki listę zaznaczonych gier z tytułami */
  let wtT = 0,
    wtN = 0,
    wtO = "";
  const wtLater = () => {
    clearTimeout(wtT);
    wtT = setTimeout(() => wtMake().catch(() => {}), 900);
  };
  async function wtMake() {
    const n = ++wtN,
      by = new Map();
    for (const v of DEV)
      for (const [p] of v.l) {
        const K = v.id === "3ds" ? p : v.id + "-" + p;
        for (const i in ST[K]) {
          const s = ST[K][i][0];
          if ("ymn".includes(s)) {
            if (!by.has(p)) by.set(p, new Map());
            const m = by.get(p),
              r = "nmy";
            if (!m.has(i) || r.indexOf(s) > r.indexOf(m.get(i))) m.set(i, s);
          }
        }
      }
    const gry = [],
      ALL = new Map();
    /* tytuł gry dla wtyczki: inne tytuły + inne znane gry, których tytuł zawiera ten tytuł
       (np. Spider-Man i Spider-Man: Miles Morales), żeby sklepowa „Miles Morales” nie wyszła jako „Spider-Man” */
    const opisz = (p, o, g) => {
      if (!ALL.has(p)) ALL.set(p, o.G.map((h) => " " + WT.tok(WT.bezNaw(h.t)).join(" ") + " "));
      const all = ALL.get(p),
        me = " " + WT.tok(WT.bezNaw(g.t)).join(" ") + " ",
        x = [];
      if (me.length > 2)
        for (let k = 0; k < all.length && x.length < 60; k++)
          if (
            all[k] !== me &&
            all[k].includes(me) &&
            all[k]
              .replace(me, " ")
              .split(" ")
              .some((w) => w && !WT.ED.has(w) && !WT.SZ.has(w))
          )
            x.push(o.G[k].t);
      return [[...new Set([...(g.a || []), ...(g.q || [])])].slice(0, 6), x];
    };
    const KD = window.KARTA && KARTA.dane(),
      inne = [];
    for (const [p, m] of by) {
      const o = await loadP(p);
      if (n !== wtN) return wtO;
      for (const [i, s] of m) {
        const g = o.by[i];
        if (!g) continue;
        const op = opisz(p, o, g);
        gry.push([g.t, p, s, ...op]);
        /* gra z listy, której inna wersja jest na karcie (np. Aladdin na GBA, a na karcie SNES): dla trybu „Brakujące” */
        if (KD && s !== "n" && !KARTA.ma(p, i) && window.BX && BX.naKarcie && BX.naKarcie(p, i)) inne.push([g.t, p, ...op, 1]);
      }
    }
    /* gry z karty pamięci 3DS (karta.js), tylko z tej przeglądarki; po „Zapomnij kartę” pusta lista z datą zapomnienia,
       żeby wtyczka też zapomniała. Wtyczka trzyma kartę osobno, więc lista z komputera bez karty jej nie kasuje. */
    let karta = null;
    if (KD) {
      const kg = [];
      for (const p of Object.keys(KD.g)) {
        let o;
        try {
          o = await loadP(p);
        } catch (e) {
          continue;
        }
        if (n !== wtN) return wtO;
        for (const i of Object.keys(KD.g[p])) {
          const g = o.by[i];
          if (g) kg.push([g.t, p, ...opisz(p, o, g)]);
        }
      }
      karta = { ts: KD.ts, g: kg.concat(inne) };
    } else {
      const z = +localStorage.getItem("karta-3ds-zap") || 0;
      if (z) karta = { ts: z, g: [] };
    }
    /* tw = czas ostatniego wyboru: wtyczka nie przyjmie listy z biblioteki, która ma starsze wybory
       (np. localhost bez synchronizacji), nawet jeśli ta lista powstała później */
    let tw = 0;
    for (const K in ST) for (const i in ST[K]) tw = Math.max(tw, at(ST[K][i]));
    tw *= 1000;
    wtO = JSON.stringify(karta ? { v: 1, ts: Date.now(), tw, gry, karta } : { v: 1, ts: Date.now(), tw, gry });
    try {
      const old = JSON.parse(localStorage.getItem("wtyczka-v1") || "null");
      if (!old || JSON.stringify(old.gry) !== JSON.stringify(gry) || JSON.stringify(old.karta || null) !== JSON.stringify(karta))
        localStorage.setItem("wtyczka-v1", wtO);
    } catch (e) {}
    wtUi();
    return wtO;
  }
  function wtUi() {
    const e = $("wts");
    if (!e) return;
    const d = wtO ? JSON.parse(wtO) : null,
      n = d ? d.gry.filter((g) => g[2] === "y").length : 0,
      k = d && d.karta ? d.karta.g.filter((x) => !x[4]).length : 0,
      H = document.documentElement.dataset,
      ok = H.wtyczka,
      // wtyczka starsza niż 1.6.0 nie zna karty 3DS (nie ustawia data-wtyczka-karta)
      stara = ok && k && H.wtyczkaKarta === undefined;
    e.textContent = stara
      ? `Wtyczka jest połączona, ale to starsza wersja i nie zna karty 3DS. Kliknij „Zainstaluj albo zaktualizuj wtyczkę”, potwierdź instalację, a potem odśwież tę stronę.`
      : ok
      ? `Połączona${H.wtyczkaV ? ` (wersja ${H.wtyczkaV})` : ""}. W sklepach zobaczysz ${n} ${pl(n)} z listy${
          k ? `, a wtyczka zna ${+H.wtyczkaKarta || k} ${pl(+H.wtyczkaKarta || k)} z karty 3DS (w jej ustawieniach: zaznaczanie albo ukrywanie)` : ""
        }. Zmiany stąd przechodzą same.`
      : "Zaznacza w sklepach internetowych gry z Twojej listy. Po zainstalowaniu wtyczki lista przechodzi sama, gdy otworzysz tę stronę (a przy połączonym Dysku Google także na innych komputerach). Ręcznie: skopiuj listę, w sklepie kliknij zębatkę na pasku „Moja lista” i wybierz „Wklej listę ręcznie”.";
  }
  new MutationObserver(wtUi).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-wtyczka", "data-wtyczka-v", "data-wtyczka-karta"],
  });
  /* Kopia wyborów: jeden plik, ten sam format w obu wersjach; wygrywa nowszy wpis */
  function merge(o) {
    let n = 0;
    for (const K in o) {
      if (!Object.hasOwn(ST, K) || !o[K] || typeof o[K] !== "object") continue;
      const m = ST[K];
      const ids = [];
      for (const i in o[K]) {
        const v = String(o[K][i]);
        if (/^[ymn]?\|\d+$/.test(v) && /^\w{2,12}$/.test(i) && at(v) > at(m[i])) {
          m[i] = v;
          ids.push(i);
          n++;
        }
      }
      if (ids.length) {
        keep(lsk(K), m);
        push(K, ids);
      }
    }
    return n;
  }
  const all = () => {
    const o = {};
    for (const K in ST) if (Object.keys(ST[K]).length) o[K] = ST[K];
    return o;
  };
  const say = (b, t) => {
    if (b.dataset.t0 == null) b.dataset.t0 = b.textContent;
    b.textContent = t;
    clearTimeout(b._t);
    b._t = setTimeout(() => {
      b.textContent = b.dataset.t0;
      delete b.dataset.t0;
    }, 3500);
  };
  /* Ustawienia dodatków, które też mają przejść z kopią (np. „Zostaw obie” przy duplikatach) */
  const DODK = ["bx-zostawione"];
  const dodatkiKopia = () => {
    const x = {};
    for (const k of DODK)
      try {
        const v = JSON.parse(localStorage.getItem(k) || "null");
        if (Array.isArray(v) && v.length) x[k] = v;
      } catch (e) {}
    return x;
  };
  const dodatkiWczytaj = (x) => {
    if (!x || typeof x !== "object") return;
    for (const k of DODK)
      if (Array.isArray(x[k]))
        try {
          const v = new Set(JSON.parse(localStorage.getItem(k) || "[]"));
          for (const a of x[k]) if (typeof a === "string" && a.length < 300) v.add(a);
          localStorage.setItem(k, JSON.stringify([...v]));
        } catch (e) {}
  };
  const kopiaDane = () => JSON.stringify({ v: 1, ts: Date.now(), s: all(), x: dodatkiKopia() });
  const backup = (b) =>
    dl.save({ filename: "moje-wybory-gier.json", data: kopiaDane() }).then(
      () => say(b, "Zapisano"),
      () => say(b, "Nie zapisano"),
    );
  /* Wpisy z kopii, które różnią się od obecnych, bo zmieniono je później (np. przez „Zacznij od nowa”) */
  const roznice = (s) => {
    const r = [];
    for (const K in s)
      if (Object.hasOwn(ST, K) && s[K] && typeof s[K] === "object")
        for (const i in s[K]) {
          const v = String(s[K][i]);
          if (/^[ymn]?\|\d+$/.test(v) && /^\w{2,12}$/.test(i) && (ST[K][i] || "").split("|")[0] !== v.split("|")[0])
            r.push([K, i, v.split("|")[0]]);
        }
    return r;
  };
  $("fbak").onchange = async (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    const b = $("bin");
    let d;
    try {
      d = JSON.parse(await f.text());
      if (!d || typeof d.s !== "object") throw 0;
    } catch (x) {
      say(b, "To nie jest kopia wyborów");
      return;
    }
    const n = merge(d.s || {});
    dodatkiWczytaj(d.x);
    const roz = roznice(d.s || {});
    let r = 0;
    if (
      roz.length &&
      confirm(
        `Wczytano ${n} nowszych wyborów. W kopii jest jeszcze ${roz.length} ${pl(roz.length)} z innym wyborem niż teraz, bo zmieniłaś je później (np. przez „Zacznij od nowa”). Przywrócić dla nich stan z kopii? Da się to cofnąć.`,
      )
    ) {
      rec(roz.map(([K, i]) => [K, i]));
      const byK = {};
      for (const [K, i, v] of roz) (byK[K] = byK[K] || []).push([i, v]);
      for (const K in byK) putRaw(K, byK[K]);
      r = roz.length;
      toast(`Przywrócono z kopii: ${r}`);
    }
    view();
    say(b, "Wczytano: " + (n + r));
    if (ui.tab === "konsole") $("tot").textContent = "Wczytane wybory: " + (n + r);
  };
  async function full(b) {
    say(b, "Przygotowuję…");
    try {
      const r = await fetch("wersja.html");
      if (!r.ok) throw 0;
      const t = await r.text();
      await dl.save({
        filename: "moja-biblioteka-gier.html",
        data: t.replace("/*WYBORY*/{}", () => JSON.stringify(all()).replace(/</g, "\\u003c")),
      });
      say(b, "Gotowe, otwórz pobrany plik");
    } catch (e) {
      say(b, "Nie udało się pobrać");
    }
  }
  const twice = (b, q, fn) => {
    if (b.dataset.s2) {
      // drugie kliknięcie zaraz po pierwszym to raczej podwójne dotknięcie niż świadome potwierdzenie
      if (Date.now() - (+b.dataset.s2t || 0) < 700) return;
      const t = b.dataset.s2;
      delete b.dataset.s2;
      b.textContent = t;
      fn();
    } else {
      b.dataset.s2 = b.textContent;
      b.dataset.s2t = Date.now();
      b.textContent = q;
      setTimeout(() => {
        if (b.dataset.s2) {
          b.textContent = b.dataset.s2;
          delete b.dataset.s2;
        }
      }, 4000);
    }
  };

  document.addEventListener("click", (e) => {
    if (e.target.tagName === "DIALOG") {
      e.target.close();
      return;
    }
    const b = e.target.closest("button");
    if (!b || !PL.length) return;
    const x = b.dataset;
    if (b.id.startsWith("t-")) {
      const t = b.id.slice(2);
      if (t === "konsole" || G.length) tab(t);
      else {
        $("tot").textContent = "Wczytuję gry…";
        opening.then(() => tab(t), fail);
      }
    } else if ("full" in x) full(b);
    else if (x.bk === "o" || b.id === "bout") backup(b);
    else if (x.bk === "i" || b.id === "bin") $("fbak").click();
    else if (x.vw) {
      ui.vw = x.vw;
      keep(UI, ui);
      list();
    } else if (x.dv) {
      if (x.dv !== DV.id) setDev(x.dv);
      $("konsole").scrollTop = 0;
    } else if (x.more) {
      more[x.more] = 1;
      series();
    } else if (b.id === "dmore") {
      dl2 += 200;
      const y = $("ds").scrollTop;
      serDlg(openS);
      $("ds").scrollTop = y;
    } else if (b.id === "from3ds") {
      // kopiuję tylko do gier bez decyzji na tym urządzeniu, żeby nie nadpisać tego, co już wybrane
      const K = sk(pid),
        l = src3()
          .filter(([i]) => by[i] && !val(by[i]))
          .map(([i, v]) => [i, v.split("|")[0]]);
      rec(l.map(([i]) => [K, i]));
      putRaw(K, l);
      marks();
      b.textContent = l.length ? `Skopiowano: ${l.length}` : "Nie ma nic nowego do skopiowania";
      if (l.length) toast(`Skopiowano z 3DS: ${l.length} ${pl(l.length)}`);
    } else if (x.p) {
      b.disabled = true;
      more = {};
      $("tot").textContent = "Wczytuję gry…";
      opening = openP(x.p, PC.matches && ui.tab !== "konsole" ? ui.tab : "serie");
      opening.then(
        () => {
          for (const i of ["serie", "karty", "lista"]) $(i).scrollTop = 0;
        },
        () => {
          b.disabled = false;
          $("tot").textContent = "Nie udało się wczytać gier. Spróbuj jeszcze raz.";
        },
      );
    } else if ("md" in x) {
      ui.md = x.md;
      keep(UI, ui);
      konsole();
    } else if (b.id === "wcopy") {
      const T = "Kopiuj listę do wtyczki";
      b.textContent = "Zbieram…";
      wtMake()
        .then((t) =>
          navigator.clipboard.writeText(t).then(
            () => {
              b.textContent = "Skopiowano";
              setTimeout(() => (b.textContent = T), 1600);
            },
            () => {
              b.textContent = T;
              $("txta").hidden = false;
              $("txta").value = t;
              $("txta").select();
            },
          ),
        )
        .catch(() => (b.textContent = "Nie udało się, spróbuj znowu"));
    } else if (b.id === "copyall") {
      b.textContent = "Zbieram…";
      allText()
        .then((t) =>
          navigator.clipboard.writeText(t).then(
            () => {
              b.textContent = "Skopiowano";
              setTimeout(() => (b.textContent = "Kopiuj całą listę"), 1600);
            },
            () => {
              b.textContent = "Kopiuj całą listę";
              $("txta").hidden = false;
              $("txta").value = t;
              $("txta").select();
            },
          ),
        )
        .catch(() => (b.textContent = "Nie udało się, spróbuj znowu"));
    } else if (b.id === "saveall")
      allText()
        .then((t) => dl.save({ filename: `moja-lista-${DV.id}.txt`, data: t }))
        .catch(() => {});
    else if ("x" in x) b.closest("dialog").close();
    else if (x.sf) {
      ui.sf = x.sf;
      keep(UI, ui);
      series();
    } else if (x.ls) {
      lsPrzed = null;
      ui.ls = x.ls;
      keep(UI, ui);
      limit = 60;
      list();
    } else if (x.lk) {
      // drugie kliknięcie wyłącza filtr karty
      ui.lk = ui.lk === x.lk ? "" : x.lk;
      keep(UI, ui);
      limit = 60;
      list();
    } else if (x.o) serDlg(x.o);
    else if (x.d) gameDlg(x.d);
    else if (x.one) {
      one = x.one;
      $("fone").click();
    } else if (x.id) {
      const gs = pickG(x.id);
      act(gs, same(gs) === x.v ? "" : x.v);
    } else if (x.a) choose(x.a);
    else if (x.m && cur) {
      act(
        gk[cur.s].gs.filter((g) => !val(g)),
        x.m,
      );
      card();
    } else if (b.id === "sybtn") {
      if (sy) {
        sy.e = "";
        syGo();
      } else {
        const u = prompt("Wklej kod synchronizacji (adres zaczynający się od https://script.google.com/macros/…):");
        if (u != null && !syUstaw(u)) alert("To nie wygląda na kod synchronizacji. Sprawdź, czy skopiowałaś cały adres razem z „?k=…” na końcu.");
      }
    } else if (b.id === "syoff")
      twice(b, "Na pewno odłączyć? Wybory zostaną w przeglądarce", () => {
        sy = null;
        syKeep();
        syUi();
      });
    else if (b.id === "tundo") {
      undo();
      if (ui.tab === "karty") card();
      else view();
    } else if (b.id === "undo") {
      undo();
      card();
    } else if (b.id === "next") {
      listMore(100);
    } else if (b.id === "cdir") $("fdir").click();
    else if (b.id === "cfil") $("ffil").click();
    else if (b.id === "chide") {
      ui.ch = 1;
      keep(UI, ui);
      covOpen = false;
      impMsg = "";
      covUi();
    } else if (b.id === "cov2") {
      covOpen = true;
      tab("serie");
      covUi();
      $("serie").scrollTop = 0;
    } else if (b.id === "cdel")
      twice(b, "Na pewno usunąć okładki?", async () => {
        for (const d of docs.filter((d) => (d.pl || "gba") === pid))
          try {
            await db.doc("covers/" + d.id).delete();
            await assets.delete(d.a);
          } catch (e) {}
      });
    else if (b.id === "copy") {
      const t = listText();
      navigator.clipboard.writeText(t).then(
        () => {
          b.textContent = "Skopiowano";
          setTimeout(() => (b.textContent = "Kopiuj"), 1600);
        },
        () => {
          $("txt").hidden = false;
          $("txt").value = t;
          $("txt").select();
        },
      );
    } else if (b.id === "save")
      dl.save({
        filename: `gry-${sk(pid)}-${{ y: "biore", m: "moze", n: "odpada", u: "bez-decyzji", a: "wszystkie" }[ui.ls]}.txt`,
        data: listText(),
      }).catch(() => {});
    else if (b.id === "reset")
      twice(b, "Skasować wybory tej platformy?", () => {
        const K = sk(pid),
          l = G.filter((g) => val(g)).map((g) => g.i);
        rec(l.map((i) => [K, i]));
        putRaw(
          K,
          l.map((i) => [i, ""]),
        );
        toast(`Skasowano wybory: ${l.length} ${pl(l.length)}`);
        view();
      });
  });
  $("kg").onchange = (e) => {
    ui.kg = e.target.value;
    keep(UI, ui);
    card();
  };
  $("lso").onchange = (e) => {
    ui.so = e.target.value;
    keep(UI, ui);
    limit = 60;
    list();
    $("lista").scrollTop = 0;
  };
  new IntersectionObserver(
    (e) => {
      if (e[0].isIntersecting && !$("next").hidden && ui.tab === "lista") listMore(120);
    },
    { root: $("lista"), rootMargin: "1600px" },
  ).observe($("next"));
  $("lg").onchange = (e) => {
    ui.lg = e.target.value;
    keep(UI, ui);
    limit = 60;
    list();
  };
  // szukanie przeszukuje wszystkie gry, a po wyczyszczeniu pola wraca poprzedni filtr (np. „Biorę”)
  let lsPrzed = null;
  $("q").oninput = (e) => {
    const bylo = query;
    query = e.target.value;
    if (query && !bylo && lsPrzed == null && ui.ls !== "a") {
      lsPrzed = ui.ls;
      ui.ls = "a";
    } else if (!query && lsPrzed != null) {
      ui.ls = lsPrzed;
      lsPrzed = null;
    }
    limit = 60;
    list();
  };
  document.addEventListener("keydown", (e) => {
    if (document.querySelector("dialog:modal") || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    // Ctrl+Z cofa wszędzie, samo „z” w Kartach
    if ((e.key === "z" || e.key === "Z") && !e.repeat && !e.altKey && (e.ctrlKey || e.metaKey || ui.tab === "karty")) {
      e.preventDefault();
      if (undo()) ui.tab === "karty" ? card() : view();
      return;
    }
    // przytrzymany klawisz, skróty z Alt/Ctrl i strzałki na zakładkach nie wybierają gier
    if (ui.tab !== "karty" || e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.target.closest("[role=tablist]")) return;
    const v = { ArrowRight: "y", ArrowLeft: "n", ArrowDown: "m" }[e.key];
    if (v) {
      e.preventDefault();
      choose(v);
    }
  });
  let sx = null,
    dx = 0;
  const S = $("stage");
  S.addEventListener("dragstart", (e) => e.preventDefault());
  S.addEventListener("pointerdown", (e) => {
    // drugi palec (np. przy powiększaniu) przerywa przesuwanie karty
    if (!e.isPrimary) {
      end(false);
      return;
    }
    if (e.target.closest("a,button,select") || !cur) return;
    sx = e.clientX;
    dx = 0;
  });
  S.addEventListener("pointermove", (e) => {
    const c = $("card");
    if (sx == null || !c || !e.isPrimary) return;
    dx = e.clientX - sx;
    if (Math.abs(dx) < 8) return;
    c.classList.add("drag");
    c.style.transform = `translateX(${dx}px) rotate(${dx / 26}deg)`;
    for (const [k, v] of [
      [".y", dx],
      [".n", -dx],
    ])
      c.querySelector(".stamp" + k).style.opacity = Math.max(0, Math.min(1, (v - 20) / 70));
  });
  const end = (k) => {
    if (sx == null) return;
    sx = null;
    const c = $("card");
    if (k && Math.abs(dx) > 90) choose(dx > 0 ? "y" : "n");
    else if (c) {
      c.classList.remove("drag");
      c.style.transform = "";
      for (const s of $$(".stamp", c)) s.style.opacity = 0;
    }
  };
  addEventListener("pointerup", () => end(true));
  addEventListener("pointercancel", () => end(false));

  /* Dodatki (dodatki.js): opisy z Wikipedii i inne wersje tej samej gry */
  window.BX &&
    BX.init &&
    BX.init({
      get ST() { return ST; },
      get DV() { return DV; },
      get DEV() { return DEV; },
      wt: () => wtLater(),
      get CT() { return CT; },
      get pid() { return pid; },
      get ui() { return ui; },
      get by() { return by; },
      sk, lsk, keep, push, now, at, loadP, openP, gameDlg, marks, view, redraw, icon, gn, size, act, choose, rec, toast,
      gcs: gc,
      pic2: (g, p) => {
        const s = pid;
        pid = p;
        try {
          return pic(g, 1, (CA[p] || {})[g.i]);
        } finally {
          pid = s;
        }
      },
    });

  (NET
    ? GD.get("platforms")
    : fetch("platforms.json").then((r) => {
        if (!r.ok) throw 0;
        return r.json();
      })
  )
    .then(start)
    .catch((e) => {
      if (!G.length) $("tot").textContent = "Nie udało się wczytać gier. Odśwież stronę.";
      else throw e;
    });
}
