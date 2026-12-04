const SITE_PAGES = [
  'accueil',
  'a-propos',
  'contact',
  'equipe',
  'evenements',
  'kit-media',
  'partenaires',
  'projets',
  'services'
];

const ROUTE_ALIASES = {
  '': '/',
  '/': '/',
  '~': '/',
  accueil: '/',
  home: '/',
  'a-propos': '/a-propos/',
  apropos: '/a-propos/',
  about: '/a-propos/',
  services: '/services/',
  equipe: '/equipe/',
  team: '/equipe/',
  projets: '/projets/',
  projects: '/projets/',
  evenements: '/evenements/',
  events: '/evenements/',
  partenaires: '/partenaires/',
  partners: '/partenaires/',
  'kit-media': '/kit-media/',
  kitmedia: '/kit-media/',
  media: '/kit-media/',
  contact: '/contact/'
};

const EXTERNAL_LINKS = {
  discord: { label: 'Discord CEDILLE', url: 'https://discord.com/invite/2g9bVMyGtj' },
  github: { label: 'GitHub ClubCedille', url: 'https://github.com/ClubCedille' },
  wiki: { label: 'Outline (Wiki)', url: 'https://wiki.etsmtl.club' },
  outline: { label: 'Outline (Wiki)', url: 'https://wiki.etsmtl.club' },
  git: { label: 'Forgejo', url: 'https://git.etsmtl.club' },
  forgejo: { label: 'Forgejo', url: 'https://git.etsmtl.club' },
  nextcloud: { label: 'Nextcloud', url: 'https://nextcloud.etsmtl.club' },
  cloud: { label: 'Nextcloud', url: 'https://nextcloud.etsmtl.club' },
  vaultwarden: { label: 'Vaultwarden', url: 'https://vaultwarden.etsmtl.club' },
  vault: { label: 'Vaultwarden', url: 'https://vaultwarden.etsmtl.club' },
  authentik: { label: 'Authentik (SSO)', url: 'https://auth.etsmtl.club' },
  auth: { label: 'Authentik (SSO)', url: 'https://auth.etsmtl.club' },
  sso: { label: 'Authentik (SSO)', url: 'https://auth.etsmtl.club' },
  status: { label: 'Statut des services', url: 'https://status.cedille.club' },
  statut: { label: 'Statut des services', url: 'https://status.cedille.club' }
};

const SECRET_IDS = ['emacs', 'vim', 'rmrf'];
const TOTAL_SECRETS = SECRET_IDS.length;
const SECRETS_STORAGE_KEY = 'cedille_shell_secrets';

const VIRTUAL_FILES = {
  '.secret': `${TOTAL_SECRETS} secrets se cachent dans ce terminal...`,
  'README.md': "CEDILLE — Club d'Expérimentation DevOps et d'Intégration de Logiciels Libres de l'ÉTS.\nEssayez 'cd services' ou 'open discord'."
};

const OPEN_TARGETS = [
  'discord',
  'github',
  'wiki',
  'git',
  'nextcloud',
  'vaultwarden',
  'authentik',
  'status'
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
  return value.trim().toLowerCase().replace(/^\/+|\/+$/g, '');
}

const shellInput = document.getElementById('shell-input');
const responseMessage = document.getElementById('responseId');
const shellWrapper = document.querySelector('.shell-wrapper');
const shellPrompt = document.querySelector('.shell-prompt');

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

  const getHelpText = () => {
    const count = discoveredSecrets.size;
    const secretsLine =
      count === TOTAL_SECRETS
        ? `Secrets : (${count}/${TOTAL_SECRETS}) ★`
        : `Secrets : ${count}/${TOTAL_SECRETS}`;

    return [
      'Commandes disponibles :',
      '  help            Afficher cette aide',
      '  ls [-a]         Lister les pages du site',
      '  cd <page>       Naviguer vers une page',
      '  open <service>  Ouvrir un outil (discord, wiki, git...)',
      '  cat <fichier>   Lire un fichier (README.md)',
      '  reset           Réinitialiser les secrets',
      '',
      secretsLine
    ].join('\n');
  };

  const secretSuffix = isNew => {
    const count = discoveredSecrets.size;
    if (count === TOTAL_SECRETS) {
      return isNew
        ? `\n\nTous les secrets trouvés! (${count}/${TOTAL_SECRETS})`
        : `\n\nSecrets : ${count}/${TOTAL_SECRETS}`;
    }
    return isNew
      ? `\n\nSecret découvert! (${count}/${TOTAL_SECRETS})`
      : `\n\nSecret déjà trouvé (${count}/${TOTAL_SECRETS})`;
  };

  const hideOutput = () => {
    responseMessage.hidden = true;
    responseMessage.replaceChildren();
    delete responseMessage.dataset.state;
  };

  const renderOutput = (text, state = 'info', echoedCommand = '') => {
    responseMessage.replaceChildren();

    const head = document.createElement('div');
    head.className = 'shell-status-head';

    const cmdLabel = document.createElement('span');
    cmdLabel.className = 'shell-status-cmd';
    cmdLabel.textContent = echoedCommand ? `> ${echoedCommand}` : 'cedille-sh';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'shell-status-close';
    closeBtn.setAttribute('aria-label', 'Fermer la sortie du terminal');
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', () => {
      hideOutput();
      shellInput.focus();
    });

    head.append(cmdLabel, closeBtn);

    const body = document.createElement('div');
    body.className = 'shell-status-body';
    body.textContent = text;

    responseMessage.append(head, body);
    responseMessage.dataset.state = state;
    responseMessage.hidden = false;
  };

  const executeCommand = rawCommand => {
    const command = rawCommand.trim();
    if (!command) {
      renderOutput(getHelpText(), 'info', 'help');
      return;
    }

    const tokens = command.split(/\s+/);
    const cmd = tokens[0].toLowerCase();
    const args = tokens.slice(1);
    const argText = args.join(' ');

    switch (cmd) {
      case 'help':
        renderOutput(getHelpText(), 'info', command);
        return;

      case 'ls': {
        const showHidden = args.some(a => a === '-a' || a === '-la' || a === '-al' || a === '--all');
        const target = args.find(a => !a.startsWith('-'));
        if (target && normalizePathArg(target) === 'services') {
          renderOutput(
            'hebergement  nextcloud  vaultwarden  authentik  outline  forgejo\n\nAstuce : cd services  ou  open <service>',
            'info',
            command
          );
          return;
        }
        const entries = SITE_PAGES.map(page => `${page}/`);
        entries.push('README.md');
        if (showHidden) {
          entries.unshift('.secret');
        }
        renderOutput(entries.join('  '), 'info', command);
        return;
      }

      case 'cd': {
        const rawTarget = argText.trim();
        if (!rawTarget || rawTarget === '~' || rawTarget === '/') {
          renderOutput('Navigation vers / ...', 'success', command);
          window.location.href = '/';
          return;
        }
        if (rawTarget === '..') {
          if (window.location.pathname === '/' || window.location.pathname === '') {
            renderOutput('Vous êtes déjà à la racine (/).', 'info', command);
          } else {
            renderOutput('Navigation vers / ...', 'success', command);
            window.location.href = '/';
          }
          return;
        }
        const normalized = normalizePathArg(rawTarget);
        const route = ROUTE_ALIASES[normalized];
        if (route) {
          renderOutput(`Navigation vers ${route} ...`, 'success', command);
          window.location.href = route;
        } else {
          renderOutput(`cd: ${rawTarget}: dossier introuvable (tapez 'ls')`, 'error', command);
        }
        return;
      }

      case 'open': {
        const target = normalizePathArg(argText);
        if (!target) {
          renderOutput(`Cibles disponibles :\n  ${OPEN_TARGETS.join('  ')}\n\nExemple : open discord`, 'info', command);
          return;
        }
        if (EXTERNAL_LINKS[target]) {
          const item = EXTERNAL_LINKS[target];
          window.open(item.url, '_blank', 'noopener,noreferrer');
          renderOutput(`Ouverture de ${item.label}\n${item.url}`, 'success', command);
          return;
        }
        if (ROUTE_ALIASES[target]) {
          renderOutput(`Navigation vers ${ROUTE_ALIASES[target]} ...`, 'success', command);
          window.location.href = ROUTE_ALIASES[target];
          return;
        }
        renderOutput(`open: '${argText}' inconnu. Essayez : ${OPEN_TARGETS.join(', ')}`, 'error', command);
        return;
      }

      case 'cat': {
        const file = argText.trim();
        if (!file) {
          renderOutput('Usage : cat <fichier> (ex: cat README.md)', 'error', command);
          return;
        }
        const cleaned = file.replace(/^\.\//, '');
        const lower = cleaned.toLowerCase();
        const content =
          VIRTUAL_FILES[cleaned] ||
          VIRTUAL_FILES[lower] ||
          (lower === 'readme' || lower === 'readme.md' ? VIRTUAL_FILES['README.md'] : null);
        if (content) {
          renderOutput(content, 'info', command);
        } else {
          renderOutput(`cat: ${file}: Aucun fichier de ce type`, 'error', command);
        }
        return;
      }

      case 'emacs': {
        const isNew = recordSecret('emacs');
        renderOutput(
          `Emacs est un excellent système d'exploitation, il ne lui manque qu'un bon éditeur de texte.${secretSuffix(isNew)}`,
          'success',
          command
        );
        return;
      }

      case 'vim': {
        const isNew = recordSecret('vim');
        renderOutput(
          `Impossible de quitter Vim. Vous faites maintenant partie de CEDILLE.${secretSuffix(isNew)}`,
          'success',
          command
        );
        return;
      }

      case 'reset': {
        discoveredSecrets.clear();
        try {
          window.localStorage.removeItem(SECRETS_STORAGE_KEY);
        } catch (_) {
          // Ignore storage errors.
        }
        renderOutput(`Secrets réinitialisé (0/${TOTAL_SECRETS})`, 'info', command);
        return;
      }

      case 'sudo': {
        if (argText === 'rm -rf /' || argText === 'rm -r -f /') {
          const isNew = recordSecret('rmrf');
          const content = document.getElementById('content');
          if (content) content.replaceChildren();
          document.querySelector('footer')?.remove();
          renderOutput(
            `rm: suppression de '/' en cours...\nTerminé. Plus rien ici.${secretSuffix(isNew)}`,
            'success',
            command
          );
          return;
        }
        // TODO: add backend logic with calidum-rotae
        renderOutput('Privilèges insuffisants.', 'error', command);
        return;
      }

      case 'rm': {
        if (argText === '-rf /') {
          renderOutput("rm: impossible de supprimer '/': Permission refusée", 'error', command);
          return;
        }
        renderOutput('rm: opération non permise', 'error', command);
        return;
      }

      default:
        renderOutput(`${cmd}: commande introuvable. Tapez 'help' pour voir les commandes.`, 'error', command);
    }
  };

  if (shellPrompt) {
    shellPrompt.addEventListener('click', event => {
      if (!event.target.closest('a')) {
        shellInput.focus();
      }
    });
  }

  document.addEventListener('click', event => {
    if (!responseMessage.hidden && shellWrapper && !shellWrapper.contains(event.target)) {
      hideOutput();
    }
  });

  shellInput.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      hideOutput();
      shellInput.blur();
      return;
    }

    if (event.key !== 'Enter') {
      return;
    }

    event.preventDefault();
    const command = shellInput.value;
    shellInput.value = '';
    executeCommand(command);
  });
}
