const languagePreference = "cedille-language";
const languageLinks = [...document.querySelectorAll("[data-language-choice]")];
const visitedTranslations = new Map();
let languageRequest;
let renderedPath = location.pathname;

function rememberLanguage(language) {
  try {
    localStorage.setItem(languagePreference, language);
  } catch {
    // Switching languages also works when storage is unavailable.
  }
}

function languageBindings(root) {
  const occurrences = new Map();
  const bindings = new Map();
  for (const element of root.querySelectorAll("[data-language-key]")) {
    const scope = element.closest("[data-language-scope]")?.dataset.languageScope ?? "";
    const key = JSON.stringify([scope, element.dataset.languageKey]);
    const index = occurrences.get(key) ?? 0;
    occurrences.set(key, index + 1);
    bindings.set(key + ":" + index, element);
  }
  return bindings;
}

function snapshotTranslations(bindings) {
  const translations = new Map();
  for (const [key, element] of bindings) {
    const { languageContent: mode, languageAttributes } = element.dataset;
    const attributes = (languageAttributes?.split(" ") ?? []).map(name => [name, element.getAttribute(name)]);
    translations.set(key, {
      tagName: element.tagName,
      mode,
      languageAttributes,
      attributes,
      content: mode && (mode === "html" ? element.innerHTML : element.textContent),
    });
  }
  return translations;
}

function prepareLanguageUpdate(current, translated) {
  if (current.size !== translated.size) return null;

  const updates = [];
  for (const [key, element] of current) {
    const replacement = translated.get(key);
    if (replacement?.tagName !== element.tagName
        || replacement.mode !== element.dataset.languageContent
        || replacement.languageAttributes !== element.dataset.languageAttributes) {
      return null;
    }
    updates.push({ element, replacement });
  }
  return updates;
}

function applyLanguageUpdate(updates) {
  for (const { element, replacement } of updates) {
    const { mode, content, attributes } = replacement;
    for (const [name, value] of attributes) {
      if (value === null) element.removeAttribute(name);
      else if (element.getAttribute(name) !== value) element.setAttribute(name, value);
    }
    if (mode === "html" && element.innerHTML !== content) {
      const active = document.activeElement;
      const focusedLink = element.contains(active) && active.matches("a[href]") ? active : null;
      const linkIndex = focusedLink ? [...element.querySelectorAll("a[href]")].indexOf(focusedLink) : -1;
      element.innerHTML = content;
      if (focusedLink) {
        const links = [...element.querySelectorAll("a[href]")];
        const equivalent = links.find(link => link.href === focusedLink.href) ?? links[linkIndex];
        equivalent?.focus({ preventScroll: true });
      }
    }
    if (mode === "text" && element.textContent !== content) element.textContent = content;
  }
}

async function changeLanguage(link, rememberChoice) {
  languageRequest?.abort();
  if (link.lang === document.documentElement.lang) {
    if (rememberChoice) rememberLanguage(link.dataset.languageChoice);
    return;
  }

  const request = new AbortController();
  languageRequest = request;
  const url = new URL(link.href);
  url.hash = "";

  try {
    // Back and Forward can restore a language already rendered in this document.
    let translated = rememberChoice ? undefined : visitedTranslations.get(url.pathname);
    if (!translated) {
      const response = await fetch(url, { signal: request.signal, mode: "same-origin" });
      if (!response.ok || new URL(response.url).pathname !== url.pathname) return;
      const translatedPage = new DOMParser().parseFromString(await response.text(), "text/html");
      if (request.signal.aborted || translatedPage.documentElement.lang !== link.lang) return;
      translated = snapshotTranslations(languageBindings(translatedPage));
    }

    const current = languageBindings(document);
    const updates = prepareLanguageUpdate(current, translated);
    if (!updates) return;

    const footer = link.closest("#site-footer");
    const viewportElement = document.elementFromPoint(document.documentElement.clientWidth / 2, 16);
    const anchor = footer && footer.getBoundingClientRect().top < innerHeight
      ? footer
      : viewportElement?.closest("#content [id], #content [data-language-key], section, .site-header, #site-footer");
    const top = anchor?.getBoundingClientRect().top;

    if (rememberChoice) {
      url.search = location.search;
      url.hash = location.hash;
      history.replaceState(history.state, "", url);
    }

    if (!visitedTranslations.has(renderedPath)) visitedTranslations.set(renderedPath, snapshotTranslations(current));
    applyLanguageUpdate(updates);
    document.documentElement.lang = link.lang;
    for (const choice of languageLinks) {
      if (choice.lang === link.lang) choice.setAttribute("aria-current", "page");
      else choice.removeAttribute("aria-current");
    }
    document.dispatchEvent(new Event("cedille:languagechange"));

    // Account for any change in text wrapping before the next paint.
    if (anchor && top !== undefined) {
      const shift = anchor.getBoundingClientRect().top - top;
      if (Math.abs(shift) >= 1) window.scrollBy({ top: shift, behavior: "instant" });
    }
    renderedPath = url.pathname;
    visitedTranslations.set(renderedPath, translated);
    if (rememberChoice) rememberLanguage(link.dataset.languageChoice);
  } catch {
    // A failed request leaves the current language and view available.
  } finally {
    if (languageRequest === request) languageRequest = undefined;
  }
}

for (const link of languageLinks) {
  link.addEventListener("click", event => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    changeLanguage(link, true);
  });
}

if (languageLinks.length) {
  window.addEventListener("popstate", () => {
    if (location.pathname === renderedPath) {
      languageRequest?.abort();
      return;
    }
    const link = languageLinks.find(item => item.pathname === location.pathname);
    if (link) changeLanguage(link, false);
  });
}

const englishHome = document.querySelector("[data-preferred-home]");
if (englishHome && (!document.referrer || new URL(document.referrer).origin !== location.origin)) {
  try {
    if (localStorage.getItem(languagePreference) === "en") {
      const destination = new URL(englishHome.dataset.preferredHome, location.href);
      destination.search = location.search;
      destination.hash = location.hash;
      location.replace(destination);
    }
  } catch {
    // Keep the French home page when storage is unavailable.
  }
}
