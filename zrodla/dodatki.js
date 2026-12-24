/* Dodatki do „Mojej biblioteki gier” (Sunset):
   1) opisy gier z Wikipedii (po polsku albo przetłumaczone automatycznie z angielskiej),
   2) inne wersje tej samej gry na innych konsolach: porównanie, oznaczenia i pilnowanie duplikatów na liście.
   Biblioteka woła BX.init(api) przy starcie, BX.opis(g) i BX.wersje(g) przy rysowaniu gry oraz BX.mk() w marks(). */
(() => {
  "use strict";
  const BX = (window.BX = window.BX || {});
  const BASE = ((document.currentScript && document.currentScript.src) || "").replace(/[^/]*$/, "");
  let A = null,
    W = null;
  const IX = new Map(), // "p:id" -> numer grupy w W.g
    OP = {}, // opisy: OP[p][id] = [tekst, "pl"|"mt", tytuł artykułu]
    OPL = {};
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
  const svg = (n) => `<svg aria-hidden="true"><use href="#${n}"/></svg>`;
  const zaladuj = (u) =>
    new Promise((ok, no) => {
      const s = document.createElement("script");
      // ?v= skrót treści z buduj.py (GD.vd), żeby po aktualizacji opisów przeglądarka nie brała starej kopii z pamięci
      const v = window.GD && GD.vd && GD.vd[u];
      s.src = BASE + u + (v ? "?v=" + v : "");
      s.async = true;
      s.onload = ok;
      s.onerror = () => no(Error("Brak pliku " + u));
      document.head.append(s);
    });
  const rozbij = (s) => {
    const k = s.indexOf(":");
    return [s.slice(0, k), s.slice(k + 1)];
  };
  const ile = (n, a, b, c) => (n === 1 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? b : c);

  /* ---------- dane ---------- */
  BX.w = (d) => {
    W = d;
    d.g.forEach((gr, n) => {
      for (const m of gr[1]) IX.set(m[0] + ":" + m[1], n);
    });
    // filtr „Na karcie / Brak na karcie” liczy inne wersje dopiero z tym spisem, więc lista liczy się od nowa
    if (A && window.KARTA && KARTA.jest() && A.ui.tab === "lista") A.view();
    // lista dla wtyczki: gry z listy, których inna wersja jest na karcie, znane dopiero z tym spisem
    if (A && window.KARTA && KARTA.jest() && A.wt) A.wt();
    odswiez();
  };
  BX.op = (p, d) => {
    OP[p] = d;
    odswiez();
  };
  // spis wersji (ok. 0,5 MB po kompresji) dopiero po pokazaniu strony, żeby nie spowalniał startu na telefonie
  const poStarcie = (f) => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 2500 }) : setTimeout(f, 1200));
  poStarcie(() => zaladuj("wersje.js").catch((e) => console.warn("[dodatki]", e.message)));
  const opisy = (p) =>
    OPL[p] ||
    (OPL[p] = zaladuj("opisy/" + p + ".js").catch(() => {
      OP[p] = OP[p] || {};
      odswiez();
    }));

  /* ---------- stan wyborów (te same klucze co biblioteka) ---------- */
  const naUrz = (p) => !!(A && A.DV && A.DV.l.some((x) => x[0] === p));
  const nazwa = (p) => (A.CT[p] && A.CT[p].n) || p.toUpperCase();
  function stan(p, i) {
    if (!naUrz(p)) return "";
    const m = A.ST[A.sk(p)] || {},
      s = m[i];
    if (s != null) return s.split("|")[0];
    const d = A.CT[p] && A.CT[p].d;
    return d && d.includes(i) ? "y" : "";
  }
  const naLiscie = (m) => /^[ym]$/.test(stan(m[0], m[1]));
  // nazwy platform bez powtórzeń (ta sama gra bywa w katalogu dwa razy, np. wydanie USA i Europa)
  const nazwy = (ms, sep = " i ") => [...new Set(ms.map((m) => nazwa(m[0])))].join(sep);
  const poJednej = (ms) => ms.filter((m, k) => ms.findIndex((x) => x[0] === m[0]) === k);
  // etykieta przycisku: przy dwóch wersjach z tej samej platformy dopisuje tytuł
  const etyk = (m, ms, t0) => nazwa(m[0]) + (ms.some((x) => x !== m && x[0] === m[0]) ? ` (${m[6] || t0})` : "");
  function ustaw(p, ids, v) {
    // wybór dla gry z dowolnej platformy tego urządzenia; jak biblioteka: wartość|czas, zapis do localStorage
    const K = A.sk(p),
      m = A.ST[K] || (A.ST[K] = {}),
      t = A.now();
    for (const i of ids) m[i] = v + "|" + Math.max(t, A.at(m[i]) + 1);
    A.keep(A.lsk(K), m);
    A.push(K, ids);
  }
  // kilka zmian naraz jako jedna pozycja w historii biblioteki, więc „Cofnij” odkręca całość
  function zmien(l, opis) {
    for (const [p] of l) A.ST[A.sk(p)] = A.ST[A.sk(p)] || {};
    if (A.rec) A.rec(l.map(([p, i]) => [A.sk(p), i]));
    for (const [p, i, v] of l) ustaw(p, [i], v);
    if (opis && A.toast) A.toast(opis);
  }
  const OK = "bx-zostawione";
  const zostawione = () => {
    try {
      return new Set(JSON.parse(localStorage.getItem(OK) || "[]"));
    } catch (e) {
      return new Set();
    }
  };
  const podpis = (ms) =>
    ms
      .map((m) => m[0] + ":" + m[1])
      .sort()
      .join(",");

  /* ---------- opis ---------- */
  // opis z angielskiej Wikipedii: domyślnie oryginał; „po polsku” pokazuje tłumaczenie maszynowe (wybór zapamiętany)
  const JZ = "bx-opis-jezyk";
  const poPolsku = () => {
    try {
      // nowe tłumaczenia (TranslateGemma) są pokazywane domyślnie; „oryginał” zapamiętuje wybór angielskiego
      return localStorage.getItem(JZ) !== "en";
    } catch (e) {
      return false;
    }
  };
  function opisHTML(p, i) {
    const o = OP[p] && OP[p][i];
    if (!o) return "";
    // tylko nowe tłumaczenia (piąty element = 1); stare z modelu allegro były zbyt często bezsensowne
    const [t, k, a, mt0, nowe] = o,
      mt = nowe ? mt0 : "",
      j = k === "pl" ? "pl" : "en",
      u = `https://${j}.wikipedia.org/wiki/${encodeURIComponent(a.replace(/ /g, "_"))}`,
      pl = k === "en" && mt && poPolsku();
    const zr =
      k === "pl"
        ? "Z polskiej Wikipedii"
        : pl
          ? 'Z angielskiej Wikipedii, tłumaczenie maszynowe · <button class="bx-jz" data-bxj="en">oryginał</button>'
          : `Z angielskiej Wikipedii${mt ? ' · <button class="bx-jz" data-bxj="pl">po polsku</button>' : ""}`;
    // licencja tekstów Wikipedii: CC BY-SA 4.0 (fragment wstępu, czasem skrócony; tłumaczenie to utwór zależny na tej samej licencji)
    return `<div class="bx-op" data-bxop="${esc(p + ":" + i)}"><p class="bx-t" lang="${pl ? "pl" : j}" title="Kliknij, żeby rozwinąć">${esc(pl ? mt : t)}</p><p class="bx-zr">${zr} · <a href="${u}" target="_blank" rel="noopener">cały artykuł</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.pl" target="_blank" rel="noopener license" title="Fragment artykułu Wikipedii na licencji CC BY-SA 4.0">CC BY-SA</a></p></div>`;
  }
  BX.opis = (g, p) => {
    p = p || (A && A.pid);
    // także pod krótką ręczną notką (g.n): notka to ocena, wstęp z Wikipedii to fakty
    if (!A || !p) return "";
    if (OP[p]) return opisHTML(p, g.i);
    opisy(p);
    return `<div data-bxo="${esc(p + ":" + g.i)}"></div>`;
  };

  /* ---------- wersje ---------- */
  const TAG = {
    naj: ["Polecana", "g"],
    oryg: ["Oryginał", "b"],
    kopia: ["Kopia oryginału", "b"],
    inna: ["Inna gra", "v"],
    nowa: ["Nowa gra", "v"],
    remake: ["Remake", "t"],
    port: ["Przeróbka", "s"],
    slaba: ["Słabsza", "r"],
  };
  const RN = { N: "Nintendo Life", G: "GamesRadar+", R: "Retro Dodo", T: "Time Extension", D: "Digital Trends" };
  const ST_ = { y: ["Na liście", "y"], m: ["Może", "m"], n: ["Odpada", "n"] };
  // twórcy: porównuję po słowach, żeby „Nintendo R&D” i „Nintendo EAD” albo „Ocean” i „Ocean Software” liczyły się jako to samo studio
  const STOPW = new Set(
    "games game software studio studios entertainment interactive productions production team inc ltd co corp corporation r&d rd ead japan america usa europe uk the of and digital div division".split(" "),
  );
  const tok = (m) => new Set((m[3] || "").toLowerCase().split(/[^a-z0-9&]+/).filter((w) => w.length > 1 && !STOPW.has(w)));
  const kopia = (m) => /[kb]/.test(m[7] || "");
  const odsw = (m) => /o/.test(m[7] || "");
  // wznowienia i remastery robią często inne studia, więc nie porównuję ich twórców z oryginałem
  const tenSam = (a, b) => {
    const A = tok(a),
      B = tok(b);
    if (!A.size || !B.size || kopia(a) || kopia(b) || odsw(a) || odsw(b)) return null;
    for (const w of A) if (B.has(w)) return true;
    return false;
  };
  const tagOf = (wd, m) => wd && (wd.p[m[0] + ":" + (m[6] || "")] || wd.p[m[0]]);
  // „inna” i „nowa” to inne gry pod tym samym tytułem: obie warto mieć, więc nie liczą się jako duplikat
  const dupOk = (wd, m) => !/^(inna|nowa)$/.test(tagOf(wd, m) || "");

  /* ---------- karta pamięci 3DS (karta.js) ---------- */
  const kartaJest = () => !!(window.KARTA && KARTA.jest());
  const naK = (m) => !!(window.KARTA && KARTA.ma(m[0], m[1]));
  const gra3 = (p) => !!(window.KARTA && KARTA.gra(p));
  // gra jest na karcie w jakiejkolwiek wersji (ta sama gra na innej konsoli też się liczy, ale nie „inna gra o tym tytule”)
  const wGrupie = (p, i) => {
    if (!kartaJest()) return false;
    if (KARTA.ma(p, i)) return true;
    const n = W ? IX.get(p + ":" + i) : null;
    if (n == null) return false;
    const [, ms, wd] = W.g[n],
      ja = ms.find((m) => m[0] === p && m[1] === i);
    return !!ja && dupOk(wd, ja) && ms.some((m) => m !== ja && naK(m) && dupOk(wd, m));
  };
  BX.naKarcie = wGrupie;
  const naj = (wd, m) => tagOf(wd, m) === "naj";
  const slaba = (wd, m) => /^(slaba|port)$/.test(tagOf(wd, m) || "");
  // przycisk „Biorę” tylko na liście 3DS (na innym urządzeniu wybór trafiłby na jego listę)
  const bioreBtn = (ms) =>
    A.DV && A.DV.id === "3ds"
      ? ms
          .filter((m) => naUrz(m[0]) && !naLiscie(m))
          .map((m) => `<button class="btn" data-bxy="${esc(m[0] + ":" + m[1])}">Biorę wersję na ${esc(nazwa(m[0]))}</button>`)
          .join("")
      : "";
  // co z tej gry jest już na karcie i czy warto pobrać lepszą wersję (ocena z porównania wersji, tylko systemy działające na 3DS-ie)
  function kartaRada(ms, wd, ja) {
    if (!kartaJest() || !ja || !dupOk(wd, ja)) return "";
    const mam = ms.filter((m) => m !== ja && naK(m) && dupOk(wd, m)),
      ramka = (t, przyciski = "") => `<div class="bx-k">${esc(t)}${przyciski ? `<div>${przyciski}</div>` : ""}</div>`;
    if (naK(ja)) {
      const lepsze = poJednej(ms.filter((m) => m !== ja && naj(wd, m) && !naK(m) && gra3(m[0]) && m[0] !== ja[0]));
      if (slaba(wd, ja) && lepsze.length && !mam.some((m) => naj(wd, m)))
        return ramka(`Ta wersja jest na Twojej karcie, ale lepiej oceniana jest wersja na ${nazwy(lepsze)}. Warto ją pobrać.`, bioreBtn(lepsze));
      if (!mam.length) return "";
      const lepszaMam = mam.filter((m) => naj(wd, m));
      return ramka(
        `Na karcie masz też wersję na ${nazwy(mam)}${naj(wd, ja) ? ", ale ta jest lepsza" : lepszaMam.length ? `, i to ona jest lepsza` : ""}.`,
      );
    }
    if (!mam.length) return "";
    const lepszaMam = mam.filter((m) => naj(wd, m));
    if (naj(wd, ja) && !lepszaMam.length && gra3(ja[0]))
      return ramka(`Na karcie masz wersję na ${nazwy(mam)}, ale ta jest lepiej oceniana. Warto ją pobrać.`);
    if (lepszaMam.length || slaba(wd, ja)) return ramka(`Masz już na karcie lepszą wersję: na ${nazwy(lepszaMam.length ? lepszaMam : mam)}.`);
    return ramka(`Masz już tę grę na karcie, w wersji na ${nazwy(mam)}.`);
  }

  function opisWersji(ms, wd, ja) {
    if (wd) return wd.t;
    const z = [],
      wl = ms.filter((m) => !kopia(m) && !odsw(m)),
      zt = wl.filter((m) => tok(m).size),
      qs = ms.filter((m) => m[5]),
      rec = ms.filter((m) => m[4]);
    let rozne = false;
    for (const a of zt) for (const b of zt) if (tenSam(a, b) === false) rozne = true;
    // gdy Wikipedia opisuje wszystkie wersje jako jedną grę, różne studia to zwykle tylko przeróbki (nie piszę sprzecznie)
    const jednaQ = wl.length > 1 && wl.every((m) => m[5]) && new Set(wl.map((m) => m[5])).size === 1;
    if (rozne && !jednaQ) z.push("Wersje robiły różne studia, więc to mogą być zupełnie różne gry pod tym samym tytułem.");
    if (ms.some(kopia) && wl.length) z.push(`Wersje oznaczone „Kopia oryginału” to wznowienia starej gry (np. Arcade Archives).`);
    if (ms.some(odsw) && wl.length) z.push(`„Odświeżona wersja” to ta sama gra wydana ponownie z poprawioną grafiką albo dodatkami (remaster, DX, HD).`);
    if (ja && ja[5] && qs.length > 1) {
      const inne = qs.filter((m) => m !== ja && m[5] !== ja[5]);
      if (inne.length) z.push(`Wikipedia opisuje wersję na ${nazwy(inne)} jako osobną grę.`);
      else if (qs.every((m) => m[5] === ja[5])) z.push("Wikipedia opisuje je jako jedną grę.");
    }
    if (rec.length && rec.length < ms.length)
      z.push(`W rankingach polecana jest wersja na ${nazwy(rec)}.`);
    return z.join(" ");
  }

  function chip(m, ja, ms, wd, tryb) {
    const self = m === ja,
      s = stan(m[0], m[1]),
      tg = tagOf(wd, m),
      lata = ms.map((x) => x[2]).filter(Boolean),
      zn = [];
    if (tg && TAG[tg]) zn.push(`<i class="bx-z ${TAG[tg][1]}">${TAG[tg][0]}</i>`);
    else if (/b/.test(m[7] || "")) zn.push('<i class="bx-z s">Piracka kopia</i>');
    else if (kopia(m)) zn.push('<i class="bx-z b">Kopia oryginału</i>');
    else if (/o/.test(m[7] || "")) zn.push('<i class="bx-z t">Odświeżona wersja</i>');
    else {
      if (m[4])
        zn.push(
          `<i class="bx-z g" title="${esc("Polecają: " + [...m[4]].map((x) => RN[x]).filter(Boolean).join(", "))}">W rankingach</i>`,
        );
      if (new Set(lata).size > 1 && m[2] === Math.min(...lata)) zn.push('<i class="bx-z b">Pierwsza</i>');
      if (!wd && !self && ja && tenSam(m, ja) === false) zn.push('<i class="bx-z s">Inny twórca</i>');
    }
    if (s) zn.push(`<i class="bx-s ${ST_[s][1]}">${ST_[s][0]}</i>`);
    if (naK(m)) zn.push('<i class="bx-s k">Na karcie</i>');
    const o = [m[2] || "", m[3]].filter(Boolean).join(" · ");
    const inner = `<img src="${esc(A.icon(m[0]))}" alt="" loading="lazy"><span class="bx-vt"><b>${esc(nazwa(m[0]))}${
      self ? '<em> · ta wersja</em>' : ""
    }</b>${m[6] ? `<small class="bx-al">${esc(m[6])}</small>` : ""}${o ? `<small>${esc(o)}</small>` : ""}${
      zn.length ? `<span class="bx-zz">${zn.join("")}</span>` : ""
    }</span>`;
    if (self) return `<div class="bx-v ja">${inner}</div>`;
    if (!naUrz(m[0]))
      return `<div class="bx-v off" title="${esc(nazwa(m[0]))} nie ma na tym urządzeniu (${esc(A.DV.n)})">${inner}</div>`;
    return `<button class="bx-v" data-bxv="${esc(m[0] + ":" + m[1])}" data-bxt="${tryb}" title="Pokaż tę wersję">${inner}</button>`;
  }

  function wersjeHTML(p, i, tryb = "") {
    const box = (h) => `<section class="bx-w" data-bxw="${esc(p + ":" + i)}" data-bxt="${tryb}">${h}</section>`;
    const n = IX.get(p + ":" + i);
    if (n == null) return box("");
    const [t0, ms, wd] = W.g[n],
      ja = ms.find((m) => m[0] === p && m[1] === i),
      // wersje oznaczone jako inna gra albo nowa gra pod tym samym tytułem nie są duplikatami
      wyb = ms.filter(naLiscie).filter((m) => dupOk(wd, m));
    if (ms.length < 2) return box("");
    let gora = "";
    if (wyb.length > 1 && !zostawione().has(podpis(wyb))) {
      gora = `<div class="bx-dup"><p><b>Masz na liście ${wyb.length} ${ile(wyb.length, "wersję", "wersje", "wersji")} tej gry:</b> ${esc(wyb.map((m) => etyk(m, wyb, t0)).join(", "))}.</p><div>${wyb
        .map((m) => `<button class="btn" data-bxk="${n}|${esc(m[0] + ":" + m[1])}">Zostaw tylko ${esc(etyk(m, wyb, t0))}</button>`)
        .join("")}<button class="btn" data-bxok="${n}">Zostaw ${wyb.length === 2 ? "obie" : "wszystkie"}</button></div></div>`;
    } else if (ja && !naLiscie(ja) && dupOk(wd, ja)) {
      const juz = wyb.filter((m) => m !== ja);
      if (juz.length) gora = `<div class="bx-juz">Masz już na liście wersję na ${esc(nazwy(juz))}.</div>`;
      else {
        // przeróbka konkretnej wersji (np. Aladdin na GBA z SNES): proponuję tylko ją, a nie każdą polecaną
        const zr = wd && wd.zr && wd.zr[ja[0]],
          tj = tagOf(wd, ja),
          naj = poJednej(
            ms.filter((m) => m !== ja && (zr ? m[0] === zr : tagOf(wd, m) === "naj") && naUrz(m[0]) && m[0] !== ja[0]),
          );
        if (naj.length && (tj === "slaba" || tj === "port"))
          gora = `<div class="bx-juz">Lepiej oceniana jest wersja na ${esc(nazwy(naj))}.<div>${naj
            .map(
              (m) =>
                `<button class="btn" data-bxz="${esc(m[0] + ":" + m[1])}" data-bxt="${tryb}">Biorę wersję na ${esc(nazwa(m[0]))} zamiast tej</button>`,
            )
            .join("")}</div></div>`;
      }
    }
    const t = opisWersji(ms, wd, ja);
    const lst = ja ? [ja, ...ms.filter((m) => m !== ja)] : ms;
    return box(
      `<h3>${ms.length === 2 ? "Inna wersja tej gry" : "Inne wersje tej gry"}</h3>${gora}${kartaRada(ms, wd, ja)}${
        t ? `<p class="bx-wt${wd ? " wd" : ""}">${wd ? '<b>Porównanie: </b>' : ""}${esc(t)}</p>` : ""
      }<div class="bx-vl">${lst.map((m) => chip(m, ja, ms, wd, tryb)).join("")}</div>`,
    );
  }
  BX.wersje = (g, tryb, p) => {
    p = p || (A && A.pid);
    if (!A || !p) return "";
    return W ? wersjeHTML(p, g.i, tryb || "") : `<section class="bx-w" data-bxw="${esc(p + ":" + g.i)}" data-bxt="${tryb || ""}"></section>`;
  };

  /* ---------- podgląd innej wersji (bez zmiany platformy) ---------- */
  let dlg = null,
    podg = null,
    podgNr = 0;
  async function pokaz(p, i) {
    if (!dlg) {
      dlg = document.createElement("dialog");
      dlg.id = "bxp";
      dlg.className = "bx-dlg";
      dlg.setAttribute("aria-label", "Inna wersja gry");
      document.body.append(dlg);
      dlg.addEventListener(
        "error",
        (e) => {
          if (e.target.tagName === "IMG" && e.target.dataset.bxim != null) e.target.remove();
        },
        true,
      );
      dlg.addEventListener(
        "load",
        (e) => {
          const i = e.target;
          if (i.tagName !== "IMG" || i.dataset.bxim == null) return;
          const q = i.parentNode;
          if (!q.classList.contains("sh")) q.style.setProperty("--r", Math.max(0.45, Math.min(2.4, i.naturalWidth / i.naturalHeight || 1)));
          q.classList.remove("cz");
          q.classList.add("ok");
        },
        true,
      );
    }
    // przyciski Biorę/Może/Odpada działają dopiero na grę, która jest już pokazana; gdy w międzyczasie kliknięto
    // inną wersję, starsze wczytywanie nic nie pokazuje (wcześniej okno mogło pokazać A, a zapisać wybór dla B)
    const nr = ++podgNr;
    podg = null;
    let g = null;
    try {
      g = (await A.loadP(p)).by[i];
    } catch (e) {}
    if (!g || nr !== podgNr) return;
    podg = [p, i];
    opisy(p);
    const q = encodeURIComponent(g.t + " " + ((A.CT[p] && A.CT[p].q) || nazwa(p))).replace(/'/g, "%27");
    const who = [A.gn(g), g.y, g.d || g.p, g.m ? "ok. " + A.size(g.m) : ""].filter(Boolean).join(" · ");
    const s = stan(p, i);
    let okl = "";
    try {
      // okładka rysowana przez samą bibliotekę; data-im usuwam, żeby jej obsługa błędów nie szukała gry na bieżącej platformie
      okl = A.pic2 ? A.pic2(g, p).replace(/ data-im=/g, " data-bxim=") : "";
    } catch (e) {}
    dlg.innerHTML = `<div class="dh"><button class="rnd" data-x aria-label="Zamknij">${svg("no")}</button></div><div class="db">${
      okl ? `<div class="hero box" style="${esc(A.gcs ? A.gcs(g) : "")}">${okl}</div>` : ""
    }<div class="bx-hd"><img src="${esc(A.icon(p))}" alt=""><span>${esc(nazwa(p))}</span></div><h2>${esc(g.t)}</h2><p class="soft">${esc(who)}</p>${g.n ? `<p>${esc(g.n)}</p>` : ""}${OP[p] ? opisHTML(p, i) : `<div data-bxo="${esc(p + ":" + i)}"></div>`}${
      g.x ? `<p class="soft">${esc(g.x)}</p>` : ""
    }<div class="act">${["n", "m", "y"]
      .map(
        (v) =>
          `<button data-bxs="${v}" data-v="${v}" aria-pressed="${s === v}">${svg({ n: "no", m: "may", y: "ok" }[v])}${{ n: "Odpada", m: "Może", y: "Biorę" }[v]}</button>`,
      )
      .join("")}</div><div class="lk"><a class="btn" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${q}%20gameplay">Gameplay</a><a class="btn" target="_blank" rel="noopener" href="https://www.google.com/search?udm=2&q=${q}">Okładka i screeny</a><button class="btn" data-bxgo>Otwórz w bibliotece (${esc(
      nazwa(p),
    )})</button></div>${wersjeHTML(p, i, "p")}</div>`;
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
  }
  async function idz(p, i) {
    if (dlg && dlg.open) dlg.close();
    const t = A.ui.tab === "konsole" ? "lista" : A.ui.tab;
    if (p !== A.pid) await A.openP(p, t);
    A.gameDlg(i);
  }

  /* ---------- lista duplikatów ---------- */
  function duplikaty(wszystkie) {
    if (!W || !A || !A.DV) return [];
    const ok = zostawione(),
      r = [];
    W.g.forEach((gr, n) => {
      const wyb = gr[1].filter(naLiscie).filter((m) => dupOk(gr[2], m));
      if (new Set(wyb.map((m) => m[0] + ":" + m[1])).size > 1 && (wszystkie || !ok.has(podpis(wyb)))) r.push([n, wyb]);
    });
    return r;
  }
  let lst = null;
  function listaDup(wszystkie) {
    if (!lst) {
      lst = document.createElement("dialog");
      lst.id = "bxl";
      lst.className = "bx-dlg";
      lst.setAttribute("aria-label", "Ta sama gra na kilku konsolach");
      document.body.append(lst);
    }
    const d = duplikaty(wszystkie),
      ok = zostawione(),
      ukryte = duplikaty(true).length - duplikaty(false).length;
    lst.dataset.all = wszystkie ? "1" : "";
    lst.innerHTML = `<div class="dh"><button class="rnd" data-x aria-label="Zamknij">${svg("no")}</button></div><div class="db"><h2>Ta sama gra na kilku konsolach</h2><p class="soft">${
      d.length
        ? `Na liście (${esc(A.DV.n)}) masz kilka wersji tych gier. Zostaw lepszą albo obie, jeśli to różne gry.`
        : "Nie masz na liście żadnej gry w kilku wersjach."
    }</p>${d
      .map(([n, wyb]) => {
        const [t, ms, wd] = W.g[n],
          zost = ok.has(podpis(wyb)),
          tx = opisWersji(ms, wd, null);
        return `<article class="bx-it${zost ? " zost" : ""}"><h3>${esc(t)}${zost ? ' <i class="bx-s n">zostawione</i>' : ""}</h3>${
          tx ? `<p class="bx-wt${wd ? " wd" : ""}">${wd ? "<b>Porównanie: </b>" : ""}${esc(tx)}</p>` : ""
        }<div class="bx-vl">${wyb.map((m) => chip(m, null, ms, wd, "l")).join("")}</div><div class="bx-ak">${wyb
          .map((m) => `<button class="btn" data-bxk="${n}|${esc(m[0] + ":" + m[1])}">Zostaw tylko ${esc(etyk(m, wyb, t))}</button>`)
          .join("")}${zost ? "" : `<button class="btn" data-bxok="${n}">Zostaw ${wyb.length === 2 ? "obie" : "wszystkie"}</button>`}</div></article>`;
      })
      .join("")}${ukryte && !wszystkie ? `<button class="btn" data-bxd="1" style="margin-top:14px">Pokaż też zostawione (${ukryte})</button>` : ""}</div>`;
    if (!lst.open) lst.showModal();
  }

  /* ---------- paski i znaczki ---------- */
  function pasek() {
    const n = duplikaty(false).length;
    for (const id of ["bx-pas1", "bx-pas2"]) {
      const e = document.getElementById(id);
      if (!e) continue;
      e.hidden = !n;
      if (n) e.querySelector("b").textContent = `${n} ${ile(n, "gra", "gry", "gier")}`;
    }
  }
  function znaczki() {
    if (!A || !A.pid || (!W && !kartaJest())) return;
    for (const e of document.querySelectorAll("#rows [data-g]")) {
      const id = e.dataset.g;
      if (!id || id[0] === "@") continue;
      const n = W ? IX.get(A.pid + ":" + id) : null,
        tt = e.querySelector(".tt");
      let h = "",
        k = "";
      if (kartaJest()) {
        if (KARTA.ma(A.pid, id)) k = '<i class="bx-2 k">na karcie</i>';
        else if (n != null) {
          const [, ms, wd] = W.g[n],
            ja = ms.find((m) => m[0] === A.pid && m[1] === id),
            mam = ms.filter((m) => m !== ja && naK(m) && dupOk(wd, m));
          if (mam.length && ja && dupOk(wd, ja)) k = `<i class="bx-2 k">na karcie: ${esc(nazwy(mam, ", "))}</i>`;
        }
      }
      if (n != null) {
        const [, ms, wd] = W.g[n],
          ja = ms.find((m) => m[0] === A.pid && m[1] === id),
          inne = ms.filter((m) => m !== ja && naLiscie(m)),
          tg = tagOf(wd, ja);
        if (inne.length) h = `<i class="bx-2 y">też na ${esc(nazwy(inne, ", "))}</i>`;
        else if (tg === "naj") h = '<i class="bx-2 g">polecana wersja</i>';
        else if (tg === "slaba") {
          const naj = ms.filter((m) => tagOf(wd, m) === "naj");
          h = `<i class="bx-2 r">${naj.length ? "lepsza na " + esc(nazwy(naj, ", ")) : "słabsza wersja"}</i>`;
        } else if (tg === "inna") h = '<i class="bx-2 v">inna gra o tym tytule</i>';
      }
      if (!tt) continue;
      const nowe = k + h,
        stare = [...tt.querySelectorAll(".bx-2")];
      if (stare.map((x) => x.outerHTML).join("") === nowe) continue;
      for (const x of stare) x.remove();
      if (nowe) tt.insertAdjacentHTML("beforeend", nowe);
    }
  }

  /* ---------- karta 3DS: podsumowanie ---------- */
  let kdl = null;
  // wybór z listy 3DS (klucz bez przedrostka urządzenia), niezależnie od urządzenia wybranego teraz w bibliotece
  function stan3(p, i) {
    const s = (A.ST[p] || {})[i];
    if (s != null) return s.split("|")[0];
    const d = A.CT[p] && A.CT[p].d;
    return d && d.includes(i) ? "y" : "";
  }
  async function listaKarta() {
    const D = window.KARTA && KARTA.dane();
    if (!D || !A) return;
    if (!kdl) {
      kdl = document.createElement("dialog");
      kdl.id = "bxk";
      kdl.className = "bx-dlg";
      kdl.setAttribute("aria-label", "Co jest na karcie 3DS");
      document.body.append(kdl);
    }
    const glowa = `<div class="dh"><button class="rnd" data-x aria-label="Zamknij">${svg("no")}</button></div>`;
    if (!kdl.open) {
      kdl.innerHTML = `${glowa}<div class="db"><h2>Karta pamięci 3DS</h2><p class="soft">Wczytuję…</p></div>`;
      kdl.showModal();
    }
    const d3 = (A.DEV || []).find((d) => d.id === "3ds"),
      plat = d3 ? d3.l.map((x) => x[0]).filter(gra3) : [],
      by = {};
    for (const p of new Set([...Object.keys(D.g), ...plat]))
      try {
        by[p] = (await A.loadP(p)).by;
      } catch (e) {
        by[p] = {};
      }
    const tyt = (p, i) => (by[p] && by[p][i] && by[p][i].t) || i,
      poz = (p, i) => `<button class="bx-kl" data-bxv="${esc(p + ":" + i)}">${esc(tyt(p, i))}</button>`,
      lista = (p, ids) => ids.sort((a, b) => tyt(p, a).localeCompare(tyt(p, b), "pl")).map((i) => poz(p, i)).join("");
    // 1. słabsza wersja na karcie, a lepsza (działająca na 3DS-ie) nie
    const wym = [],
      dwa = [];
    if (W)
      W.g.forEach((gr, n) => {
        const [, ms, wd] = gr,
          mam = ms.filter((m) => naK(m) && dupOk(wd, m));
        if (!mam.length) return;
        if (new Set(mam.map((m) => m[0] + ":" + m[1])).size > 1) dwa.push(n);
        const lepsze = poJednej(ms.filter((m) => naj(wd, m) && !naK(m) && gra3(m[0])));
        if (lepsze.length && !mam.some((m) => naj(wd, m)) && mam.some((m) => slaba(wd, m))) wym.push([n, mam, lepsze]);
      });
    const art = (n, ms0, przyciski = "") => {
      const [t, ms, wd] = W.g[n],
        tx = opisWersji(ms, wd, null);
      return `<article class="bx-it"><h3>${esc(t)}</h3>${tx ? `<p class="bx-wt${wd ? " wd" : ""}">${wd ? "<b>Porównanie: </b>" : ""}${esc(tx)}</p>` : ""}<div class="bx-vl">${ms0
        .map((m) => chip(m, null, ms, wd, "k"))
        .join("")}</div>${przyciski ? `<div class="bx-ak">${przyciski}</div>` : ""}</article>`;
    };
    // 2. „Biorę” na liście 3DS, a na karcie nie ma żadnej wersji; 3. na karcie, a na liście „Odpada”; 4. na karcie bez wyboru
    const brak = [],
      odpada = [],
      bez = [];
    for (const p of plat) {
      const m = A.ST[p] || {},
        ids = new Set([...Object.keys(m), ...((A.CT[p] && A.CT[p].d) || [])]),
        b = [...ids].filter((i) => by[p][i] && stan3(p, i) === "y" && !wGrupie(p, i));
      if (b.length) brak.push([p, b]);
    }
    for (const p of Object.keys(D.g)) {
      const ids = Object.keys(D.g[p]),
        o = ids.filter((i) => stan3(p, i) === "n"),
        z = ids.filter((i) => !stan3(p, i));
      if (o.length) odpada.push([p, o]);
      if (z.length) bez.push([p, z]);
    }
    const ileG = (n) => `${n} ${ile(n, "gra", "gry", "gier")}`,
      suma = (l) => l.reduce((s, [, ids]) => s + ids.length, 0),
      // lf: przycisk otwierający tę platformę na liście z gotowym filtrem (status + karta)
      sekcja = (l, lf) =>
        l
          .map(
            ([p, ids]) =>
              `<details class="bx-kd"><summary>${esc(nazwa(p))}: ${ileG(ids.length)}</summary>${
                lf && A.DV && A.DV.id === "3ds" ? `<p class="bx-kp"><button class="btn" data-bxkf="${esc(p + ":" + lf)}">Pokaż je na liście ${esc(nazwa(p))}</button></p>` : ""
              }<div>${lista(p, ids)}</div></details>`,
          )
          .join(""),
      na3ds = A.DV && A.DV.id === "3ds",
      d = new Date(D.ts),
      wszystkich = Object.values(D.g).reduce((s, m) => s + Object.keys(m).length, 0);
    // po zmianie wyboru okno rysuje się od nowa: zostawiam rozwinięte sekcje i miejsce przewinięcia
    const otwarte = new Set([...kdl.querySelectorAll("details[open] > summary")].map((s) => s.textContent.split(":")[0])),
      przew = kdl.scrollTop;
    kdl.innerHTML = `${glowa}<div class="db"><h2>Karta pamięci 3DS</h2><p class="soft">Wczytana ${d.toLocaleDateString("pl-PL")} o ${d.toLocaleTimeString("pl-PL", {
      hour: "2-digit",
      minute: "2-digit",
    })}: ${ileG(wszystkich)} (${Object.entries(D.g)
      .map(([p, m]) => `${esc(nazwa(p))} ${Object.keys(m).length}`)
      .join(", ")}). Kliknij tytuł, żeby zobaczyć grę.</p>${
      wym.length
        ? `<h3 class="bx-kh">Na karcie jest słabsza wersja (${wym.length})</h3><p class="soft">Według porównania wersji lepsza jest wersja na inną konsolę, która działa płynnie na ${
            A.ui && A.ui.md === "w" ? "New 3DS" : A.ui && A.ui.md === "o" ? "Old 3DS" : "każdym 3DS-ie"
          } (model zmienisz w zakładce Konsole).</p>${wym
            .map(([n, mam, lepsze]) => art(n, [...mam, ...lepsze], bioreBtn(lepsze)))
            .join("")}`
        : ""
    }${
      brak.length
        ? `<h3 class="bx-kh">Biorę, a nie ma na karcie (${suma(brak)})</h3><p class="soft">Gry z listy 3DS oznaczone „Biorę”, których nie masz na karcie w żadnej wersji. Na liście pokaże je filtr „Biorę” + „Brak na karcie”, a „Kopiuj” skopiuje same tytuły.</p>${sekcja(brak, "y:b")}`
        : ""
    }${
      dwa.length
        ? `<h3 class="bx-kh">Ta sama gra kilka razy na karcie (${dwa.length})</h3><p class="soft">Możesz zostawić lepszą wersję i zwolnić miejsce.</p>${dwa
            .map((n) => art(n, W.g[n][1].filter((m) => naK(m) && dupOk(W.g[n][2], m))))
            .join("")}`
        : ""
    }${
      odpada.length
        ? `<h3 class="bx-kh">Na karcie, a na liście „Odpada” (${suma(odpada)})</h3><p class="soft">Według listy ich nie chcesz, a są na karcie. Jeśli jednak je chcesz, zmień je na „Biorę”: wszystkie naraz albo pojedynczo (kliknij tytuł).</p>${sekcja(odpada, "n:k")}${
            na3ds
              ? `<div class="bx-ak"><button class="btn" data-bxkb="odp">Zmień je wszystkie na „Biorę”</button></div>`
              : `<p class="soft">Przełącz bibliotekę na 3DS, żeby zmienić je na „Biorę”.</p>`
          }`
        : ""
    }${
      bez.length
        ? `<h3 class="bx-kh">Na karcie, a bez wyboru na liście (${suma(bez)})</h3>${sekcja(bez)}${
            na3ds
              ? `<div class="bx-ak"><button class="btn" data-bxkb="bez">Oznacz je wszystkie jako „Biorę”</button></div>`
              : `<p class="soft">Przełącz bibliotekę na 3DS, żeby oznaczyć je jako „Biorę”.</p>`
          }`
        : ""
    }${
      D.nz.length
        ? `<details class="bx-kd"><summary>Nierozpoznane pliki: ${D.nz.length}</summary><p class="soft">Głównie fanowskie tłumaczenia i gry, których nie ma w bibliotece.</p><ul class="bx-kn">${D.nz
            .map((x) => `<li>${esc(x)}</li>`)
            .join("")}</ul></details>`
        : ""
    }${D.pr.length ? `<p class="soft">Programy zainstalowane na 3DS-ie: ${esc(D.pr.join(", "))}.</p>` : ""}</div>`;
    kdl.dataset.bez = JSON.stringify(bez);
    kdl.dataset.odp = JSON.stringify(odpada);
    for (const s of kdl.querySelectorAll("details > summary")) if (otwarte.has(s.textContent.split(":")[0])) s.parentNode.open = true;
    kdl.scrollTop = przew;
  }
  BX.karta = listaKarta;

  /* ---------- odświeżanie ---------- */
  let tm = 0;
  function odswiez() {
    clearTimeout(tm);
    tm = setTimeout(wypelnij, 30);
  }
  function wypelnij() {
    if (!A) return;
    for (const e of document.querySelectorAll("[data-bxo]")) {
      const [p, i] = rozbij(e.dataset.bxo);
      if (OP[p]) e.outerHTML = opisHTML(p, i);
    }
    if (W) for (const e of document.querySelectorAll("[data-bxw]")) {
      const [p, i] = rozbij(e.dataset.bxw),
        h = wersjeHTML(p, i, e.dataset.bxt);
      if (e.outerHTML !== h) e.outerHTML = h;
    }
    if (dlg && dlg.open && podg) {
      const s = stan(podg[0], podg[1]);
      for (const b of dlg.querySelectorAll("[data-bxs]")) b.setAttribute("aria-pressed", s === b.dataset.bxs);
    }
    if (lst && lst.open) listaDup(!!lst.dataset.all);
    if (kdl && kdl.open) listaKarta();
    if (window.KARTA && KARTA.ui) KARTA.ui();
    znaczki();
    pasek();
  }
  BX.mk = odswiez;
  const poZmianie = () => {
    A.marks();
    if (A.ui.tab === "lista" || A.ui.tab === "serie") A.view();
    odswiez();
  };

  /* ---------- kliknięcia ---------- */
  document.addEventListener("click", (e) => {
    if (!A) return;
    const b = e.target.closest("[data-bxv],[data-bxk],[data-bxok],[data-bxd],[data-bxs],[data-bxgo],[data-bxz],[data-bxj],[data-bxy],[data-bxkb],[data-bxkf],.bx-t");
    if (!b) return;
    const x = b.dataset;
    if (b.classList.contains("bx-t")) {
      b.classList.toggle("open");
      return;
    }
    e.preventDefault();
    if (x.bxj) {
      try {
        localStorage.setItem(JZ, x.bxj);
      } catch (er) {}
      for (const o of document.querySelectorAll("[data-bxop]")) {
        const [p, i] = rozbij(o.dataset.bxop);
        o.outerHTML = opisHTML(p, i);
      }
    } else if (x.bxkf) {
      // np. „gba:y:b”: lista GBA, filtr „Biorę” i „Brak na karcie”
      const [p, ls, lk] = x.bxkf.split(":");
      if (kdl && kdl.open) kdl.close();
      (async () => {
        if (p !== A.pid || A.ui.tab !== "lista") await A.openP(p, "lista");
        A.ui.ls = ls;
        A.ui.lk = lk;
        A.view();
        scrollTo(0, 0);
      })();
    } else if (x.bxy) {
      const [p, i] = rozbij(x.bxy);
      zmien([[p, i, "y"]], `Biorę: wersja na ${nazwa(p)}`);
      poZmianie();
    } else if ("bxkb" in x && kdl) {
      // gry z karty bez wyboru albo z „Odpada” → „Biorę” (jedna pozycja w historii, więc „Cofnij” odkręca całość)
      const odp = x.bxkb === "odp",
        l = JSON.parse((odp ? kdl.dataset.odp : kdl.dataset.bez) || "[]").flatMap(([p, ids]) => ids.map((i) => [p, i, "y"]));
      if (l.length)
        zmien(l, `${odp ? "Zmieniono z „Odpada” na „Biorę”" : "Oznaczono jako „Biorę”"}: ${l.length} ${ile(l.length, "grę", "gry", "gier")} z karty`);
      poZmianie();
    } else if (x.bxv) {
      const [p, i] = rozbij(x.bxv);
      pokaz(p, i);
    } else if (x.bxk) {
      const [n, pi] = x.bxk.split("|"),
        [p, i] = rozbij(pi),
        wyb = W.g[+n][1].filter(naLiscie);
      // pozostałe wersje odpadają; wybrana zostaje z tym, co miała (Biorę albo Może)
      zmien(
        wyb.filter((m) => !(m[0] === p && m[1] === i)).map((m) => [m[0], m[1], "n"]),
        "Zostawiono jedną wersję",
      );
      poZmianie();
    } else if (x.bxok) {
      const s = zostawione();
      s.add(podpis(W.g[+x.bxok][1].filter(naLiscie)));
      localStorage.setItem(OK, JSON.stringify([...s]));
      odswiez();
    } else if ("bxd" in x) listaDup(x.bxd === "1");
    else if (x.bxs && podg) {
      const [p, i] = podg;
      zmien([[p, i, stan(p, i) === x.bxs ? "" : x.bxs]]);
      poZmianie();
    } else if ("bxgo" in x && podg) idz(...podg);
    else if (x.bxz) {
      const [p, i] = rozbij(x.bxz),
        box = b.closest("[data-bxw]"),
        [p0, i0] = rozbij(box.dataset.bxw);
      zmien(
        [
          [p, i, "y"],
          [p0, i0, "n"],
        ],
        `Wzięta wersja na ${nazwa(p)}`,
      );
      if (p0 === A.pid && A.ui.tab === "karty" && box.closest("#card")) A.view();
      else poZmianie();
    }
  });

  /* ---------- start ---------- */
  BX.init = (api) => {
    A = api;
    const css = document.createElement("style");
    css.textContent = CSS;
    document.head.append(css);
    const pas = (id) =>
      `<div class="bx-pas" id="${id}" hidden><p>Ta sama gra na kilku konsolach: <b></b></p><button class="btn" data-bxd>Sprawdź</button></div>`;
    const k = document.getElementById("klist"),
      r = document.getElementById("rows");
    if (k) k.insertAdjacentHTML("beforebegin", pas("bx-pas1"));
    if (r) r.insertAdjacentHTML("beforebegin", pas("bx-pas2"));
    if (window.KARTA) KARTA.init(A, odswiez);
    odswiez();
  };

  const CSS = `
.bx-op{margin-top:12px}
.bx-op .bx-t{margin:0!important;font-size:15px!important;line-height:1.5;cursor:pointer;max-width:70ch}
.card .bx-op .bx-t:not(.open){display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:4;overflow:hidden}
.bx-op .bx-zr{margin:3px 0 0!important;font-size:12.5px!important;color:var(--soft)}
.bx-op .bx-zr a{color:inherit}
.bx-jz{font:inherit;color:inherit;text-decoration:underline;background:none;border:0;padding:0;cursor:pointer}
.bx-w:empty{display:none}
.bx-w{margin-top:16px}
.bx-w h3{font-size:12.5px;font-weight:800;text-transform:uppercase;letter-spacing:.07em;color:var(--soft);margin:0 0 8px}
.bx-wt{font-size:14px!important;line-height:1.45;margin:0 0 10px!important;padding:9px 12px;border-radius:12px;background:var(--pan2);color:var(--ink)}
.bx-wt.wd{background:color-mix(in srgb,#0a5fd0 13%,var(--pan2));border-left:4px solid #0a5fd0}
.bx-vl{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:8px}
.bx-v{display:flex;gap:10px;align-items:flex-start;text-align:left;padding:8px 10px;border:0;border-radius:12px;background:var(--pan2);color:var(--ink);font:inherit;min-width:0;cursor:default}
button.bx-v{cursor:pointer}
button.bx-v:hover{background:color-mix(in srgb,var(--ink) 13%,var(--pan2))}
.bx-v.ja{box-shadow:inset 0 0 0 2px var(--c,var(--dv))}
.bx-v.off{opacity:.55}
.bx-v img{width:34px;height:34px;object-fit:contain;flex:none;margin-top:1px}
.bx-vt{min-width:0}
.bx-v b{display:block;font-size:14px;line-height:1.25}
.bx-v b em{font-style:normal;font-weight:600;color:var(--soft)}
.bx-v small{display:block;font-size:12.5px;color:var(--soft);line-height:1.3;overflow-wrap:anywhere}
.bx-v small.bx-al{color:var(--ink)}
.bx-zz{display:flex;flex-wrap:wrap;gap:4px;margin-top:5px}
.bx-z,.bx-s,.bx-2{font-style:normal;font-size:11.5px;font-weight:700;padding:1px 8px;border-radius:999px;line-height:1.5;white-space:nowrap}
.bx-z.g,.bx-2.g{background:#12873f;color:#fff}
.bx-z.b{background:#0a5fd0;color:#fff}
.bx-z.v,.bx-2.v{background:#7a3fc4;color:#fff}
.bx-z.t{background:#0a8088;color:#fff}
.bx-z.s{background:var(--sheet);color:var(--soft)}
.bx-z.r,.bx-2.r{background:#d8152d;color:#fff}
.bx-s.y,.bx-2.y{background:light-dark(#d6f3e1,#17472d);color:light-dark(#0d6e32,#7ee6a8)}
.bx-s.m{background:light-dark(#fff0c2,#4a3d10);color:light-dark(#7a5a00,#ffd75e)}
.bx-s.n{background:var(--sheet);color:var(--soft)}
.bx-2{display:inline-block;margin:3px 0 0;vertical-align:middle}
.tt .bx-2{margin-top:4px}
.bx-dup,.bx-juz{margin:0 0 10px;padding:10px 12px;border-radius:12px;background:#ffc21a;color:#141a26;font-size:14.5px;line-height:1.4}
.bx-dup p{margin:0!important;font-size:14.5px!important}
.bx-dup>div,.bx-juz>div,.bx-ak{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.bx-dup .btn,.bx-juz .btn{min-height:34px;padding:4px 12px;border-radius:10px;background:#fff;color:#141a26;font-size:14px}
.bx-pas{display:flex;align-items:center;flex-wrap:wrap;gap:8px 14px;justify-content:space-between;background:#ffc21a;color:#141a26;border-radius:18px;padding:10px 12px 10px 18px;margin:0 0 16px}
.bx-pas[hidden]{display:none}
.bx-pas p{margin:0;font-weight:600}
.bx-pas .btn{background:#141a26;color:#fff;min-height:38px;border-radius:12px}
#konsole .bx-pas{margin-top:18px}
.bx-dlg .db>h2:first-child{margin-top:22px;padding-right:56px}
.bx-dlg .bx-hd{display:flex;align-items:center;gap:10px;margin:4px 0 10px;font-weight:800;color:var(--soft)}
.bx-dlg .bx-hd img{width:44px;height:44px;object-fit:contain}
.bx-dlg .act{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.bx-dlg .act button[aria-pressed=true]{box-shadow:inset 0 0 0 3px currentColor}
.bx-dlg .bx-w{margin-top:20px}
.bx-s.k,.bx-2.k{background:light-dark(#dbe8ff,#16305c);color:light-dark(#0a4fb0,#9cc2ff)}
.bx-k{margin:0 0 10px;padding:10px 12px;border-radius:12px;background:light-dark(#dbe8ff,#16305c);color:light-dark(#0b2c63,#dce8ff);font-size:14.5px;line-height:1.4;border-left:4px solid #0a5fd0}
.bx-k>div{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.bx-k .btn{min-height:34px;padding:4px 12px;border-radius:10px;font-size:14px}
.bx-kh{font-size:17px;font-weight:800;margin:22px 0 4px}
.bx-kd{margin:6px 0;padding:8px 12px;border-radius:12px;background:var(--pan2)}
.bx-kd summary{cursor:pointer;font-weight:700}
.bx-kd>div{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.bx-kl{font:inherit;font-size:14px;padding:4px 10px;border:0;border-radius:10px;background:var(--sheet);color:var(--ink);cursor:pointer;text-align:left}
.bx-kl:hover{background:color-mix(in srgb,var(--ink) 13%,var(--sheet))}
.bx-kn{margin:6px 0 0;padding-left:18px;font-size:13px;columns:2 260px}
.bx-it{padding:14px 0;border-top:1px solid var(--line,#8884)}
.bx-it:first-of-type{border-top:0}
.bx-it h3{font-size:18px;font-weight:800;margin:0 0 8px}
.bx-it.zost{opacity:.75}
.bx-ak .btn{min-height:38px;border-radius:12px}
`;
})();
