"use client";

import * as React from "react";
import Link from "next/link";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuIndicator,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";

type NavigationItem = {
  label: string;
  href: string;
};

type NavigationGroup = {
  label: string;
  items: NavigationItem[];
};

type SiteNavigationProps = {
  groups: NavigationGroup[];
};

function joinClasses(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function preventHoverChange(event: React.PointerEvent) {
  // Keep Radix's click, keyboard and dismissal behavior, without its hover timers.
  if (event.pointerType === "mouse") event.preventDefault();
}

export function SiteNavigation({ groups }: SiteNavigationProps) {
  const [openMobileGroup, setOpenMobileGroup] = React.useState("");
  const navigationRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!openMobileGroup) return;

    function closeOnOutsidePointer(event: PointerEvent) {
      if (event.target instanceof Node && !navigationRef.current?.contains(event.target)) {
        setOpenMobileGroup("");
      }
    }

    document.addEventListener("pointerdown", closeOnOutsidePointer);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePointer);
  }, [openMobileGroup]);

  return (
    <div ref={navigationRef}>
      <div className="hidden md:flex md:justify-center">
        <NavigationMenu
          aria-label="Principal"
          viewportProps={{ onPointerLeave: preventHoverChange }}
        >
          <NavigationMenuList>
            {groups.map((group) => (
              <NavigationMenuPrimitiveItem key={group.label} group={group} />
            ))}
          </NavigationMenuList>
          <NavigationMenuIndicator />
        </NavigationMenu>
      </div>

      <nav
        aria-label="Principal móvil"
        className="md:hidden"
        onKeyDown={(event) => {
          if (event.key === "Escape" && openMobileGroup) {
            const summary = event.currentTarget.querySelector<HTMLDetailsElement>("details[open]")?.querySelector("summary");
            summary?.focus();
            setOpenMobileGroup("");
            event.preventDefault();
          }
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setOpenMobileGroup("");
        }}
      >
        <ul className="grid gap-2">
          {groups.map((group) => (
            <li key={group.label} className="border border-[var(--line)] bg-[var(--panel)] shadow-[var(--shadow)]">
              <details className="group" open={openMobileGroup === group.label}>
                <summary
                  onClick={(event) => {
                    event.preventDefault();
                    setOpenMobileGroup((current) => current === group.label ? "" : group.label);
                  }}
                  className="flex cursor-pointer list-none items-center justify-between px-4 py-3 font-sans text-[0.74rem] font-semibold uppercase tracking-[0.22em] text-[var(--muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                >
                  {group.label}
                  <span aria-hidden="true" className="text-base leading-none transition-transform group-open:rotate-45 motion-reduce:transition-none">
                    +
                  </span>
                </summary>
                <ul className="grid gap-1 border-t border-[var(--line)] px-2 py-2">
                  {group.items.map((item) => (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => setOpenMobileGroup("")}
                        className="block px-3 py-2 text-sm leading-none tracking-[-0.01em] text-[var(--foreground)] transition-colors hover:text-[var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

function NavigationMenuPrimitiveItem({ group }: { group: NavigationGroup }) {
  return (
    <NavigationMenuItem value={group.label}>
      <NavigationMenuTrigger
        onPointerMove={preventHoverChange}
        onPointerLeave={preventHoverChange}
      >
        {group.label}
      </NavigationMenuTrigger>
      <NavigationMenuContent onPointerLeave={preventHoverChange}>
        <ul className="grid min-w-[280px] gap-1 p-3">
          {group.items.map((item) => (
            <li key={item.href}>
              <NavigationMenuLink asChild>
                <Link
                  href={item.href}
                  className={joinClasses(
                    "block border border-transparent px-4 py-3 font-sans text-[0.78rem] font-medium uppercase tracking-[0.18em] text-[var(--foreground)] transition-colors hover:border-[var(--line)] hover:bg-white hover:text-[var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]",
                  )}
                >
                  {item.label}
                </Link>
              </NavigationMenuLink>
            </li>
          ))}
        </ul>
      </NavigationMenuContent>
    </NavigationMenuItem>
  );
}
