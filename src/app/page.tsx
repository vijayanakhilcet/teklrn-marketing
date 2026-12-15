import Hero from "@/components/Hero";
import Features from "@/components/Features";
import Products from "@/components/Products";
import SocialSpotlight from "@/components/SocialSpotlight";
import Pricing from "@/components/Pricing";
import Agents from "@/components/Agents";

export default function Home() {
  return (
    <div className="flex flex-col">
      <Hero />
      <Features />
      <Products />
      <SocialSpotlight />
      <Agents />
      <Pricing />
    </div>
  );
}
