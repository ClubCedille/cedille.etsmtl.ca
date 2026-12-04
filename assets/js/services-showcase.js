(() => {
  const stage = document.querySelector("[data-services-stage]");
  if (!stage) return;

  const dock = stage.querySelector("[data-stage-dock]");
  const tiles = Array.from(stage.querySelectorAll("[data-stage-tile]"));
  const backdrops = Array.from(stage.querySelectorAll("[data-stage-backdrop]"));
  const panels = Array.from(stage.querySelectorAll("[data-stage-panel]"));
  const dots = Array.from(stage.querySelectorAll("[data-stage-dot]"));
  const prevButtons = Array.from(stage.querySelectorAll("[data-stage-prev]"));
  const nextButtons = Array.from(stage.querySelectorAll("[data-stage-next]"));
  const clearButtons = Array.from(stage.querySelectorAll("[data-stage-clear]"));
  const counterEl = stage.querySelector("[data-stage-counter]");
  const nextEyebrowEl = stage.querySelector("[data-stage-next-eyebrow]");
  const nextNameEl = stage.querySelector("[data-stage-next-name]");

  const total = tiles.length;
  if (total === 0) return;

  const serviceIds = tiles.map((t) => t.dataset.stageTile);
  const serviceName = (index) => {
    const t = tiles[index];
    const label = t.querySelector(".stage-tile-label");
    return label ? label.textContent.trim() : t.dataset.stageTile;
  };

  // -1 represents the default / unselected overview state
  let activeIndex = tiles.findIndex((t) => t.classList.contains("is-active"));

  const formatIndex = (num) => String(num).padStart(2, "0");
  const prefersReducedMotion = () =>
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let dockAnimCleanupTimer = null;
  let dockAnimEndHandler = null;

  function animateDockTransition(mutateLayout, shouldAnimate = true) {
    if (!dock || !shouldAnimate || prefersReducedMotion()) {
      mutateLayout();
      return;
    }

    if (dockAnimCleanupTimer) {
      clearTimeout(dockAnimCleanupTimer);
      dockAnimCleanupTimer = null;
    }
    if (dockAnimEndHandler) {
      dock.removeEventListener("transitionend", dockAnimEndHandler);
      dockAnimEndHandler = null;
    }

    // First: capture current visual position (even if mid-flight)
    const first = dock.getBoundingClientRect();

    // Reset any active inline transform before measuring the destination layout
    dock.style.transition = "none";
    dock.style.transform = "";

    mutateLayout();

    // Last: measure destination position
    const last = dock.getBoundingClientRect();
    const dx = first.left - last.left;
    const dy = first.top - last.top;

    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) {
      dock.style.transition = "";
      return;
    }

    // Invert
    dock.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
    void dock.offsetWidth;

    // Play
    dock.style.transition = "transform 0.56s cubic-bezier(0.22, 1, 0.36, 1)";
    dock.style.transform = "translate3d(0, 0, 0)";

    const cleanup = () => {
      dock.style.transition = "";
      dock.style.transform = "";
      if (dockAnimCleanupTimer) {
        clearTimeout(dockAnimCleanupTimer);
        dockAnimCleanupTimer = null;
      }
      if (dockAnimEndHandler) {
        dock.removeEventListener("transitionend", dockAnimEndHandler);
        dockAnimEndHandler = null;
      }
    };

    dockAnimEndHandler = (event) => {
      if (event.target === dock && event.propertyName === "transform") {
        cleanup();
      }
    };

    dock.addEventListener("transitionend", dockAnimEndHandler);
    dockAnimCleanupTimer = setTimeout(cleanup, 650);
  }

  function showPanel(targetId) {
    panels.forEach((panel) => {
      const isActive = panel.dataset.stagePanel === targetId;
      panel.hidden = !isActive;
      panel.classList.toggle("is-active", isActive);
    });
  }

  function clearSelection(options = {}) {
    const { updateHash = true, animate = true } = options;
    const wasSelected = activeIndex !== -1;

    animateDockTransition(() => {
      activeIndex = -1;
      stage.classList.add("is-overview");
      stage.style.setProperty("--service-accent", "#FFA500");

      tiles.forEach((tile, i) => {
        tile.classList.remove("is-active");
        tile.setAttribute("aria-selected", "false");
        tile.tabIndex = i === 0 ? 0 : -1;
      });

      backdrops.forEach((backdrop) => {
        backdrop.classList.remove("is-active");
      });

      showPanel("overview");

      dots.forEach((dot) => {
        dot.classList.remove("is-active");
      });

      clearButtons.forEach((btn) => {
        btn.hidden = true;
      });

      if (counterEl) {
        counterEl.innerHTML = `&mdash; <span class="stage-counter-sep">/</span> ${formatIndex(total)}`;
      }

      if (nextEyebrowEl) {
        nextEyebrowEl.textContent =
          nextEyebrowEl.dataset.labelOverview || "Découvrir";
      }

      if (nextNameEl) {
        nextNameEl.textContent = serviceName(0);
      }

      nextButtons.forEach((btn) => {
        btn.setAttribute("aria-label", btn.dataset.labelFirst);
      });
    }, animate && wasSelected);

    if (updateHash && window.location.hash && window.history && window.history.replaceState) {
      window.history.replaceState(
        null,
        "",
        window.location.pathname + window.location.search
      );
    }
  }

  function selectService(index, options = {}) {
    const { focusTab = false, updateHash = true, animate = true } = options;
    const normalizedIndex = ((index % total) + total) % total;
    const targetId = serviceIds[normalizedIndex];
    const targetTile = tiles[normalizedIndex];
    const accent = targetTile.dataset.serviceAccent || "#FFA500";
    const wasOverview = activeIndex === -1;

    animateDockTransition(() => {
      activeIndex = normalizedIndex;
      stage.classList.remove("is-overview");
      stage.style.setProperty("--service-accent", accent);

      tiles.forEach((tile, i) => {
        const isActive = i === normalizedIndex;
        tile.classList.toggle("is-active", isActive);
        tile.setAttribute("aria-selected", isActive ? "true" : "false");
        tile.tabIndex = isActive ? 0 : -1;
      });

      backdrops.forEach((backdrop) => {
        const isActive = backdrop.dataset.stageBackdrop === targetId;
        backdrop.classList.toggle("is-active", isActive);
      });

      showPanel(targetId);

      dots.forEach((dot, i) => {
        dot.classList.toggle("is-active", i === normalizedIndex);
      });

      clearButtons.forEach((btn) => {
        btn.hidden = false;
      });

      if (counterEl) {
        counterEl.innerHTML = `${formatIndex(normalizedIndex + 1)} <span class="stage-counter-sep">/</span> ${formatIndex(total)}`;
      }

      if (nextEyebrowEl) {
        nextEyebrowEl.textContent =
          nextEyebrowEl.dataset.labelSelected || "Service suivant";
      }

      if (nextNameEl) {
        const nextIndex = (normalizedIndex + 1) % total;
        nextNameEl.textContent = serviceName(nextIndex);
      }

      nextButtons.forEach((btn) => {
        btn.setAttribute("aria-label", btn.dataset.labelNext);
      });
    }, animate && wasOverview);

    if (dock && dock.scrollWidth > dock.clientWidth) {
      targetTile.scrollIntoView({
        behavior: "smooth",
        inline: "center",
        block: "nearest",
      });
    }

    if (focusTab) {
      targetTile.focus({ preventScroll: true });
    }

    if (updateHash && targetId && window.history && window.history.replaceState) {
      const newHash = `#${targetId}`;
      if (window.location.hash !== newHash) {
        window.history.replaceState(null, "", newHash);
      }
    }
  }

  function stepService(delta, options = {}) {
    if (activeIndex === -1) {
      selectService(delta >= 0 ? 0 : total - 1, options);
    } else {
      selectService(activeIndex + delta, options);
    }
  }

  tiles.forEach((tile, index) => {
    tile.addEventListener("click", () => {
      if (index === activeIndex) {
        clearSelection();
      } else {
        selectService(index);
      }
    });
  });

  dots.forEach((dot, index) => {
    dot.addEventListener("click", () => {
      if (index === activeIndex) {
        clearSelection();
      } else {
        selectService(index);
      }
    });
  });

  clearButtons.forEach((btn) => {
    btn.addEventListener("click", () => clearSelection());
  });

  prevButtons.forEach((btn) => {
    btn.addEventListener("click", () => stepService(-1));
  });

  nextButtons.forEach((btn) => {
    btn.addEventListener("click", () => stepService(1));
  });

  // Collapsible details & highlights per service (collapsed by default)
  stage.querySelectorAll("[data-stage-details]").forEach((block) => {
    const toggle = block.querySelector("[data-stage-details-toggle]");
    const content = block.querySelector("[data-stage-details-content]");
    const label = block.querySelector("[data-stage-details-label]");
    if (!toggle || !content) return;

    toggle.addEventListener("click", () => {
      const isOpen = content.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
      content.setAttribute("aria-hidden", isOpen ? "false" : "true");
      content.inert = !isOpen;

      if (label) {
        label.textContent = isOpen
          ? label.dataset.labelOpen || "Masquer les détails"
          : label.dataset.labelClosed || "Plus de détails";
      }
    });
  });

  document.addEventListener("cedille:languagechange", () => {
    const showingOverview = activeIndex === -1;
    if (nextEyebrowEl) {
      nextEyebrowEl.textContent = showingOverview
        ? nextEyebrowEl.dataset.labelOverview
        : nextEyebrowEl.dataset.labelSelected;
    }
    if (nextNameEl) nextNameEl.textContent = serviceName((activeIndex + 1) % total);
    nextButtons.forEach(btn => {
      btn.setAttribute("aria-label", showingOverview ? btn.dataset.labelFirst : btn.dataset.labelNext);
    });
    stage.querySelectorAll("[data-stage-details-toggle]").forEach(toggle => {
      const label = toggle.querySelector("[data-stage-details-label]");
      label.textContent = toggle.getAttribute("aria-expanded") === "true"
        ? label.dataset.labelOpen
        : label.dataset.labelClosed;
    });
  });

  // Keyboard navigation (console-like arrow navigation)
  document.addEventListener("keydown", (event) => {
    const activeEl = document.activeElement;
    const isTyping =
      activeEl &&
      (activeEl.tagName === "INPUT" ||
        activeEl.tagName === "TEXTAREA" ||
        activeEl.tagName === "SELECT" ||
        activeEl.isContentEditable);

    if (isTyping) return;

    if (event.key === "Escape" && activeIndex !== -1) {
      clearSelection();
      return;
    }

    const inDock = dock && activeEl && dock.contains(activeEl);

    if (event.key === "ArrowRight") {
      event.preventDefault();
      stepService(1, { focusTab: inDock });
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      stepService(-1, { focusTab: inDock });
    } else if (event.key === "Home" && inDock) {
      event.preventDefault();
      selectService(0, { focusTab: true });
    } else if (event.key === "End" && inDock) {
      event.preventDefault();
      selectService(total - 1, { focusTab: true });
    }
  });

  // Touch swipe support for mobile/tablet
  let touchStartX = 0;
  let touchStartY = 0;
  let touchTracking = false;

  stage.addEventListener(
    "touchstart",
    (event) => {
      if (event.touches.length !== 1) return;
      if (event.target.closest("[data-stage-dock]")) return;
      touchStartX = event.touches[0].clientX;
      touchStartY = event.touches[0].clientY;
      touchTracking = true;
    },
    { passive: true }
  );

  stage.addEventListener(
    "touchend",
    (event) => {
      if (!touchTracking || event.changedTouches.length !== 1) return;
      touchTracking = false;

      const deltaX = event.changedTouches[0].clientX - touchStartX;
      const deltaY = event.changedTouches[0].clientY - touchStartY;

      if (Math.abs(deltaX) > 54 && Math.abs(deltaX) > Math.abs(deltaY) * 1.4) {
        if (deltaX < 0) {
          stepService(1);
        } else {
          stepService(-1);
        }
      }
    },
    { passive: true }
  );

  // Sync with URL hash on load and hashchange (e.g., /services/#vaultwarden)
  function syncFromHash(animate = true) {
    const hash = window.location.hash.replace(/^#/, "").trim().toLowerCase();
    if (!hash) {
      if (activeIndex !== -1) {
        clearSelection({ updateHash: false, animate });
      }
      return;
    }
    const matchIndex = serviceIds.findIndex((id) => id.toLowerCase() === hash);
    if (matchIndex !== -1 && matchIndex !== activeIndex) {
      selectService(matchIndex, { updateHash: false, animate });
    }
  }

  syncFromHash(false);
  window.addEventListener("hashchange", () => syncFromHash(true));
})();
