"use client";
import { useEffect } from "react";
import { useParams, usePathname } from "next/navigation";
import { LayoutFrame } from "./LayoutPreference";
import { PhoneBottomBar, PhoneNavProvider } from "./PhoneNav";
import StageRail from "./StageRail";
import { stageWidth } from "./stageWidth";
import { TankProvider } from "./TankProvider";

/** Start each stage at the top of the page. */
function ScrollReset() {
  const path = usePathname();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [path]);
  return null;
}

export default function TankShell({ children }: { children: React.ReactNode }) {
  const { id } = useParams<{ id: string }>();
  const width = stageWidth(usePathname().split("/")[3]);
  return (
    <TankProvider key={id} id={id}>
      <PhoneNavProvider>
      <LayoutFrame>
      <ScrollReset />
      <StageRail />
      <main id="main-content" data-tank-stage className={`workspace-main mx-auto w-full ${width} flex-1 px-6 pt-8 pb-6 lg:px-8 lg:pt-10`}>
        {children}
      </main>
      <PhoneBottomBar />
      </LayoutFrame>
      </PhoneNavProvider>
    </TankProvider>
  );
}
