import { cn } from "@/lib/utils";
import { useTranslation } from "@/contexts/LanguageContext";
import { RadioSphereLogo } from "@/components/RadioSphereLogo";
import { tabConfig, type TabId } from "@/components/BottomNav";

/** Television only: the four sections as a vertical menu on the left, driven by the remote. */
export function TvSideNav({ activeTab, onTabChange }: { activeTab: TabId; onTabChange: (tab: TabId) => void }) {
  const { t } = useTranslation();

  return (
    <nav className="tv-side-nav fixed top-0 bottom-0 start-0 z-40 flex flex-col items-stretch gap-1 bg-secondary/60 border-e border-border px-2 py-4">
      <div className="flex justify-center pb-3" aria-hidden="true">
        <RadioSphereLogo />
      </div>
      {tabConfig.map(({ id, labelKey, icon: Icon }) => (
        <button
          key={id}
          onClick={() => onTabChange(id)}
          data-tv-autofocus={activeTab === id ? "" : undefined}
          aria-current={activeTab === id ? "page" : undefined}
          className={cn(
            "flex flex-col items-center gap-1 rounded-xl px-1 py-2.5 transition-colors",
            activeTab === id ? "bg-primary/15 text-primary" : "text-muted-foreground",
          )}
        >
          <Icon className="w-5 h-5" />
          <span className="text-[11px] font-medium leading-tight text-center">{t(labelKey)}</span>
        </button>
      ))}
    </nav>
  );
}
