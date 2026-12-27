import { FloatingDock } from "@/components/ui/floating-dock";
import { IconHistory, IconHome, IconTrophy } from "@tabler/icons-react";

export function FloatingDockDemo() {
  const links = [
    {
      title: "Trang chủ",
      icon: <IconHome className="h-full w-full text-neutral-300" />,
      href: "/",
    },
    {
      title: "Bảng xếp hạng",
      icon: <IconTrophy className="h-full w-full text-neutral-300" />,
      href: "/leaderboard",
    },
    {
      title: "Lịch sử trận đấu",
      icon: <IconHistory className="h-full w-full text-neutral-300" />,
      href: "/matches",
    },
  ];

  return (
    <FloatingDock
      items={links}
      desktopClassName="fixed bottom-4 left-1/2 -translate-x-1/2 z-50"
      mobileClassName="fixed bottom-4 right-4 z-50"
    />
  );
}
