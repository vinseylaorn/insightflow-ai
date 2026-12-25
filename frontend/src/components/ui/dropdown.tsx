import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Check, ChevronDown, type LucideIcon } from "lucide-react";

type Align = "start" | "end";

// Native popovers stay above scrolling charts, drawers and sticky headers.
function useDropdown(align: Align) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    const button = trigger.current,
      menu = panel.current;
    if (!open || !menu || !button) return;
    function place() {
      if (!button || !menu) return;
      const box = button.getBoundingClientRect();
      const width = document.documentElement.clientWidth;
      const height = window.innerHeight;
      const maxHeight = 432,
        gap = 7,
        edge = 10;
      const above = box.top - edge - gap,
        below = height - box.bottom - edge - gap;
      if (box.bottom <= 0 || box.top >= height || !box.width) {
        menu.hidePopover();
        return;
      }
      menu.style.minWidth = Math.min(box.width, width - 2 * edge) + "px";
      const up =
        below < Math.min(maxHeight, menu.scrollHeight + 2) && above > below;
      menu.dataset.side = up ? "top" : "bottom";
      menu.style.maxHeight = Math.min(maxHeight, up ? above : below) + "px";
      const left = align === "end" ? box.right - menu.offsetWidth : box.left;
      menu.style.left =
        Math.max(edge, Math.min(left, width - menu.offsetWidth - edge)) + "px";
      menu.style.top =
        (up ? box.top - gap - menu.offsetHeight : box.bottom + gap) + "px";
    }
    function dismiss(event: FocusEvent) {
      if (
        event.target instanceof Node &&
        !button?.contains(event.target) &&
        !menu?.contains(event.target)
      )
        menu?.hidePopover();
    }
    place();
    const observer = new ResizeObserver(place);
    observer.observe(button);
    observer.observe(menu);
    window.addEventListener("resize", place);
    document.addEventListener("scroll", place, true);
    document.addEventListener("focusin", dismiss);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", place);
      document.removeEventListener("scroll", place, true);
      document.removeEventListener("focusin", dismiss);
    };
  }, [open, align]);
  function close() {
    panel.current?.hidePopover();
    trigger.current?.focus({ preventScroll: true });
  }
  function escape(e: KeyboardEvent) {
    if (open && e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  }
  return {
    open,
    close,
    escape,
    button: {
      ref: trigger,
      popoverTarget: id,
    },
    menu: {
      ref: panel,
      id,
      popover: "auto" as const,
      onBeforeToggle: (e: React.ToggleEvent<HTMLDivElement>) =>
        setOpen(e.newState === "open"),
    },
  };
}

export function ActionDropdown({
  label,
  className,
  trigger,
  children,
  align = "end",
}: {
  label: string;
  className?: string;
  trigger: ReactNode;
  children: ReactNode;
  align?: Align;
}) {
  const { button, menu, open, escape, close } = useDropdown(align);
  return (
    <>
      <button
        type="button"
        {...button}
        aria-controls={menu.id}
        aria-expanded={open}
        aria-label={label}
        className={className}
        onKeyDown={escape}
      >
        {trigger}
      </button>
      <div
        {...menu}
        className="dropdown action-list"
        role="group"
        aria-label={label}
        onKeyDown={escape}
        onClick={(e) => {
          if (e.target instanceof Element && e.target.closest("button"))
            close();
        }}
      >
        {children}
      </div>
    </>
  );
}

type Choice = {
  value: string;
  label: string;
  icon?: LucideIcon;
  detail?: string;
  disabled?: boolean;
  divider?: boolean;
};
type SelectProps = {
  label: string;
  value: string;
  options: Choice[];
  onChange: (value: string) => void;
  name?: string;
  className?: string;
  icon?: LucideIcon;
  align?: Align;
};

export function Select({
  label,
  value,
  options,
  onChange,
  name,
  className = "",
  icon: Icon,
  align = "end",
}: SelectProps) {
  const { button, menu, open, close, escape } = useDropdown(align);
  const [active, setActive] = useState<number | null>(null);
  const pointer = useRef(false);
  const typed = useRef({ text: "", at: 0 });
  const current = options.findIndex((x) => x.value === value);
  const selected = options[current];
  const index = active ?? current;
  const TriggerIcon = Icon ?? selected?.icon;
  const activeId = menu.id + "-item-" + index;
  useLayoutEffect(() => {
    if (open && !pointer.current)
      document.getElementById(activeId)?.scrollIntoView({ block: "nearest" });
  }, [open, activeId]);
  function choose(i: number) {
    const item = options[i];
    if (!item || item.disabled) return;
    close();
    if (item.value !== value) onChange(item.value);
  }
  function keys(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.nativeEvent.isComposing) return;
    const key = e.key;
    if (key === "Escape") return escape(e);
    if (key === "Tab") {
      if (open) menu.ref.current?.hidePopover();
      return;
    }
    if (key === "Enter" || key === " ") {
      if (open) {
        e.preventDefault();
        choose(index);
      }
      return;
    }
    const enabled = options
      .map((_, i) => i)
      .filter((i) => !options[i].disabled);
    if (!enabled.length) return;
    const pos = enabled.indexOf(index);
    let next;
    if (key === "Home") next = enabled[0];
    else if (key === "End") next = enabled.at(-1);
    else if (key === "ArrowDown") next = enabled[(pos + 1) % enabled.length];
    else if (key === "ArrowUp") next = enabled.at(pos <= 0 ? -1 : pos - 1);
    else if (key.length === 1) {
      const now = performance.now();
      const text =
        (now - typed.current.at < 650 ? typed.current.text : "") +
        key.toLocaleLowerCase();
      typed.current = { text, at: now };
      next = enabled.find((i) =>
        options[i].label.toLocaleLowerCase().startsWith(text),
      );
    } else return;
    e.preventDefault();
    if (next === undefined) return;
    if (!open) menu.ref.current?.showPopover();
    pointer.current = false;
    setActive(next);
  }
  return (
    <>
      {name && <input type="hidden" name={name} value={value} />}
      <button
        type="button"
        {...button}
        aria-controls={menu.id}
        aria-expanded={open}
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-activedescendant={open && index >= 0 ? activeId : undefined}
        className={"select-trigger " + className}
        onKeyDown={keys}
        onClick={(e) => e.currentTarget.focus({ preventScroll: true })}
      >
        {TriggerIcon && <TriggerIcon className="select-icon" size={16} />}
        <span>{selected?.label ?? label}</span>
        <ChevronDown size={14} className="caret" />
      </button>
      <div
        {...menu}
        onBeforeToggle={(e) => {
          menu.onBeforeToggle(e);
          if (e.newState === "closed") {
            pointer.current = false;
            setActive(null);
            typed.current = { text: "", at: 0 };
          }
        }}
        onPointerLeave={() => {
          if (pointer.current) setActive(null);
        }}
        className="dropdown choice-list"
        role="listbox"
        aria-label={label}
      >
        <div className="dropdown-title" aria-hidden="true">
          {label}
        </div>
        {options.map(
          (
            {
              value: key,
              label: text,
              detail,
              disabled,
              divider,
              icon: ItemIcon,
            },
            i,
          ) => (
            <div
              key={key}
              role="option"
              aria-label={text}
              id={menu.id + "-item-" + i}
              aria-selected={current === i}
              aria-disabled={disabled}
              data-active={active === i || undefined}
              data-divider={divider || undefined}
              onMouseDown={(e) => e.preventDefault()}
              onPointerMove={(e) => {
                if (e.pointerType === "mouse" && (e.movementX || e.movementY)) {
                  pointer.current = true;
                  setActive(disabled ? null : i);
                }
              }}
              onClick={() => choose(i)}
            >
              {ItemIcon && <ItemIcon size={16} />}
              <span>{text}</span>
              {detail && <small>{detail}</small>}
              {current === i ? (
                <Check className="tick" strokeWidth={2.6} size={16} />
              ) : (
                <span className="tick" />
              )}
            </div>
          ),
        )}
      </div>
    </>
  );
}
