import { EventsSidebar } from "@/components/feed/events-sidebar";
import { FeedContent } from "@/components/feed/feed-content";
import { ProductsSidebar } from "@/components/feed/products-sidebar";
import { Navigation } from "@/components/navigation";
import { UniverseBackground } from "@/components/universe-background";

export default function HomePage() {
  return (
    <div className="relative min-h-screen">
      <UniverseBackground />
      <Navigation />
      <div className="container mx-auto px-4 pt-24 pb-12">
        {/* Mobile - Events (horizontal scroll) */}
        <div className="mb-6 xl:hidden">
          <EventsSidebar layout="horizontal" />
        </div>

        {/* Show recommendations before the feed on phones and tablets. */}
        <div className="mb-8 min-w-0 xl:hidden">
          <ProductsSidebar layout="horizontal" />
        </div>

        <div className="flex min-w-0 gap-6">
          {/* Left Sidebar - Events */}
          <div className="hidden xl:block">
            <EventsSidebar />
          </div>

          {/* Center - Feed */}
          <div className="min-w-0 flex-1">
            <FeedContent />
          </div>

          {/* Right Sidebar - Products */}
          <div className="hidden xl:block">
            <ProductsSidebar />
          </div>
        </div>

      </div>
    </div>
  );
}
