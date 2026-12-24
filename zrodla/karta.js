/* Karta pamięci 3DS: biblioteka sprawdza, które gry już są na karcie.
   Użytkowniczka wybiera folder karty (input webkitdirectory). Strona czyta tylko nazwy plików, ścieżki i 4 bajty
   nagłówka ROM-ów z GBA, a wynik trzyma w tej przeglądarce (localStorage „karta-3ds-v1”). Nic nie jest wysyłane.
   Rozpoznaje: gry zainstalowane na 3DS (Nintendo 3DS/…/title/00040000/<id>, mapa identyfikatorów w tid3ds.json),
   ROM-y po nazwie (nazwy No-Intro z pola u biblioteki, potem tytuł) i GBA po kodzie gry z nagłówka. */
(() => {
  const KARTA = (window.KARTA = {});
  const LSK = "karta-3ds-v1";
  const BASE = ((document.currentScript && document.currentScript.src) || "").replace(/[^/]*$/, "");
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
  let A = null,
    po = () => {},
    dane = czytaj();

  function czytaj() {
    try {
      const d = JSON.parse(localStorage.getItem(LSK) || "null");
      return d && d.v === 1 && d.g ? d : null;
    } catch (e) {
      return null;
    }
  }
  KARTA.ma = (p, i) => !!(dane && dane.g[p] && dane.g[p][i]);
  KARTA.jest = () => !!dane;
  KARTA.dane = () => dane;
  // systemy, które działają płynnie na 3DS-ie (urządzenie „3DS” z platforms.json: ocena 2 = płynnie, 5 = gry na 3DS,
  // 9 = niesprawdzone). Ocena dla modelu wybranego w bibliotece (Old/New); bez wyboru słabszy model, żeby nie
  // proponować gier, które mogą nie działać
  KARTA.gra = (p) => {
    const d = A && A.DEV && A.DEV.find((x) => x.id === "3ds");
    const x = d && d.l.find((y) => y[0] === p);
    if (!x) return false;
    const [o, w] = [].concat(x[1], x[1]),
      md = A.ui && A.ui.md,
      v = md === "o" ? o : md === "w" ? w : Math.min(o, w);
    return v === 2 || v === 5;
  };

  /* ---------- nazwy ---------- */
  const ROM = { ii: "2", iii: "3", iv: "4", vi: "6", vii: "7", viii: "8", ix: "9" };
  // ta sama normalizacja co narzedzia/tid3ds.py (klucz)
  function klucz(t) {
    t = String(t)
      .replace(/[™®©]/g, "")
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/_/g, " ");
    t = t.replace(/\s*[([][^)\]]*[)\]]/g, " ").replace(/&/g, " and ");
    t = t.replace(/^(.*?), the( - |: |$)/, "the $1$2");
    t = t
      .replace(/['’`.]/g, "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim()
      .replace(/^the /, "");
    return t
      .split(" ")
      .map((w) => ROM[w] || w)
      .join(" ");
  }
  const luzny = (k) => k.split(" ").filter((w) => w !== "the").join(" ");

  const EXT = {
    gba: "gba", nds: "ds", dsi: "dsi", sfc: "snes", smc: "snes", nes: "nes", gb: "gb", gbc: "gbc", vb: "vb",
    md: "md", gen: "md", smd: "md", sms: "sms", gg: "gg", z64: "n64", n64: "n64", v64: "n64", pce: "pce", "3ds": "n3ds", cci: "n3ds",
  };
  // foldery z programami i plikami systemowymi, w których rozszerzenie .nds albo .3ds nie oznacza gry
  const POMIN = /(^|\/)(_nds|gm9|luma|3ds|_gba|config|Nintendo 3DS|System Volume Information)\/|^boot\.[a-z0-9]+$/i;
  const TYTUL = /(?:^|\/)Nintendo 3DS\/[0-9a-f]{32}\/[0-9a-f]{32}\/title\/00040000\/([0-9a-f]{8})\//i;

  const IDX = {};
  async function indeks(p) {
    if (IDX[p]) return IDX[p];
    const by = (await A.loadP(p)).by,
      nm = new Map(),
      kl = new Map(),
      lz = new Map(),
      bs = new Map();
    // bs: klucz bez spacji („Megaman Battle Network 2” = „Mega Man…”, „Wolfenstein 3D” = „Wolfenstein 3-D”)
    const dodaj = (t, i) => {
      const k = klucz(t);
      if (!k) return;
      if (!kl.has(k)) kl.set(k, i);
      const l = luzny(k);
      if (l && !lz.has(l)) lz.set(l, i);
      const b = l.replace(/ /g, "");
      if (b.length > 5 && !bs.has(b)) bs.set(b, i);
    };
    for (const g of Object.values(by)) {
      for (const line of (g.u || "").split("\n")) {
        const m = /^@?\w*\|(.+)$/.exec(line);
        if (m && !/^[0-9A-Fa-f]{16}$/.test(m[1])) {
          nm.set(m[1].toLowerCase(), g.i);
          dodaj(m[1], g.i);
        }
      }
      for (const t of [g.t, ...(g.a || []), ...(g.q || [])]) dodaj(t, g.i);
    }
    return (IDX[p] = { by, nm, kl, lz, bs });
  }

  async function mapa3ds() {
    const v = window.GD && GD.vd && GD.vd["tid3ds.json"];
    const r = await fetch(BASE + "tid3ds.json" + (v ? "?v=" + v : ""));
    if (!r.ok) throw Error("brak spisu gier 3DS (" + r.status + ")");
    return r.json();
  }

  async function przeczytaj(pliki, info) {
    const g = {},
      nz = [],
      pr = new Set(),
      tyt = new Set(),
      roms = [];
    let karta3ds = false;
    for (const f of pliki) {
      // ścieżka bez nazwy wybranego folderu (karta często nazywa się „3DS”, jak folder z programami, który pomijam)
      const sc = (f.webkitRelativePath || f.name).replace(/^[^/]*\//, "");
      const t = TYTUL.exec(sc);
      if (t) {
        karta3ds = true;
        tyt.add(t[1].toLowerCase());
        continue;
      }
      if (/(^|\/)Nintendo 3DS\//i.test(sc)) karta3ds = true;
      if (POMIN.test(sc)) continue;
      const e = (/\.([a-z0-9]+)$/i.exec(f.name) || [])[1];
      const p = e && EXT[e.toLowerCase()];
      if (p && A.CT[p]) roms.push([p, f]);
    }
    const zaznacz = (p, i, jak) => ((g[p] = g[p] || {})[i] = jak);
    if (tyt.size) {
      info("Rozpoznaję gry zainstalowane na 3DS…");
      const M = await mapa3ds();
      for (const t of tyt) {
        if (M.g[t]) zaznacz("n3ds", M.g[t], "i");
        else pr.add(M.h[t] || "tytuł 00040000" + t.toUpperCase());
      }
    }
    const platf = [...new Set(roms.map((x) => x[0]))];
    let n = 0;
    for (const p of platf) {
      const X = await indeks(p);
      for (const [q, f] of roms) {
        if (q !== p) continue;
        if (++n % 40 === 0) info(`Rozpoznaję gry… ${n} z ${roms.length}`);
        let id = null;
        if (p === "gba" && f.size > 0xb0) {
          try {
            const b = new Uint8Array(await f.slice(0xac, 0xaf).arrayBuffer());
            const kod = String.fromCharCode(...b);
            if (X.by[kod]) id = kod;
          } catch (e) {}
        }
        const baza = f.name.replace(/\.[^.]+$/, "");
        id = id || X.nm.get(baza.toLowerCase());
        if (!id) {
          const k = klucz(baza);
          id = X.kl.get(k) || X.lz.get(luzny(k)) || X.bs.get(luzny(k).replace(/ /g, ""));
        }
        if (id) zaznacz(p, id, "r");
        else nz.push(f.name);
      }
    }
    return { v: 1, ts: Date.now(), g, nz: nz.sort().slice(0, 500), pr: [...pr].sort(), karta3ds, pliki: pliki.length };
  }

  /* ---------- sekcja w zakładce Lista ---------- */
  const NZ = { n3ds: "3DS", ds: "DS", dsi: "DSi", gba: "GBA", gb: "Game Boy", gbc: "GBC", snes: "SNES", nes: "NES" };
  const nazwa = (p) => NZ[p] || (A.CT[p] && A.CT[p].n) || p.toUpperCase();
  const ile = (n) => (n === 1 ? "gra" : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? "gry" : "gier");
  function podsumowanie() {
    if (!dane) return "";
    const kol = ["n3ds", "ds", "dsi", "gba", "snes", "nes", "gb", "gbc"];
    const l = Object.keys(dane.g)
      .sort((a, b) => (kol.indexOf(a) + 1 || 99) - (kol.indexOf(b) + 1 || 99))
      .map((p) => `${nazwa(p)} ${Object.keys(dane.g[p]).length}`);
    const n = Object.values(dane.g).reduce((s, m) => s + Object.keys(m).length, 0);
    return `${n} ${ile(n)} (${l.join(", ")})`;
  }
  // sekcja jest w dwóch miejscach: pod listą gier każdej platformy (tam się jej szuka) i w widoku „Wszystkie platformy”
  // obok synchronizacji; widać ją tylko przy liście na 3DS
  let ostatni = "",
    trwa = false;
  function ui(msg) {
    if (msg !== undefined) ostatni = msg;
    const d = dane && new Date(dane.ts),
      na3ds = !A || !A.DV || A.DV.id === "3ds",
      h = ostatni
        ? esc(ostatni)
        : dane
          ? `Na karcie: <b>${esc(podsumowanie())}</b>. Wczytana ${d.toLocaleDateString("pl-PL")} o ${d.toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" })}${
              dane.nz.length ? `, ${dane.nz.length} plików nie rozpoznano` : ""
            }. Te dane są tylko w tej przeglądarce. Po zmianach na karcie wczytaj ją jeszcze raz.`
          : "Włóż kartę z 3DS do komputera, kliknij „Wczytaj kartę 3DS” i wybierz jej główny folder. Biblioteka zaznaczy gry, które już masz, i podpowie, gdy na karcie jest słabsza wersja gry. Przeglądarka zapyta, czy przesłać pliki: nic nie jest wysyłane, strona czyta tylko ich nazwy.";
    for (const s of document.querySelectorAll(".k3")) {
      s.hidden = !na3ds;
      const p = s.querySelector(".k3s");
      if (p.innerHTML !== h) p.innerHTML = h;
      s.querySelector('[data-k3="p"]').hidden = !dane;
      s.querySelector('[data-k3="x"]').hidden = !dane;
      s.querySelector('[data-k3="w"]').disabled = trwa;
    }
  }
  KARTA.ui = () => ui();
  const SEKCJA =
    '<div class="foot k3"><h2>Karta pamięci 3DS</h2><p class="k3s"></p><div><button class="btn" data-k3="w">Wczytaj kartę 3DS</button><button class="btn" data-k3="p" hidden>Co jest na karcie</button><button class="btn" data-k3="x" hidden>Zapomnij kartę</button></div></div>';
  KARTA.init = (api, odswiez) => {
    A = api;
    po = odswiez;
    if (document.querySelector(".k3")) return;
    const sy = document.getElementById("sy"),
      lista = document.getElementById("sync") && document.getElementById("sync").closest(".foot");
    if (lista) lista.insertAdjacentHTML("beforebegin", SEKCJA);
    if (sy) sy.insertAdjacentHTML("afterend", SEKCJA);
    document.body.insertAdjacentHTML("beforeend", '<input type="file" id="fk3" webkitdirectory multiple hidden>');
    const inp = document.getElementById("fk3");
    document.addEventListener("click", (e) => {
      const b = e.target.closest("[data-k3]");
      if (!b) return;
      const k = b.dataset.k3;
      if (k === "w") inp.click();
      else if (k === "p") window.BX && BX.karta && BX.karta();
      else if (k === "x") {
        if (!confirm("Zapomnieć zawartość karty? Twoje wybory zostają, znikną tylko znaczki „na karcie”.")) return;
        localStorage.removeItem(LSK);
        // wtyczka do sklepów też ma zapomnieć gry z karty (app.js wysyła pustą kartę z tą datą)
        localStorage.setItem("karta-3ds-zap", String(Date.now()));
        if (A.wt) A.wt();
        dane = null;
        ui("");
        po();
        if (A.ui.tab === "lista") A.view();
      }
    });
    inp.onchange = async () => {
      const pliki = [...inp.files];
      inp.value = "";
      if (!pliki.length || trwa) return;
      trwa = true;
      try {
        ui(`Czytam kartę (${pliki.length} plików)…`);
        const d = await przeczytaj(pliki, ui);
        const n = Object.values(d.g).reduce((s, m) => s + Object.keys(m).length, 0);
        if (!n && !d.karta3ds) {
          ui("W tym folderze nie ma gier ani folderu „Nintendo 3DS”. Wybierz główny folder karty (ten, w którym są foldery Nintendo 3DS i roms).");
          return;
        }
        localStorage.setItem(LSK, JSON.stringify(d));
        localStorage.removeItem("karta-3ds-zap");
        // lista dla wtyczki do sklepów dostaje gry z karty
        if (A.wt) A.wt();
        dane = d;
        ui("");
        po();
        if (A.ui.tab === "lista") A.view();
        if (window.BX && BX.karta) BX.karta();
      } catch (e) {
        ui("Nie udało się wczytać karty: " + (e && e.message ? e.message : e));
      } finally {
        trwa = false;
        ui();
      }
    };
    addEventListener("storage", (e) => {
      if (e.key !== LSK) return;
      dane = czytaj();
      ui("");
      po();
      if (A.ui.tab === "lista") A.view();
    });
    ui("");
  };
})();
