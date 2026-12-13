"use client";

import type { PointerEvent } from "react";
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

function preventHoverChange(event: PointerEvent) {
  // Keep Radix's click, keyboard and dismissal behavior, without its hover timers.
  if (event.pointerType === "mouse") event.preventDefault();
}

export function SiteNavigation({ groups }: SiteNavigationProps) {
  return (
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
        <ul className="grid gap-1 p-2 md:w-64">
          {group.items.map((item) => (
            <li key={item.href}>
              <NavigationMenuLink asChild>
                <Link
                  href={item.href}
                  className="flex min-h-11 items-center border border-transparent px-3 font-sans text-sm font-medium text-[var(--foreground)] transition-colors hover:border-[var(--line)] hover:text-[var(--accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] motion-reduce:transition-none"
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
