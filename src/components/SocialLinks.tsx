import { Facebook, Instagram, Youtube } from "lucide-react";

const SOCIALS = [
  { href: "https://www.facebook.com/profile.php?id=61575475057830", icon: Facebook, label: "Facebook" },
  { href: "https://www.instagram.com/radiosphere.be/", icon: Instagram, label: "Instagram" },
  { href: "https://bsky.app/profile/radiospherebe.bsky.social", icon: BlueskyIcon, label: "Bluesky" },
  { href: "https://www.tiktok.com/@radiosphere.be", icon: TikTokIcon, label: "TikTok" },
  { href: "https://www.youtube.com/@Radio_Sphere", icon: Youtube, label: "YouTube" },
] as const;

function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor">
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5.8 20.1a6.34 6.34 0 0 0 10.86-4.43V8.85a8.16 8.16 0 0 0 4.77 1.52V6.93a4.85 4.85 0 0 1-1.84-.24z" />
    </svg>
  );
}

function BlueskyIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 568 501" className={className} fill="currentColor">
      <path d="M123.121 33.664C188.241 82.553 258.281 181.68 284 234.873c25.719-53.192 95.759-152.32 160.879-201.21C491.866-1.611 568-28.906 568 57.947c0 17.346-9.945 145.713-15.778 166.555-20.275 72.453-94.155 90.933-159.875 79.748C507.222 323.8 536.444 388.56 473.333 453.32c-119.86 122.992-172.272-30.859-185.702-70.281-2.462-7.227-3.614-10.608-3.631-7.733-.017-2.875-1.169.506-3.631 7.733-13.43 39.422-65.842 193.273-185.702 70.281-63.111-64.76-33.889-129.52 80.986-149.071-65.72 11.185-139.6-7.295-159.875-79.748C9.945 203.659 0 75.291 0 57.946 0-28.906 76.135-1.612 123.121 33.664Z" />
    </svg>
  );
}

interface SocialLinksProps {
  className?: string;
  iconSize?: string;
}

export function SocialLinks({ className = "", iconSize = "w-5 h-5" }: SocialLinksProps) {
  return (
    <div className={`flex items-center justify-center gap-4 ${className}`}>
      {SOCIALS.map(({ href, icon: Icon, label }) => (
        <a
          key={label}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-muted-foreground hover:text-foreground transition-colors"
          aria-label={label}
        >
          <Icon className={iconSize} />
        </a>
      ))}
    </div>
  );
}
