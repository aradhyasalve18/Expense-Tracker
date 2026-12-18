import { Bus, Clapperboard, HeartPulse, ShoppingBag, Shapes, Utensils, Zap } from "lucide-react";
import { CATEGORY_COLORS } from "../lib/utils";

const ICONS = {
  Food: Utensils,
  Transport: Bus,
  Shopping: ShoppingBag,
  Entertainment: Clapperboard,
  Health: HeartPulse,
  Utilities: Zap,
  Other: Shapes,
};

export default function CategoryIcon({ name, size = 18, className = "" }) {
  const Icon = ICONS[name] || Shapes;
  return (
    <span className={`cat-tile ${className}`} style={{ "--c": CATEGORY_COLORS[name] || CATEGORY_COLORS.Other }} aria-hidden="true">
      <Icon size={size} strokeWidth={2} />
    </span>
  );
}
