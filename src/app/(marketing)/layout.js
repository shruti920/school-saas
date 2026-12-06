import MarketingNav from "@/features/marketing/MarketingNav";

export const metadata = {
  title: "SchoolSaaS — One school per state. Real results.",
  description: "A franchise of Indian schools delivering trusted results with modern education techniques.",
};

// The marketing site is always dark (its design uses light text on dark).
export default function MarketingLayout({ children }) {
  return (
    <div className="dark flex min-h-screen flex-col bg-background text-foreground">
      <MarketingNav />
      {children}
    </div>
  );
}
