import { todayLong } from "@/lib/utils";
import { HeaderClient } from "./HeaderClient";

export function Header() {
  return <HeaderClient today={todayLong()} />;
}
