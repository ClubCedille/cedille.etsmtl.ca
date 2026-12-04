const SITE_PAGES = [
  "accueil",
  "a-propos",
  "contact",
  "equipe",
  "evenements",
  "kit-media",
  "partenaires",
  "projets",
  "services"
];

const ROUTE_ALIASES = {
  "": "/",
  "/": "/",
  "~": "/",
  accueil: "/",
  home: "/",
  "a-propos": "/a-propos/",
  apropos: "/a-propos/",
  about: "/a-propos/",
  services: "/services/",
  equipe: "/equipe/",
  team: "/equipe/",
  projets: "/projets/",
  projects: "/projets/",
  evenements: "/evenements/",
  events: "/evenements/",
  partenaires: "/partenaires/",
  partners: "/partenaires/",
  "kit-media": "/kit-media/",
  kitmedia: "/kit-media/",
  media: "/kit-media/",
  contact: "/contact/"
};

const EXTERNAL_LINKS = {
  discord: { label: "Discord CEDILLE", url: "https://discord.com/invite/2g9bVMyGtj" },
  github: { label: "GitHub ClubCedille", url: "https://github.com/ClubCedille" },
  wiki: { label: "Outline (Wiki)", url: "https://wiki.etsmtl.club" },
  outline: { label: "Outline (Wiki)", url: "https://wiki.etsmtl.club" },
  git: { label: "Forgejo", url: "https://git.etsmtl.club" },
  forgejo: { label: "Forgejo", url: "https://git.etsmtl.club" },
  nextcloud: { label: "Nextcloud", url: "https://nextcloud.etsmtl.club" },
  cloud: { label: "Nextcloud", url: "https://nextcloud.etsmtl.club" },
  vaultwarden: { label: "Vaultwarden", url: "https://vaultwarden.etsmtl.club" },
  vault: { label: "Vaultwarden", url: "https://vaultwarden.etsmtl.club" },
  authentik: { label: "Authentik (SSO)", url: "https://auth.etsmtl.club" },
  auth: { label: "Authentik (SSO)", url: "https://auth.etsmtl.club" },
  sso: { label: "Authentik (SSO)", url: "https://auth.etsmtl.club" },
  status: { label: "Statut des services", url: "https://status.cedille.club" },
  statut: { label: "Statut des services", url: "https://status.cedille.club" }
};

const SECRET_IDS = ["emacs", "vim", "rmrf"];
const TOTAL_SECRETS = SECRET_IDS.length;
const SECRETS_STORAGE_KEY = "cedille_shell_secrets";

const VIRTUAL_FILES = {
  ".secret": "shell_secret_count",
  "readme.md": "shell_readme",
  readme: "shell_readme"
};

const OPEN_TARGETS = [
  "discord",
  "github",
  "wiki",
  "git",
  "nextcloud",
  "vaultwarden",
  "authentik",
  "status"
];

function loadDiscoveredSecrets() {
  try {
    const raw = window.localStorage.getItem(SECRETS_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter(id => SECRET_IDS.includes(id)));
  } catch (_) {
    return new Set();
  }
}

function saveDiscoveredSecrets(secrets) {
  try {
    window.localStorage.setItem(SECRETS_STORAGE_KEY, JSON.stringify([...secrets]));
  } catch (_) {
    // Ignore storage quota / privacy mode errors.
  }
}

function normalizePathArg(value) {
  return value.trim().toLowerCase().replace(/^\/+|\/+$/g, "");
}

const shellInput = document.getElementById("shell-input");
const responseMessage = document.getElementById("responseId");
const shellWrapper = document.querySelector(".shell-wrapper");
const shellPrompt = document.querySelector(".shell-prompt");

if (shellInput && responseMessage) {
  const discoveredSecrets = loadDiscoveredSecrets();

  const recordSecret = secretId => {
    const isNew = !discoveredSecrets.has(secretId);
    if (isNew) {
      discoveredSecrets.add(secretId);
      saveDiscoveredSecrets(discoveredSecrets);
    }
    return isNew;
  };

  let messages = JSON.parse(responseMessage.dataset.shellMessages);
  let updateOutput;
  const localePath = route => responseMessage.dataset.shellHome + route.slice(1);
  const translate = (key, values = {}) =>
    messages[key].replace(/\{(\w+)\}/g, (_, field) => values[field] ?? "");
  const secretCount = () => ({count: discoveredSecrets.size, total: TOTAL_SECRETS});
  const getHelpText = () => {
    const suffix = discoveredSecrets.size === TOTAL_SECRETS ? " ★" : "";
    return translate("shell_help") + "\n\n" + translate("shell_secrets", secretCount()) + suffix;
  };
  const secretSuffix = isNew => {
    const complete = discoveredSecrets.size === TOTAL_SECRETS;
    const key = complete
      ? (isNew ? "shell_secrets_complete" : "shell_secrets")
      : (isNew ? "shell_secret_found" : "shell_secret_known");
    return "\n\n" + translate(key, secretCount());
  };
  document.addEventListener("cedille:languagechange", () => {
    messages = JSON.parse(responseMessage.dataset.shellMessages);
    updateOutput?.();
  });

  const hideOutput = () => {
    responseMessage.hidden = true;
    updateOutput = undefined;
    responseMessage.replaceChildren();
    delete responseMessage.dataset.state;
  };

  const renderOutput = (text, state = "info", echoedCommand = "") => {
    responseMessage.replaceChildren();

    const head = document.createElement("div");
    head.className = "shell-status-head";

    const cmdLabel = document.createElement("span");
    cmdLabel.className = "shell-status-cmd";
    cmdLabel.textContent = echoedCommand ? `> ${echoedCommand}` : "cedille-sh";

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "shell-status-close";
    closeBtn.textContent = "×";
    closeBtn.addEventListener("click", () => {
      hideOutput();
      shellInput.focus();
    });

    head.append(cmdLabel, closeBtn);

    const body = document.createElement("div");
    body.className = "shell-status-body";
    updateOutput = () => {
      body.textContent = typeof text === "function" ? text() : text;
      closeBtn.setAttribute("aria-label", translate("shell_close"));
    };
    updateOutput();

    responseMessage.append(head, body);
    responseMessage.dataset.state = state;
    responseMessage.hidden = false;
  };

  const executeCommand = rawCommand => {
    const command = rawCommand.trim();
    if (!command) {
      renderOutput(getHelpText, "info", "help");
      return;
    }

    const tokens = command.split(/\s+/);
    const cmd = tokens[0].toLowerCase();
    const args = tokens.slice(1);
    const argText = args.join(" ");

    switch (cmd) {
      case "help":
        renderOutput(getHelpText, "info", command);
        return;

      case "ls": {
        const showHidden = args.some(a => a === "-a" || a === "-la" || a === "-al" || a === "--all");
        const target = args.find(a => !a.startsWith("-"));
        if (target && normalizePathArg(target) === "services") {
          renderOutput(
            () => translate("shell_tools"),
            "info",
            command
          );
          return;
        }
        const entries = SITE_PAGES.map(page => `${page}/`);
        entries.push("README.md");
        if (showHidden) {
          entries.unshift(".secret");
        }
        renderOutput(entries.join("  "), "info", command);
        return;
      }

      case "cd": {
        const rawTarget = argText.trim();
        if (!rawTarget || rawTarget === "~" || rawTarget === "/") {
          renderOutput(() => translate("shell_navigating", {route: localePath("/")}), "success", command);
          window.location.href = localePath("/");
          return;
        }
        if (rawTarget === "..") {
          if (window.location.pathname === localePath("/")) {
            renderOutput(() => translate("shell_at_home", {route: localePath("/")}), "info", command);
          } else {
            renderOutput(() => translate("shell_navigating", {route: localePath("/")}), "success", command);
            window.location.href = localePath("/");
          }
          return;
        }
        const normalized = normalizePathArg(rawTarget);
        const route = Object.hasOwn(ROUTE_ALIASES, normalized) ? localePath(ROUTE_ALIASES[normalized]) : null;
        if (route) {
          renderOutput(() => translate("shell_navigating", {route}), "success", command);
          window.location.href = route;
        } else {
          renderOutput(() => translate("shell_missing_directory", {target: rawTarget}), "error", command);
        }
        return;
      }

      case "open": {
        const target = normalizePathArg(argText);
        if (!target) {
          renderOutput(() => translate("shell_targets", {targets: OPEN_TARGETS.join("  ")}), "info", command);
          return;
        }
        if (Object.hasOwn(EXTERNAL_LINKS, target)) {
          const item = EXTERNAL_LINKS[target];
          window.open(item.url, "_blank", "noopener,noreferrer");
          renderOutput(() => translate("shell_opening", {label: item.url === "https://status.cedille.club" ? translate("nav_status") : item.label, url: item.url}), "success", command);
          return;
        }
        if (Object.hasOwn(ROUTE_ALIASES, target)) {
          renderOutput(() => translate("shell_navigating", {route: localePath(ROUTE_ALIASES[target])}), "success", command);
          window.location.href = localePath(ROUTE_ALIASES[target]);
          return;
        }
        renderOutput(() => translate("shell_unknown_target", {target: argText, targets: OPEN_TARGETS.join(", ")}), "error", command);
        return;
      }

      case "cat": {
        const file = argText.trim();
        if (!file) {
          renderOutput(() => translate("shell_cat_usage"), "error", command);
          return;
        }
        const cleaned = file.replace(/^\.\//, "");
        const lower = cleaned.toLowerCase();
        if (Object.hasOwn(VIRTUAL_FILES, lower)) {
          renderOutput(() => translate(VIRTUAL_FILES[lower], secretCount()), "info", command);
        } else {
          renderOutput(() => translate("shell_missing_file", {file}), "error", command);
        }
        return;
      }

      case "emacs": {
        const isNew = recordSecret("emacs");
        renderOutput(
          () => translate("shell_emacs") + secretSuffix(isNew),
          "success",
          command
        );
        return;
      }

      case "vim": {
        const isNew = recordSecret("vim");
        renderOutput(
          () => translate("shell_vim") + secretSuffix(isNew),
          "success",
          command
        );
        return;
      }

      case "reset": {
        discoveredSecrets.clear();
        try {
          window.localStorage.removeItem(SECRETS_STORAGE_KEY);
        } catch (_) {
          // Ignore storage errors.
        }
        renderOutput(() => translate("shell_reset", secretCount()), "info", command);
        return;
      }

      case "sudo": {
        if (argText === "rm -rf /" || argText === "rm -r -f /") {
          const isNew = recordSecret("rmrf");
          const content = document.getElementById("content");
          if (content) content.replaceChildren();
          document.querySelector("footer")?.remove();
          renderOutput(
            () => translate("shell_rm_secret") + secretSuffix(isNew),
            "success",
            command
          );
          return;
        }
        // TODO: add backend logic with calidum-rotae
        renderOutput(() => translate("shell_insufficient"), "error", command);
        return;
      }

      case "rm": {
        const message = argText === "-rf /" ? "shell_rm_root_denied" : "shell_rm_denied";
        renderOutput(() => translate(message), "error", command);
        return;
      }

      default:
        renderOutput(() => translate("shell_unknown_command", {command: cmd}), "error", command);
    }
  };

  if (shellPrompt) {
    shellPrompt.addEventListener("click", event => {
      if (!event.target.closest("a")) {
        shellInput.focus();
      }
    });
  }

  document.addEventListener("click", event => {
    if (!responseMessage.hidden && shellWrapper && !shellWrapper.contains(event.target)) {
      hideOutput();
    }
  });

  shellInput.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      hideOutput();
      shellInput.blur();
      return;
    }

    if (event.key !== "Enter") {
      return;
    }

    event.preventDefault();
    const command = shellInput.value;
    shellInput.value = "";
    executeCommand(command);
  });
}
