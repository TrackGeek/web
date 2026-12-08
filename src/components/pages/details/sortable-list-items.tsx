import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { createSwapy, type SlotItemMapArray, type Swapy, utils } from "swapy";
import type { ApiTypes } from "@/lib/api.ts";
import { ListItemCard } from "./list-item-card";

interface SortableListItemsProps {
  items: ApiTypes.ListItem[];
  removing?: boolean;
  onRemove: (item: ApiTypes.ListItem) => void;
  onReorder: (listItemIds: string[]) => void;
}

export function SortableListItems({ items, removing, onRemove, onReorder }: SortableListItemsProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const swapyRef = useRef<Swapy | null>(null);
  const onReorderRef = useRef(onReorder);
  const [slotItemMap, setSlotItemMap] = useState<SlotItemMapArray>(() => utils.initSlotItemMap(items, "id"));
  const slottedItems = useMemo(() => utils.toSlottedItems(items, "id", slotItemMap), [items, slotItemMap]);

  const draggingRef = useRef(false);
  const slotOrderRef = useRef<string[]>([]);
  const isDragging = useCallback(() => draggingRef.current, []);

  onReorderRef.current = onReorder;
  for (const { slot } of slotItemMap) {
    if (!slotOrderRef.current.includes(slot)) slotOrderRef.current.push(slot);
  }

  const slotItemMapRef = useRef(slotItemMap);
  slotItemMapRef.current = slotItemMap;

  useEffect(() => utils.dynamicSwapy(swapyRef.current, items, "id", slotItemMapRef.current, setSlotItemMap), [items]);

  useEffect(() => {
    if (!containerRef.current) return;

    const swapy = createSwapy(containerRef.current, {
      manualSwap: true,
      animation: "dynamic",
      swapMode: "hover",
      dragAxis: "both",
      autoScrollOnDrag: true,
    });

    swapy.onSwapStart(() => {
      draggingRef.current = true;
    });

    swapy.onSwapEnd((event) => {
      setTimeout(() => {
        draggingRef.current = false;
      }, 0);

      if (!event.hasChanged) return;

      const itemBySlot = event.slotItemMap.asMap;
      onReorderRef.current(slotOrderRef.current.flatMap((slot) => itemBySlot.get(slot) ?? []));
    });

    swapy.onSwap((event) => {
      requestAnimationFrame(() => flushSync(() => setSlotItemMap(event.newSlotItemMap.asArray)));
    });

    swapyRef.current = swapy;

    return () => {
      swapy.destroy();
      swapyRef.current = null;
    };
  }, []);

  return (
    <div ref={containerRef} className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
      {slottedItems.map(({ slotId, itemId, item }) => (
        <div key={slotId} data-swapy-slot={slotId}>
          {item && (
            <div key={itemId} data-swapy-item={itemId} className="group/drag data-swapy-dragging:z-50">
              <ListItemCard
                item={item}
                editable
                sortable
                isDragging={isDragging}
                removing={removing}
                onRemove={onRemove}
              />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
