/* Customer web chat page. Plain JavaScript on purpose: one small file, no build step. */
(function () {
  "use strict";

  var params = new URLSearchParams(location.search);
  var embed = params.get("embed") === "1";
  var fixedSession = params.get("session");
  var STORE_KEY = "vyro.chat.session";
  var LANG_KEY = "vyro.chat.lang";

  var T = {
    en: {
      online: "Online, replies in seconds",
      reconnecting: "Reconnecting...",
      offline: "Connection lost. Trying to reconnect...",
      placeholder: "Write a message...",
      welcomeTitle: "Hi, how can we help?",
      welcomeText: "Ask about a gift, an offer, delivery or your order. Answers come from the live store.",
      chips: ["Gift ideas under 20", "Any offers today?", "Do you deliver to Al Khuwair?", "Where is my order?"],
      want: "I want this",
      view: "View",
      take: function (n) { return "I'll take the " + n; },
      team: "Team member",
      photo: "Photo ready to send. Add a note or press send.",
      photoTooBig: "This photo is too large. Please choose one under 5 MB.",
      location: "My location",
      noLocation: "Location is not available in this browser. Please type your area instead.",
      listening: "Listening...",
      today: "Today",
      yesterday: "Yesterday",
      other: "العربية",
      newChat: "Start a new chat? This clears the conversation on this device.",
      failed: "Could not send. Please try again.",
      introTitle: function (s) { return "Chat with " + s; },
      introText: "This is the web chat test page. It talks to the same assistant that answers on WhatsApp.",
      introList: ["Live prices, stock and photos from Odoo", "Arabic and English, replies in your language", "Bundle offers, delivery zones and real orders", "A team member takes over when needed"],
      introFoot: "Try it in Arabic too: tap the language button at the top of the chat."
    },
    ar: {
      online: "متصل، الرد خلال ثواني",
      reconnecting: "جاري إعادة الاتصال...",
      offline: "انقطع الاتصال. نحاول الاتصال من جديد...",
      placeholder: "اكتب رسالتك...",
      welcomeTitle: "هلا، كيف نقدر نساعدك؟",
      welcomeText: "اسأل عن هدية أو عرض أو التوصيل أو طلبك. الإجابات من المتجر مباشرة.",
      chips: ["أفكار هدايا بأقل من 20", "عندكم عروض اليوم؟", "توصلون الخوير؟", "وين طلبي؟"],
      want: "أبي هذا",
      view: "عرض",
      take: function (n) { return "باخذ " + n; },
      team: "موظف المتجر",
      photo: "الصورة جاهزة للإرسال. أضف ملاحظة أو اضغط إرسال.",
      photoTooBig: "الصورة كبيرة. اختر صورة أقل من 5 ميجا.",
      location: "موقعي",
      noLocation: "الموقع غير متاح في هذا المتصفح. اكتب اسم المنطقة لو سمحت.",
      listening: "أسمعك...",
      today: "اليوم",
      yesterday: "أمس",
      other: "English",
      newChat: "تبدأ محادثة جديدة؟ راح تنمسح المحادثة من هذا الجهاز.",
      failed: "ما قدرنا نرسل. حاول مرة ثانية.",
      introTitle: function (s) { return "تواصل مع " + s; },
      introText: "هذي صفحة تجربة المحادثة على الويب. نفس المساعد اللي يرد على الواتساب.",
      introList: ["أسعار ومخزون وصور مباشرة من أودو", "عربي وإنجليزي، والرد بلغتك", "عروض، مناطق توصيل وطلبات حقيقية", "موظف يستلم المحادثة وقت الحاجة"],
      introFoot: "جربها بالإنجليزي بعد: اضغط زر اللغة أعلى المحادثة."
    }
  };

  var $ = function (id) { return document.getElementById(id); };
  var el = {
    list: $("list"), scroll: $("scroll"), typing: $("typing"), input: $("input"), form: $("form"), send: $("sendBtn"),
    welcome: $("welcome"), chips: $("chips"), status: $("status"), dot: $("dot"), offline: $("offline"),
    lang: $("langBtn"), newBtn: $("newBtn"), file: $("file"), attach: $("attachBtn"), loc: $("locBtn"), mic: $("micBtn"),
    preview: $("preview"), previewImg: $("previewImg"), previewText: $("previewText"), previewClose: $("previewClose"),
    name: $("storeName"), avatar: $("avatar")
  };

  var config = { storeName: "Store", logoUrl: null, primaryColor: "#7B3FF2", languages: ["en", "ar"], voiceNotes: false };
  var lang = params.get("lang") || localStorage.getItem(LANG_KEY) || ((navigator.language || "en").toLowerCase().indexOf("ar") === 0 ? "ar" : "en");
  if (lang !== "ar") lang = "en";
  var seen = {};
  var lastDay = "";
  var pendingImage = null;
  var socket = null;
  var typingTimer = null;

  if (embed) document.body.classList.add("embed");

  function t(key) { return T[lang][key]; }

  function applyLang() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    el.input.placeholder = t("placeholder");
    el.status.textContent = socket && socket.connected ? t("online") : t("reconnecting");
    el.lang.textContent = t("other");
    el.lang.hidden = config.languages.length < 2;
    $("welcomeTitle").textContent = t("welcomeTitle");
    $("welcomeText").textContent = t("welcomeText");
    $("introTitle").textContent = t("introTitle")(config.storeName);
    $("introText").textContent = t("introText");
    $("introFoot").textContent = t("introFoot");
    $("introList").innerHTML = "";
    t("introList").forEach(function (line) {
      var li = document.createElement("li");
      li.textContent = line;
      $("introList").appendChild(li);
    });
    el.chips.innerHTML = "";
    t("chips").forEach(function (text) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.textContent = text;
      b.onclick = function () { sendText(text); };
      el.chips.appendChild(b);
    });
    el.offline.textContent = t("offline");
    document.title = config.storeName;
  }

  function applyBrand() {
    el.name.textContent = config.storeName;
    if (/^#[0-9a-f]{6}$/i.test(config.primaryColor || "")) document.documentElement.style.setProperty("--brand", config.primaryColor);
    if (config.logoUrl) {
      el.avatar.style.backgroundImage = "url('" + String(config.logoUrl).replace(/'/g, "%27") + "')";
      el.avatar.textContent = "";
    } else {
      el.avatar.textContent = (config.storeName || "S").trim().charAt(0).toUpperCase();
    }
    setupMic();
  }

  /* ---------- Rendering ---------- */

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  }

  /** Escapes first, then turns links and *bold* into markup. */
  function rich(text) {
    return esc(text)
      .replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)\]])/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>')
      .replace(/(^|[\s(])\*([^*\n]+)\*(?=$|[\s.,!?)،؟])/g, "$1<strong>$2</strong>");
  }

  function clock(iso) {
    return new Date(iso).toLocaleTimeString(lang === "ar" ? "ar-OM-u-nu-latn" : "en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  }

  function dayLabel(iso) {
    var d = new Date(iso);
    var today = new Date();
    var key = d.toDateString();
    if (key === today.toDateString()) return t("today");
    var y = new Date(today.getTime() - 86400000);
    if (key === y.toDateString()) return t("yesterday");
    return d.toLocaleDateString(lang === "ar" ? "ar-OM-u-nu-latn" : "en-GB", { day: "numeric", month: "long" });
  }

  function atBottom() {
    return el.scroll.scrollHeight - el.scroll.scrollTop - el.scroll.clientHeight < 140;
  }

  function toBottom(force) {
    if (force || atBottom()) requestAnimationFrame(function () { el.scroll.scrollTop = el.scroll.scrollHeight; });
  }

  function add(m, opts) {
    if (m.id && seen[m.id]) return;
    if (m.id) seen[m.id] = true;
    el.welcome.hidden = true;
    var stick = (opts && opts.force) || atBottom();

    var day = new Date(m.createdAt).toDateString();
    if (day !== lastDay) {
      lastDay = day;
      var sep = document.createElement("div");
      sep.className = "day";
      sep.textContent = dayLabel(m.createdAt);
      el.list.appendChild(sep);
    }

    var mine = m.sender === "customer";

    // Product cards that arrive together sit side by side in one rail.
    if (m.type === "product" && m.product && !mine) {
      var last = el.list.lastElementChild;
      var row = last && last.classList.contains("row") ? last : null;
      if (!row) {
        row = document.createElement("div");
        row.className = "row";
        row.innerHTML = '<div class="rail"></div><div class="meta">' + esc(clock(m.createdAt)) + "</div>";
        el.list.appendChild(row);
      }
      var p0 = m.product;
      var name0 = lang === "ar" && p0.nameAr ? p0.nameAr : p0.name;
      var card = document.createElement("div");
      card.className = "card";
      card.innerHTML = (p0.imageUrl ? '<img src="' + esc(p0.imageUrl) + '" alt="' + esc(name0) + '" loading="lazy" />' : "") +
        '<div class="card-body"><div class="card-name">' + esc(name0) + '</div><div class="card-price">' + esc((m.text || "").split("\n")[1] || "") + "</div>" +
        '<div class="card-actions"><button type="button" data-take="' + esc(name0) + '">' + esc(t("want")) + "</button>" +
        (p0.url ? '<a href="' + esc(p0.url) + '" target="_blank" rel="noopener noreferrer">' + esc(t("view")) + "</a>" : "") + "</div></div>";
      row.firstChild.appendChild(card);
      toBottom(stick);
      return;
    }

    var wrap = document.createElement("div");
    wrap.className = "msg " + (mine ? "me" : "them");
    var html = "";
    if (m.sender === "staff") html += '<div class="who">' + esc(t("team")) + "</div>";

    if (m.type === "product" && m.product) {
      var p = m.product;
      var name = lang === "ar" && p.nameAr ? p.nameAr : p.name;
      var price = (m.text || "").split("\n")[1] || "";
      html += '<div class="card">' +
        (p.imageUrl ? '<img src="' + esc(p.imageUrl) + '" alt="' + esc(name) + '" loading="lazy" />' : "") +
        '<div class="card-body"><div class="card-name">' + esc(name) + '</div><div class="card-price">' + esc(price) + "</div>" +
        '<div class="card-actions">' + (mine ? "" : '<button type="button" data-take="' + esc(name) + '">' + esc(t("want")) + "</button>") +
        (p.url ? '<a href="' + esc(p.url) + '" target="_blank" rel="noopener noreferrer">' + esc(t("view")) + "</a>" : "") +
        "</div></div></div>";
    } else if (m.type === "image") {
      if (m.mediaUrl) html += '<img class="photo" src="' + esc(m.mediaUrl) + '" alt="" loading="lazy" />';
      if (m.text) html += '<div class="bubble">' + rich(m.text) + "</div>";
    } else if (m.type === "audio") {
      html += '<div class="bubble voice">' + (m.mediaUrl ? '<audio controls preload="none" src="' + esc(m.mediaUrl) + '"></audio>' : "") + "</div>";
    } else if (m.type === "location") {
      html += '<div class="bubble">' + esc(t("location")) + (m.text ? ": " + esc(m.text) : "") + "</div>";
    } else {
      html += '<div class="bubble">' + rich(m.text || "") + "</div>";
    }
    html += '<div class="meta">' + esc(clock(m.createdAt)) + "</div>";
    wrap.innerHTML = html;
    el.list.appendChild(wrap);
    var img = wrap.querySelector("img");
    if (img) img.addEventListener("load", function () { toBottom(stick); });
    toBottom(stick);
  }

  function showTyping(on) {
    el.typing.hidden = !on;
    clearTimeout(typingTimer);
    if (on) {
      typingTimer = setTimeout(function () { el.typing.hidden = true; }, 20000);
      toBottom(false);
    }
  }

  function notice(text) {
    add({ id: "local-" + Date.now(), sender: "system", type: "text", text: text, createdAt: new Date().toISOString() }, { force: true });
  }

  /* ---------- Sending ---------- */

  function emit(event, payload) {
    payload.lang = lang;
    socket.timeout(15000).emit(event, payload, function (err, res) {
      if (err || !res || !res.ok) {
        if (res && res.error === "too_fast") return setTimeout(function () { emit(event, payload); }, 400);
        notice(t("failed"));
      }
    });
  }

  function local(type, text, mediaUrl) {
    add({ id: "me-" + Date.now() + Math.random(), sender: "customer", type: type, text: text, mediaUrl: mediaUrl || null, createdAt: new Date().toISOString() }, { force: true });
  }

  function sendText(text) {
    text = String(text || "").trim();
    if (!text || !socket) return;
    local("text", text);
    emit("text", { text: text });
  }

  function submit() {
    var text = el.input.value.trim();
    if (pendingImage) {
      local("image", text, pendingImage);
      emit("image", { dataUrl: pendingImage, caption: text });
      clearPreview();
    } else if (text) {
      sendText(text);
    } else {
      return;
    }
    el.input.value = "";
    grow();
    el.input.focus();
  }

  function grow() {
    el.input.style.height = "auto";
    el.input.style.height = Math.min(el.input.scrollHeight, 120) + "px";
  }

  function clearPreview() {
    pendingImage = null;
    el.preview.hidden = true;
    el.file.value = "";
  }

  /** Photos are scaled down in the browser so uploads stay small on mobile data. */
  function loadImage(file) {
    var reader = new FileReader();
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        var max = 1280;
        var scale = Math.min(1, max / Math.max(img.width, img.height));
        var canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        var data = canvas.toDataURL("image/jpeg", 0.85);
        if (data.length > 6500000) return notice(t("photoTooBig"));
        pendingImage = data;
        el.previewImg.src = data;
        el.previewText.textContent = t("photo");
        el.preview.hidden = false;
        el.input.focus();
      };
      img.onerror = function () { notice(t("failed")); };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  /* ---------- Voice: real voice notes when the server can transcribe, browser dictation otherwise ---------- */

  var recorder = null;
  var recognition = null;

  function setupMic() {
    var Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
    var canRecord = navigator.mediaDevices && window.MediaRecorder;
    if (config.voiceNotes && canRecord) {
      el.mic.hidden = false;
      el.mic.onclick = toggleRecording;
    } else if (Speech) {
      el.mic.hidden = false;
      el.mic.onclick = function () { toggleDictation(Speech); };
    } else {
      el.mic.hidden = true;
    }
  }

  function toggleRecording() {
    if (recorder) return recorder.stop();
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      var chunks = [];
      recorder = new MediaRecorder(stream);
      recorder.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
      recorder.onstop = function () {
        stream.getTracks().forEach(function (tr) { tr.stop(); });
        el.mic.classList.remove("rec");
        var type = (recorder.mimeType || "audio/webm").split(";")[0];
        recorder = null;
        var blob = new Blob(chunks, { type: type });
        if (blob.size < 800) return;
        var reader = new FileReader();
        reader.onload = function () {
          var dataUrl = String(reader.result).replace(/^data:[^;,]+(;codecs=[^;,]+)?/, "data:" + type);
          local("audio", null, URL.createObjectURL(blob));
          emit("audio", { dataUrl: dataUrl });
        };
        reader.readAsDataURL(blob);
      };
      recorder.start();
      el.mic.classList.add("rec");
      setTimeout(function () { if (recorder) recorder.stop(); }, 60000);
    }).catch(function () { notice(t("failed")); });
  }

  function toggleDictation(Speech) {
    if (recognition) return recognition.stop();
    recognition = new Speech();
    recognition.lang = lang === "ar" ? "ar-SA" : "en-US";
    recognition.interimResults = true;
    var base = el.input.value;
    el.input.placeholder = t("listening");
    el.mic.classList.add("rec");
    recognition.onresult = function (e) {
      var text = "";
      for (var i = 0; i < e.results.length; i++) text += e.results[i][0].transcript;
      el.input.value = (base ? base + " " : "") + text;
      grow();
    };
    recognition.onend = function () {
      recognition = null;
      el.mic.classList.remove("rec");
      el.input.placeholder = t("placeholder");
      if (el.input.value.trim()) submit();
    };
    recognition.onerror = function () { /* onend follows */ };
    recognition.start();
  }

  /* ---------- Events ---------- */

  el.form.addEventListener("submit", function (e) { e.preventDefault(); submit(); });
  el.input.addEventListener("input", grow);
  el.input.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(); }
  });
  el.attach.addEventListener("click", function () { el.file.click(); });
  el.file.addEventListener("change", function () { if (el.file.files[0]) loadImage(el.file.files[0]); });
  el.previewClose.addEventListener("click", clearPreview);
  el.list.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-take]");
    if (btn) sendText(t("take")(btn.getAttribute("data-take")));
  });
  el.loc.addEventListener("click", function () {
    if (!navigator.geolocation) return notice(t("noLocation"));
    navigator.geolocation.getCurrentPosition(function (pos) {
      var lat = pos.coords.latitude, lng = pos.coords.longitude;
      local("location", lat.toFixed(4) + ", " + lng.toFixed(4));
      emit("location", { lat: lat, lng: lng });
    }, function () { notice(t("noLocation")); }, { timeout: 8000 });
  });
  el.lang.addEventListener("click", function () {
    lang = lang === "ar" ? "en" : "ar";
    localStorage.setItem(LANG_KEY, lang);
    applyLang();
  });
  el.newBtn.addEventListener("click", function () {
    if (!confirm(t("newChat"))) return;
    if (fixedSession) {
      params.delete("session");
      fixedSession = null;
      history.replaceState(null, "", location.pathname + (params.toString() ? "?" + params.toString() : ""));
    }
    localStorage.removeItem(STORE_KEY);
    location.reload();
  });

  /* ---------- Start ---------- */

  function connect() {
    var sessionId = fixedSession || localStorage.getItem(STORE_KEY) || undefined;
    socket = io("/webchat", { auth: { sessionId: sessionId, lang: lang }, transports: ["websocket", "polling"] });
    socket.on("session", function (s) { if (!fixedSession) localStorage.setItem(STORE_KEY, s.sessionId); });
    socket.on("history", function (items) {
      items.forEach(function (m) { add(m, { force: true, history: true }); });
      toBottom(true);
    });
    socket.on("message", function (m) {
      showTyping(false);
      if (m.sender === "customer") return;
      add(m);
    });
    socket.on("typing", function (s) { showTyping(Boolean(s && s.on)); });
    socket.on("connect", function () {
      el.dot.classList.remove("off");
      el.status.textContent = t("online");
      el.offline.hidden = true;
      el.send.disabled = false;
    });
    socket.on("disconnect", function () {
      el.dot.classList.add("off");
      el.status.textContent = t("reconnecting");
      el.offline.hidden = false;
      showTyping(false);
    });
  }

  applyLang();
  applyBrand();
  fetch("/public/config").then(function (r) { return r.json(); }).then(function (c) {
    config = c;
    if (config.languages.indexOf(lang) === -1) lang = config.languages[0] || "en";
    applyBrand();
    applyLang();
  }).catch(function () { /* defaults stay */ });
  connect();
  if (!embed && window.matchMedia("(min-width: 861px)").matches) el.input.focus();
})();
