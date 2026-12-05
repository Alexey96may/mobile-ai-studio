export function createCustomSelect(
    wrapperEl,
    triggerEl,
    valueEl,
    listboxEl,
    optionsConfig = {},
) {
    const {
        storageKey = null,
        allowedValues = null,
        onChange = null,
    } = optionsConfig;
    const options = Array.from(listboxEl.querySelectorAll('[role="option"]'));

    function readStoredValue() {
        if (!storageKey) return null;
        try {
            const raw = window.localStorage.getItem(storageKey);
            if (!raw) return null;
            if (allowedValues && !allowedValues.has(raw)) return null;
            return options.some((opt) => opt.dataset.value === raw)
                ? raw
                : null;
        } catch {
            return null;
        }
    }

    function writeStoredValue(val) {
        if (!storageKey) return;
        try {
            window.localStorage.setItem(storageKey, val);
        } catch {
            // Ignore storage errors
        }
    }

    let currentValue =
        readStoredValue() ||
        wrapperEl.dataset.value ||
        (options[0] && options[0].dataset.value) ||
        "en";

    let activeIndex = Math.max(
        0,
        options.findIndex((opt) => opt.dataset.value === currentValue),
    );

    function emitChange(persist = false) {
        if (persist) {
            writeStoredValue(currentValue);
        }
        if (typeof onChange === "function") {
            onChange(currentValue);
        }
        wrapperEl.dispatchEvent(
            new CustomEvent("change", { detail: { value: currentValue } }),
        );
    }

    function syncSelection(index, focusOption = false, persist = false) {
        if (!options.length) return;
        activeIndex = Math.max(0, Math.min(options.length - 1, index));
        const selectedOpt = options[activeIndex];
        currentValue = selectedOpt.dataset.value || currentValue;
        wrapperEl.dataset.value = currentValue;
        valueEl.textContent = selectedOpt.textContent.trim();

        if (persist) {
            writeStoredValue(currentValue);
        }

        options.forEach((opt, idx) => {
            const isSel = idx === activeIndex;
            opt.classList.toggle("is-selected", isSel);
            opt.setAttribute("aria-selected", String(isSel));
        });

        if (focusOption) {
            selectedOpt.focus();
        }
    }

    function openMenu(focusSelected = true) {
        if (triggerEl.disabled) return;
        listboxEl.hidden = false;
        triggerEl.setAttribute("aria-expanded", "true");
        if (focusSelected && options[activeIndex]) {
            options[activeIndex].focus();
        }
    }

    function closeMenu(returnFocus = false) {
        listboxEl.hidden = true;
        triggerEl.setAttribute("aria-expanded", "false");
        if (returnFocus) {
            triggerEl.focus();
        }
    }

    triggerEl.addEventListener("click", () => {
        const isOpen = triggerEl.getAttribute("aria-expanded") === "true";
        if (isOpen) {
            closeMenu(false);
        } else {
            openMenu(true);
        }
    });

    triggerEl.addEventListener("keydown", (e) => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            openMenu(true);
        }
    });

    options.forEach((opt, idx) => {
        opt.addEventListener("click", () => {
            syncSelection(idx, false, true);
            closeMenu(true);
            emitChange(true);
        });

        opt.addEventListener("keydown", (e) => {
            if (e.key === "ArrowDown") {
                e.preventDefault();
                syncSelection((idx + 1) % options.length, true, false);
            } else if (e.key === "ArrowUp") {
                e.preventDefault();
                syncSelection(
                    (idx - 1 + options.length) % options.length,
                    true,
                    false,
                );
            } else if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                syncSelection(idx, false, true);
                closeMenu(true);
                emitChange(true);
            } else if (e.key === "Escape") {
                e.preventDefault();
                closeMenu(true);
            }
        });
    });

    document.addEventListener("click", (e) => {
        if (!wrapperEl.contains(e.target)) {
            closeMenu(false);
        }
    });

    syncSelection(activeIndex, false, false);
    if (typeof onChange === "function") {
        onChange(currentValue);
    }

    return {
        get value() {
            return currentValue;
        },
        set value(nextVal) {
            const idx = options.findIndex(
                (opt) => opt.dataset.value === nextVal,
            );
            if (idx !== -1) {
                syncSelection(idx, false, true);
                emitChange(true);
            }
        },
        set disabled(isDisabled) {
            triggerEl.disabled = Boolean(isDisabled);
            triggerEl.setAttribute(
                "aria-disabled",
                String(Boolean(isDisabled)),
            );
            if (isDisabled) {
                closeMenu(false);
            }
        },
        get disabled() {
            return triggerEl.disabled;
        },
    };
}
