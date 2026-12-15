/**
 * CLAROS DESIGN – Hlavní skript portfolia, bezpečného nahrávání obrázků a poptávkového formuláře
 * Čistý JavaScript bez externích knihoven pro okamžité načítání a nejvyšší bezpečnost.
 */

/* ==========================================================================
   1. KONFIGURACE KONTAKTNÍHO FORMULÁŘE (ZDE NAPOJÍTE ODESÍLÁNÍ NA VÁŠ E-MAIL)
   ==========================================================================
   Možnosti `mode`:
   - 'custom'    : Doporučeno pro vlastní hosting s PHP (využívá přiložený soubor send.php
                   včetně podpory bezpečného přiložení obrázku, CSRF ochrany a limitu požadavků)
   - 'web3forms' : Formulářová služba zdarma (klíč z https://web3forms.com; přílohy vyžadují placený tarif)
   - 'formspree' : Formulářová služba zdarma (URL z https://formspree.io; přílohy vyžadují placený tarif)
   - 'demo'      : Lokální náhledový režim (ověřuje formulář i obrázek v prohlížeči)
*/
const FORM_CONFIG = {
  mode: 'demo',
  companyEmail: 'claros.design@seznam.cz',
  web3formsKey: '',
  formspreeUrl: '',
  customEndpoint: 'send.php'
};

const DEFAULT_TOPIC = 'Laserové gravírování';

const SECURITY_LIMITS = {
  MAX_NAME: 100,
  MAX_EMAIL: 120,
  MIN_MESSAGE: 10,
  MAX_MESSAGE: 2000,
  MAX_FILE_BYTES: 5 * 1024 * 1024,
  MAX_IMAGE_DIM: 6000,
  MAX_IMAGE_PIXELS: 25000000,
  EXPORT_MAX_EDGE: 2000,
  MIN_FILL_MS: 2500,
  COOLDOWN_MS: 30000
};

const ALLOWED_TOPICS = new Set([
  'Laserové gravírování',
  'Samolepky a řezaná grafika',
  'Grafika a logo',
  'Vizitky a tiskoviny',
  'Osobní dárky'
]);

const PLACEHOLDER_PIXEL =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

/* ==========================================================================
   2. DATA PORTFOLIA (REÁLNÉ PŘÍSPĚVKY Z INSTAGRAMU @claros.design)
   ==========================================================================
   Kategorie: 'gravirovani' | 'grafika'
*/
const PORTFOLIO_ITEMS = [
  {
    id: 'podekovani-uciteli',
    category: 'gravirovani',
    categoryLabel: 'Gravírování a dárky',
    topic: 'Osobní dárky',
    title: 'Dřevěná plaketa – poděkování učiteli',
    subtitle: 'Vrstvený výřez pera s kalamářem · Gravírované věnování',
    description:
      'Stojací dřevěná plaketa s prostorově vrstveným výřezem pera s kalamářem a laserem gravírovaným poděkováním. Text i detaily lze upravit přesně na míru pro učitele, lektory nebo osobní příležitosti.',
    material: 'Kvalitní překližka / dřevo',
    technique: 'Laserový výřez a gravírování',
    image: 'assets/portfolio/ig-podekovani-uciteli.jpg',
    alt: 'Dřevěná gravírovaná plaketa s výřezem pera a poděkováním pro učitele od Claros Design',
    instagramUrl: 'https://www.instagram.com/claros.design/p/DbEM9atx8Jz/'
  },
  {
    id: 'strom-rodiny',
    category: 'gravirovani',
    categoryLabel: 'Gravírování a dárky',
    topic: 'Osobní dárky',
    title: 'Rodinný strom života se jmény',
    subtitle: 'Prořezávaný dřevěný dekor · Jména na přání',
    description:
      'Kruhový dřevěný rodinný strom s nápisem a srdíčky nesoucími jména členů rodiny. Každý kus vzniká na zakázku podle počtu a znění jmen jako trvalá vzpomínka nebo osobní dar.',
    material: 'Dřevo / březová překližka',
    technique: 'Jemný laserový výřez a gravura',
    image: 'assets/portfolio/ig-strom-rodiny.jpg',
    alt: 'Laserem vyřezávaný dřevěný strom života se jmény v srdíčkách od Claros Design',
    instagramUrl: 'https://www.instagram.com/claros.design/p/Da6ITZFRrEW/'
  },
  {
    id: 'gravirovane-prkenko',
    category: 'gravirovani',
    categoryLabel: 'Gravírování a dárky',
    topic: 'Laserové gravírování',
    title: 'Gravírované kuchyňské prkénko',
    subtitle: 'Personalizovaný nápis a motiv · Dárek do domácnosti',
    description:
      'Masivní dřevěné prkénko s jemným laserovým gravírováním vlastního nápisu, věnování nebo symbolu. Hodí se ke kolaudaci, svatbě, výročí i jako stylový doplněk kuchyně.',
    material: 'Přírodní masivní dřevo',
    technique: 'Laserové gravírování',
    image: 'assets/portfolio/ig-prkenko.jpg',
    alt: 'Laserem gravírované dřevěné prkénko s nápisem Naše Kuchyň je Srdcem našeho Domova',
    instagramUrl: 'https://www.instagram.com/claros.design/p/Da5I-YatrEB/'
  },
  {
    id: 'navrh-loga',
    category: 'grafika',
    categoryLabel: 'Grafika a tiskoviny',
    topic: 'Grafika a logo',
    title: 'Návrh originálního loga ve vektorech',
    subtitle: 'Od skici k čisté značce · Vektorové křivky',
    description:
      'Autorský návrh loga s důrazem na čitelnost, nadčasovost a čisté vektorové zpracování, které dobře funguje na vizitkách, samolepkách, webu i při laserovém gravírování.',
    material: 'Digitální vektorový návrh',
    technique: 'Typografie a ilustrace',
    image: 'assets/portfolio/ig-navrh-loga.jpg',
    alt: 'Ukázka tvorby loga Claros Design v grafickém programu na notebooku',
    instagramUrl: 'https://www.instagram.com/claros.design/p/DbjW5kCuFEH/'
  },
  {
    id: 'vizitky-claros',
    category: 'grafika',
    categoryLabel: 'Grafika a tiskoviny',
    topic: 'Vizitky a tiskoviny',
    title: 'Návrh a příprava vizitek k tisku',
    subtitle: 'Oboustranný design · QR kód a čistá typografie',
    description:
      'Profesionální grafický návrh oboustranných vizitek včetně přípravy tiskových dat a přehledného uspořádání kontaktů či QR kódu, aby vizitka zanechala spolehlivý první dojem.',
    material: 'Kvalitní tiskový papír',
    technique: 'Grafický návrh a příprava pro tisk',
    image: 'assets/portfolio/ig-vizitky.jpg',
    alt: 'Ukázka oboustranných mramorových vizitek Claros Design s QR kódem',
    instagramUrl: 'https://www.instagram.com/claros.design/p/DbjTbxYxScO/'
  },
  {
    id: 'prezentace-tvorby',
    category: 'grafika',
    categoryLabel: 'Grafika a tiskoviny',
    topic: 'Samolepky a řezaná grafika',
    title: 'Grafika, samolepky a zakázková výroba',
    subtitle: 'Od návrhu na obrazovce po laserovou dílnu',
    description:
      'Spojení digitální grafiky a precizní laserové výroby v jednom ateliéru. Navrhnu motiv, připravím tiskoviny, samolepky i řezanou grafiku a přenesu jej na vybraný materiál.',
    material: 'Papír, fólie, dřevo i další povrchy',
    technique: 'Grafika, tisk, řezání a gravírování',
    image: 'assets/portfolio/ig-prezentace-tvorby.jpg',
    alt: 'Úvodní prezentace tvorby ateliéru Claros Design s ukázkou vybavení',
    instagramUrl: 'https://www.instagram.com/claros.design/p/Da5HnYrN39G/'
  }
];

/* ==========================================================================
   3. INICIALIZACE PO NAČTENÍ STRÁNKY
   ========================================================================== */
document.addEventListener('DOMContentLoaded', () => {
  initMobileNav();
  initPortfolio();
  initServiceLinks();
  initContactSection();
  initLegalAnchors();
});

/* --- Mobilní menu --- */
function initMobileNav() {
  const toggleBtn = document.getElementById('menu-toggle');
  const mobileNav = document.getElementById('mobile-nav');
  if (!toggleBtn || !mobileNav) return;

  const setOpen = (open) => {
    mobileNav.classList.toggle('is-open', open);
    toggleBtn.setAttribute('aria-expanded', String(open));
    toggleBtn.setAttribute('aria-label', open ? 'Zavřít navigaci' : 'Otevřít navigaci');
    document.body.classList.toggle('is-scroll-locked', open);
  };

  toggleBtn.addEventListener('click', () => {
    setOpen(!mobileNav.classList.contains('is-open'));
  });

  mobileNav.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => setOpen(false));
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && mobileNav.classList.contains('is-open')) {
      setOpen(false);
    }
  });
}

/* --- Portfolio, filtrování a modální náhled --- */
function initPortfolio() {
  const grid = document.getElementById('portfolio-grid');
  const filterBtns = document.querySelectorAll('.filter-btn');
  const lightbox = document.getElementById('lightbox');
  if (!grid || !lightbox) return;

  const lbImg = document.getElementById('lb-image');
  const lbCategory = document.getElementById('lb-category');
  const lbTitle = document.getElementById('lb-title');
  const lbDesc = document.getElementById('lb-desc');
  const lbMat = document.getElementById('lb-material');
  const lbTech = document.getElementById('lb-technique');
  const lbIgLink = document.getElementById('lb-ig-link');
  const lbClose = document.getElementById('lb-close');
  const lbPrev = document.getElementById('lb-prev');
  const lbNext = document.getElementById('lb-next');
  const lbInquire = document.getElementById('lb-inquire');

  let activeItems = [...PORTFOLIO_ITEMS];
  let currentIndex = 0;
  let lastFocused = null;

  function renderGrid(filter = 'all') {
    activeItems =
      filter === 'all'
        ? [...PORTFOLIO_ITEMS]
        : PORTFOLIO_ITEMS.filter((item) => item.category === filter);

    const frag = document.createDocumentFragment();

    activeItems.forEach((item, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'work-card';
      btn.setAttribute('aria-label', `Zobrazit detail: ${item.title}`);

      btn.innerHTML = `
        <div class="work-card__media">
          <img src="${item.image}" alt="${escapeHtml(item.alt)}" width="900" height="900" loading="lazy" decoding="async">
        </div>
        <div class="work-card__body">
          <div class="work-card__category">${escapeHtml(item.categoryLabel)}</div>
          <div class="work-card__title">${escapeHtml(item.title)}</div>
          <div class="work-card__meta">${escapeHtml(item.subtitle)}</div>
        </div>
      `;

      btn.addEventListener('click', () => openLightbox(idx, btn));
      frag.appendChild(btn);
    });

    grid.innerHTML = '';
    grid.appendChild(frag);
  }

  function updateLightboxContent() {
    const item = activeItems[currentIndex];
    if (!item) return;

    lbImg.src = item.image;
    lbImg.alt = item.alt;
    lbCategory.textContent = item.categoryLabel;
    lbTitle.textContent = item.title;
    lbDesc.textContent = item.description;
    lbMat.textContent = item.material;
    lbTech.textContent = item.technique;

    if (lbIgLink) {
      lbIgLink.href = item.instagramUrl || 'https://www.instagram.com/claros.design/';
    }

    const showArrows = activeItems.length > 1;
    lbPrev.classList.toggle('is-hidden', !showArrows);
    lbNext.classList.toggle('is-hidden', !showArrows);
  }

  function openLightbox(index, triggerEl) {
    currentIndex = index;
    lastFocused = triggerEl || document.activeElement;
    updateLightboxContent();
    lightbox.classList.remove('is-hidden');
    document.body.classList.add('is-scroll-locked');
    lbClose.focus();
  }

  function closeLightbox() {
    lightbox.classList.add('is-hidden');
    document.body.classList.remove('is-scroll-locked');
    if (lastFocused && typeof lastFocused.focus === 'function') {
      lastFocused.focus();
    }
  }

  function stepLightbox(delta) {
    if (activeItems.length <= 1) return;
    currentIndex = (currentIndex + delta + activeItems.length) % activeItems.length;
    updateLightboxContent();
  }

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      filterBtns.forEach((b) => {
        b.classList.remove('is-active');
        b.setAttribute('aria-pressed', 'false');
      });
      btn.classList.add('is-active');
      btn.setAttribute('aria-pressed', 'true');
      renderGrid(btn.dataset.filter);
    });
  });

  lbClose.addEventListener('click', closeLightbox);
  lbPrev.addEventListener('click', () => stepLightbox(-1));
  lbNext.addEventListener('click', () => stepLightbox(1));

  lightbox.addEventListener('click', (e) => {
    if (e.target === lightbox) closeLightbox();
  });

  document.addEventListener('keydown', (e) => {
    if (lightbox.classList.contains('is-hidden')) return;
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') stepLightbox(-1);
    if (e.key === 'ArrowRight') stepLightbox(1);
  });

  lbInquire.addEventListener('click', () => {
    const item = activeItems[currentIndex];
    closeLightbox();
    if (item) {
      prefillContact(
        item.topic,
        `Dobrý den, zaujala mě ukázka „${item.title}“ z vašeho portfolia. Měl(a) bych zájem o podobnou zakázku:\n- Představa / rozměry: \n- Počet kusů: `
      );
    }
  });

  renderGrid('all');
}

/* --- Odkazy ze sekce Služby rovnou do formuláře --- */
function initServiceLinks() {
  document.querySelectorAll('[data-prefill-topic]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      prefillContact(el.dataset.prefillTopic);
    });
  });
}

/* --- Otevření konkrétního článku obchodních podmínek z odkazu --- */
function initLegalAnchors() {
  document.querySelectorAll('[data-open-legal]').forEach((link) => {
    link.addEventListener('click', () => {
      const targetId = link.dataset.openLegal;
      const detailsEl = document.getElementById(targetId);
      if (detailsEl && detailsEl.tagName === 'DETAILS') {
        detailsEl.open = true;
      }
    });
  });
}

/* --- Výběr oblasti poptávky ve formuláři --- */
function selectTopic(topicName) {
  if (!ALLOWED_TOPICS.has(topicName)) return;

  const topicInput = document.getElementById('field-topic');
  if (topicInput) {
    topicInput.value = topicName;
  }

  document.querySelectorAll('.topic-pill').forEach((pill) => {
    const match = pill.dataset.topic === topicName;
    pill.classList.toggle('is-selected', match);
    pill.setAttribute('aria-pressed', String(match));
  });
}

/* --- Aktualizace počítadla znaků zprávy --- */
function updateMessageCounter() {
  const msgInput = document.getElementById('field-message');
  const counterEl = document.getElementById('message-counter');
  if (!msgInput || !counterEl) return;
  counterEl.textContent = `${msgInput.value.length} / ${SECURITY_LIMITS.MAX_MESSAGE}`;
}

/* --- Předvyplnění poptávkového formuláře --- */
function prefillContact(topic, messageText) {
  const msgInput = document.getElementById('field-message');
  const contactSection = document.getElementById('kontakt');

  if (topic) {
    selectTopic(topic);
  }

  if (messageText && msgInput && (!msgInput.value.trim() || msgInput.dataset.autofilled === 'true')) {
    msgInput.value = messageText.slice(0, SECURITY_LIMITS.MAX_MESSAGE);
    msgInput.dataset.autofilled = 'true';
    updateMessageCounter();
  }

  if (contactSection) {
    contactSection.scrollIntoView({ behavior: 'smooth' });
    setTimeout(() => {
      const nameInput = document.getElementById('field-name');
      if (nameInput) nameInput.focus({ preventScroll: true });
    }, 450);
  }
}

/* ==========================================================================
   4. KONTAKTNÍ FORMULÁŘ, BEZPEČNÉ NAHRÁNÍ OBRÁZKU A OCHRANA PROTI ÚTOKŮM
   ========================================================================== */
function initContactSection() {
  const copyBtn = document.getElementById('copy-email-btn');
  const emailDisplay = document.getElementById('company-email-display');

  if (emailDisplay) {
    emailDisplay.textContent = FORM_CONFIG.companyEmail;
  }

  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(FORM_CONFIG.companyEmail);
      } catch {
        const tmp = document.createElement('textarea');
        tmp.value = FORM_CONFIG.companyEmail;
        tmp.className = 'clipboard-proxy';
        document.body.appendChild(tmp);
        tmp.select();
        document.execCommand('copy');
        document.body.removeChild(tmp);
      }
      const prevText = copyBtn.textContent;
      copyBtn.textContent = 'Zkopírováno';
      setTimeout(() => {
        copyBtn.textContent = prevText;
      }, 2000);
    });
  }

  const topicPills = document.querySelectorAll('.topic-pill');
  topicPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      selectTopic(pill.dataset.topic);
    });
  });

  const form = document.getElementById('inquiry-form');
  const errorBox = document.getElementById('form-error');
  const submitBtn = document.getElementById('form-submit-btn');
  const successBox = document.getElementById('form-success');
  const successText = document.getElementById('form-success-text');
  const mailtoBtn = document.getElementById('form-mailto-fallback');
  const resetBtn = document.getElementById('form-reset-btn');
  const topicHidden = document.getElementById('field-topic');
  const msgField = document.getElementById('field-message');

  // Prvky pro nahrání obrázku
  const dropzone = document.getElementById('upload-dropzone');
  const fileInput = document.getElementById('field-file');
  const previewBox = document.getElementById('upload-preview');
  const previewThumb = document.getElementById('upload-thumb');
  const previewFilename = document.getElementById('upload-filename');
  const previewMeta = document.getElementById('upload-meta');
  const removeFileBtn = document.getElementById('upload-remove');

  if (!form) return;

  let formLoadedAt = Date.now();
  let isSubmitting = false;
  let selectedAttachment = null;
  let currentPreviewUrl = null;

  if (msgField) {
    updateMessageCounter();
    msgField.addEventListener('input', () => {
      msgField.dataset.autofilled = 'false';
      updateMessageCounter();
    });
  }

  function clearAttachment() {
    selectedAttachment = null;
    if (currentPreviewUrl) {
      URL.revokeObjectURL(currentPreviewUrl);
      currentPreviewUrl = null;
    }
    if (previewThumb) previewThumb.src = PLACEHOLDER_PIXEL;
    if (previewFilename) previewFilename.textContent = '';
    if (previewMeta) previewMeta.textContent = '';
    if (previewBox) previewBox.classList.add('is-hidden');
    if (fileInput) fileInput.value = '';
  }

  async function handleSelectedFile(file) {
    if (!file) return;
    hideError();

    try {
      const sanitized = await validateAndSanitizeImage(file);
      clearAttachment();
      selectedAttachment = sanitized.file;
      currentPreviewUrl = URL.createObjectURL(sanitized.file);

      if (previewThumb) previewThumb.src = currentPreviewUrl;
      if (previewFilename) previewFilename.textContent = sanitized.originalName;
      if (previewMeta) {
        previewMeta.textContent = `${sanitized.width} × ${sanitized.height} px · ${formatBytes(sanitized.file.size)} · Ověřeno`;
      }
      if (previewBox) previewBox.classList.remove('is-hidden');
    } catch (err) {
      clearAttachment();
      showError(err.message || 'Vybraný obrázek se nepodařilo bezpečně zpracovat.');
    }
  }

  if (fileInput) {
    fileInput.addEventListener('change', () => {
      const file = fileInput.files && fileInput.files[0];
      if (file) {
        handleSelectedFile(file);
      }
    });
  }

  if (dropzone) {
    ['dragenter', 'dragover'].forEach((evt) => {
      dropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        dropzone.classList.add('is-dragover');
      });
    });

    ['dragleave', 'drop'].forEach((evt) => {
      dropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        dropzone.classList.remove('is-dragover');
      });
    });

    dropzone.addEventListener('drop', (e) => {
      const files = e.dataTransfer && e.dataTransfer.files;
      if (files && files[0]) {
        handleSelectedFile(files[0]);
      }
    });
  }

  if (removeFileBtn) {
    removeFileBtn.addEventListener('click', () => {
      clearAttachment();
      hideError();
    });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    // 1. Ochrana proti automatickým robotům (honeypot)
    const honeypot = form.querySelector('input[name="website"]');
    if (honeypot && honeypot.value.trim() !== '') {
      return;
    }

    // 2. Ochrana proti okamžitému strojovému odeslání
    const elapsedMs = Date.now() - formLoadedAt;
    if (elapsedMs < SECURITY_LIMITS.MIN_FILL_MS) {
      showError('Formulář byl odeslán příliš rychle. Zkontrolujte prosím údaje a zkuste to za chvíli.');
      return;
    }

    // 3. Ochrana proti opakovanému zahlcení (cooldown 30 s)
    try {
      const lastSubmit = Number(sessionStorage.getItem('claros_last_submit') || '0');
      if (lastSubmit > 0 && Date.now() - lastSubmit < SECURITY_LIMITS.COOLDOWN_MS) {
        const waitSec = Math.ceil((SECURITY_LIMITS.COOLDOWN_MS - (Date.now() - lastSubmit)) / 1000);
        showError(`Počkejte prosím ještě ${waitSec} s před odesláním další poptávky.`);
        return;
      }
    } catch {
      // sessionStorage může být v přísném režimu prohlížeče nedostupný
    }

    const name = document.getElementById('field-name').value.trim();
    const email = document.getElementById('field-email').value.trim();
    const message = msgField ? msgField.value.trim() : '';
    const topic = topicHidden ? topicHidden.value : DEFAULT_TOPIC;

    // 4. Kontrola povinných polí, délek a povolených hodnot
    if (!name || !email || !message) {
      showError('Prosím vyplňte vaše jméno, e-mail a krátký popis zakázky.');
      return;
    }

    if (!ALLOWED_TOPICS.has(topic)) {
      showError('Vybraná oblast poptávky není platná.');
      return;
    }

    if (hasControlChars(name) || hasControlChars(email) || hasControlChars(topic)) {
      showError('Pole obsahují nepovolené řídicí znaky.');
      return;
    }

    if (name.length > SECURITY_LIMITS.MAX_NAME) {
      showError(`Jméno může mít nejvýše ${SECURITY_LIMITS.MAX_NAME} znaků.`);
      return;
    }

    if (email.length > SECURITY_LIMITS.MAX_EMAIL || !isValidEmail(email)) {
      showError('Zadejte prosím platnou e-mailovou adresu, abych vám mohla odpovědět.');
      return;
    }

    if (message.length < SECURITY_LIMITS.MIN_MESSAGE) {
      showError(`Popis zakázky by měl mít alespoň ${SECURITY_LIMITS.MIN_MESSAGE} znaků.`);
      return;
    }

    if (message.length > SECURITY_LIMITS.MAX_MESSAGE) {
      showError(`Zpráva může mít nejvýše ${SECURITY_LIMITS.MAX_MESSAGE} znaků.`);
      return;
    }

    hideError();
    isSubmitting = true;
    setSubmitting(true);

    try {
      const result = await sendInquiry({
        name,
        email,
        topic,
        message,
        elapsedMs,
        attachment: selectedAttachment
      });

      try {
        sessionStorage.setItem('claros_last_submit', String(Date.now()));
      } catch {
        // Ignorovat při blokovaném úložišti
      }

      form.classList.add('is-hidden');
      successBox.classList.remove('is-hidden');

      if (result.demo) {
        const attachmentNote = selectedAttachment
          ? ' Přiložený obrázek prošel bezpečnostní kontrolou a odstraněním metadat (přímé odeslání příloh se aktivuje po nahrání na webhosting se souborem send.php).'
          : '';
        successText.textContent =
          `Poptávka je připravena v náhledovém režimu (formulář zatím není napojený na e-mailový server).${attachmentNote} Pro okamžité vyzkoušení ji můžete otevřít ve svém e-mailovém klientu.`;

        const subject = encodeURIComponent(`Poptávka Claros Design: ${topic}`);
        const body = encodeURIComponent(
          `Dobrý den,\n\nOblast: ${topic}\nJméno: ${name}\nKontaktní e-mail: ${email}\n\nPopis zakázky:\n${message}\n`
        );
        mailtoBtn.href = `mailto:${FORM_CONFIG.companyEmail}?subject=${subject}&body=${body}`;
        mailtoBtn.classList.remove('is-hidden');
      } else {
        const attachmentNote = selectedAttachment ? ' včetně přiloženého obrázku' : '';
        successText.textContent = `Děkuji, ${name}. Vaše poptávka (${topic})${attachmentNote} byla bezpečně odeslána na e-mail ateliéru. Ozvu se vám zpět na adresu ${email}.`;
        mailtoBtn.classList.add('is-hidden');
      }
    } catch (err) {
      showError(
        err.message ||
          `Poptávku se nepodařilo odeslat. Zkuste to prosím znovu, nebo napište přímo na ${FORM_CONFIG.companyEmail}.`
      );
    } finally {
      isSubmitting = false;
      setSubmitting(false);
    }
  });

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      form.reset();
      clearAttachment();
      selectTopic(DEFAULT_TOPIC);
      if (msgField) {
        msgField.dataset.autofilled = 'false';
      }
      updateMessageCounter();
      formLoadedAt = Date.now();
      hideError();
      successBox.classList.add('is-hidden');
      form.classList.remove('is-hidden');
    });
  }

  function showError(msg) {
    errorBox.textContent = msg;
    errorBox.classList.remove('is-hidden');
  }

  function hideError() {
    errorBox.classList.add('is-hidden');
  }

  function setSubmitting(loading) {
    submitBtn.disabled = loading;
    submitBtn.textContent = loading ? 'Ověřuji a odesílám…' : 'Odeslat poptávku';
  }
}

/* ==========================================================================
   5. BEZPEČNOSTNÍ KONTROLA A PŘEKÓDOVÁNÍ NAHRANÉHO OBRÁZKU
   ========================================================================== */
async function validateAndSanitizeImage(file) {
  if (!file || file.size <= 0) {
    throw new Error('Vybraný soubor je prázdný.');
  }

  if (file.size > SECURITY_LIMITS.MAX_FILE_BYTES) {
    throw new Error('Obrázek je příliš velký. Maximální povolená velikost je 5 MB.');
  }

  const extMatch = /\.([a-z0-9]+)$/i.exec(file.name || '');
  const ext = extMatch ? extMatch[1].toLowerCase() : '';
  const allowedExts = new Set(['jpg', 'jpeg', 'png', 'webp']);
  const allowedMimes = new Set(['image/jpeg', 'image/png', 'image/webp']);

  if (!allowedExts.has(ext) || !allowedMimes.has(file.type)) {
    throw new Error('Povoleny jsou pouze obrázky ve formátu JPG, PNG nebo WebP.');
  }

  // Ověření skutečné binární hlavičky souboru (magic bytes) proti podvržené příponě
  const headerBuffer = await file.slice(0, 12).arrayBuffer();
  const bytes = new Uint8Array(headerBuffer);
  const detectedType = detectImageSignature(bytes);

  if (!detectedType) {
    throw new Error('Soubor nemá platnou hlavičku obrázku JPG, PNG nebo WebP.');
  }

  // Dekódování do paměti + kontrola rozměrů proti tzv. pixel bombám
  const objectUrl = URL.createObjectURL(file);
  let img;
  try {
    img = await loadImageElement(objectUrl);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }

  const w = img.naturalWidth;
  const h = img.naturalHeight;

  if (
    w <= 0 ||
    h <= 0 ||
    w > SECURITY_LIMITS.MAX_IMAGE_DIM ||
    h > SECURITY_LIMITS.MAX_IMAGE_DIM ||
    w * h > SECURITY_LIMITS.MAX_IMAGE_PIXELS
  ) {
    throw new Error('Obrázek má neplatné nebo příliš velké rozměry (maximum je 6000 × 6000 px).');
  }

  // Překódování přes canvas odstraní veškerá EXIF/GPS metadata i případný vložený kód
  const scale = Math.min(1, SECURITY_LIMITS.EXPORT_MAX_EDGE / Math.max(w, h));
  const outW = Math.max(1, Math.round(w * scale));
  const outH = Math.max(1, Math.round(h * scale));

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Prohlížeč nedokázal zpracovat náhled obrázku.');
  }

  const outputMime = detectedType === 'image/png' ? 'image/png' : 'image/jpeg';
  if (outputMime === 'image/jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, outW, outH);
  }
  ctx.drawImage(img, 0, 0, outW, outH);

  const sanitizedBlob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Převod obrázku se nezdařil.'));
      },
      outputMime,
      outputMime === 'image/jpeg' ? 0.9 : undefined
    );
  });

  const safeFileName = outputMime === 'image/png' ? 'navrh-obrazek.png' : 'navrh-obrazek.jpg';
  const sanitizedFile = new File([sanitizedBlob], safeFileName, { type: outputMime });

  if (sanitizedFile.size > SECURITY_LIMITS.MAX_FILE_BYTES) {
    throw new Error('Obrázek i po zmenšení překračuje povolený limit 5 MB.');
  }

  return {
    file: sanitizedFile,
    originalName: sanitizeDisplayFilename(file.name),
    width: outW,
    height: outH
  };
}

function detectImageSignature(bytes) {
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WebP: RIFF....WEBP
  const riff = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  const webp = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
  if (riff === 'RIFF' && webp === 'WEBP') {
    return 'image/webp';
  }

  return null;
}

function loadImageElement(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Soubor není platný obrázek nebo je poškozený.'));
    img.src = url;
  });
}

function sanitizeDisplayFilename(name) {
  const cleaned = String(name || 'obrazek')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .split(/[/\\]/)
    .pop();
  return cleaned || 'obrazek';
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/* ==========================================================================
   6. ODESLÁNÍ FORMULÁŘE PODLE ZVOLENÉHO REŽIMU
   ========================================================================== */
async function sendInquiry({ name, email, topic, message, elapsedMs, attachment }) {
  if (FORM_CONFIG.mode === 'custom' && FORM_CONFIG.customEndpoint) {
    // 1. Získání jednorázového CSRF tokenu ze serveru
    const sep = FORM_CONFIG.customEndpoint.includes('?') ? '&' : '?';
    const tokenRes = await fetch(`${FORM_CONFIG.customEndpoint}${sep}csrf=1`, {
      method: 'GET',
      credentials: 'same-origin',
      headers: { Accept: 'application/json' }
    });
    const tokenData = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData.csrf_token) {
      throw new Error('Nepodařilo se ověřit bezpečnostní token formuláře.');
    }

    // 2. Odeslání multipart/form-data včetně případného obrázku
    const bodyData = new FormData();
    bodyData.append('csrf_token', tokenData.csrf_token);
    bodyData.append('name', name);
    bodyData.append('email', email);
    bodyData.append('topic', topic);
    bodyData.append('message', message);
    bodyData.append('website', '');
    bodyData.append('elapsed_ms', String(elapsedMs));
    if (attachment) {
      bodyData.append('attachment', attachment, attachment.name);
    }

    const res = await fetch(FORM_CONFIG.customEndpoint, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        'X-CSRF-Token': tokenData.csrf_token
      },
      body: bodyData
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Server nevrátil potvrzení o odeslání e-mailu.');
    }
    return { demo: false };
  }

  if (FORM_CONFIG.mode === 'web3forms' && FORM_CONFIG.web3formsKey) {
    let options;
    if (attachment) {
      const fd = new FormData();
      fd.append('access_key', FORM_CONFIG.web3formsKey);
      fd.append('subject', `Nová poptávka z webu Claros Design – ${topic}`);
      fd.append('from_name', 'Web Claros Design');
      fd.append('replyto', email);
      fd.append('Jméno', name);
      fd.append('E-mail zákazníka', email);
      fd.append('Oblast', topic);
      fd.append('Zpráva', message);
      fd.append('attachment', attachment, attachment.name);
      options = { method: 'POST', headers: { Accept: 'application/json' }, body: fd };
    } else {
      options = {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          access_key: FORM_CONFIG.web3formsKey,
          subject: `Nová poptávka z webu Claros Design – ${topic}`,
          from_name: 'Web Claros Design',
          replyto: email,
          Jméno: name,
          'E-mail zákazníka': email,
          Oblast: topic,
          Zpráva: message
        })
      };
    }

    const res = await fetch('https://api.web3forms.com/submit', options);
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      throw new Error(
        attachment
          ? 'Odeslání se nezdařilo (bezplatná verze služby Web3Forms nepodporuje přílohy – použijte vlastní PHP skript send.php).'
          : 'Odeslání přes Web3Forms se nezdařilo.'
      );
    }
    return { demo: false };
  }

  if (FORM_CONFIG.mode === 'formspree' && FORM_CONFIG.formspreeUrl) {
    let options;
    if (attachment) {
      const fd = new FormData();
      fd.append('_subject', `Nová poptávka Claros Design – ${topic}`);
      fd.append('_replyto', email);
      fd.append('name', name);
      fd.append('email', email);
      fd.append('topic', topic);
      fd.append('message', message);
      fd.append('attachment', attachment, attachment.name);
      options = { method: 'POST', headers: { Accept: 'application/json' }, body: fd };
    } else {
      options = {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          _subject: `Nová poptávka Claros Design – ${topic}`,
          _replyto: email,
          name,
          email,
          topic,
          message
        })
      };
    }

    const res = await fetch(FORM_CONFIG.formspreeUrl, options);
    if (!res.ok) {
      throw new Error(
        attachment
          ? 'Odeslání se nezdařilo (bezplatná verze služby Formspree nepodporuje přílohy – použijte vlastní PHP skript send.php).'
          : 'Odeslání přes Formspree se nezdařilo.'
      );
    }
    return { demo: false };
  }

  // Lokální náhledový režim
  return { demo: true };
}

/* ==========================================================================
   7. POMOCNÉ BEZPEČNOSTNÍ FUNKCE
   ========================================================================== */
function hasControlChars(str) {
  return /[\r\n\0\u0001-\u001f\u007f]/.test(String(str));
}

function isValidEmail(email) {
  if (!email || email.length > SECURITY_LIMITS.MAX_EMAIL) return false;
  if (hasControlChars(email)) return false;
  return /^[^\s@<>()[\]\\,;:"']+@[^\s@<>()[\]\\,;:"']+\.[^\s@<>()[\]\\,;:"']{2,}$/.test(email);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
