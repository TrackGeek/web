import { Icon } from "@iconify/react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface StatusButtonConfig {
  label: string;
  icon: string;
  hoverBorder: string;
  hoverBg: string;
  iconBg: string;
  iconBorder: string;
  iconColor: string;
  onClick?: () => void;
  isActive?: boolean;
  disabled?: boolean;
  activeClass?: string;
}

interface QuickStatusButtonsProps {
  buttons: StatusButtonConfig[];
}

const GRID_COLUMNS: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-2",
  3: "grid-cols-3",
};

function StatusIcon({ btn }: { btn: StatusButtonConfig }) {
  const wasActive = useRef(btn.isActive);
  const [popping, setPopping] = useState(false);

  useEffect(() => {
    if (btn.isActive && !wasActive.current) {
      setPopping(true);
    }

    wasActive.current = btn.isActive;
  }, [btn.isActive]);

  return (
    <div
      onAnimationEnd={() => setPopping(false)}
      className={cn(
        "size-10 rounded-full flex items-center justify-center border",
        btn.iconBg,
        btn.iconBorder,
        popping && "tg-pop",
      )}
    >
      <Icon icon={btn.icon} className={`size-6 ${btn.iconColor}`} />
    </div>
  );
}

export function QuickStatusButtons({ buttons }: QuickStatusButtonsProps) {
  return (
    <div data-tour="status-buttons" className={cn("grid w-full gap-4", GRID_COLUMNS[buttons.length] ?? "grid-cols-3")}>
      {buttons.map((btn) => (
        <Button
          key={btn.label}
          disabled={btn.disabled}
          onClick={btn.onClick}
          className={cn(
            "w-full h-auto self-stretch flex flex-col items-center justify-between p-4 rounded-xl border-2 duration-150 bg-card disabled:opacity-50",
            btn.hoverBorder,
            btn.hoverBg,
            btn.isActive ? (btn.activeClass ?? "border-primary bg-primary/20") : "border-border",
          )}
        >
          <div className="flex flex-col items-center gap-2">
            <StatusIcon btn={btn} />
            <p className="font-medium text-card-foreground text-center text-base">{btn.label}</p>
          </div>
        </Button>
      ))}
    </div>
  );
}
