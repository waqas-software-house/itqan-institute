"use client";

import { useState } from "react";
import { SplashScreen } from "@/components/splash-screen";
import { Navbar } from "@/components/navbar";
import { HeroSection } from "@/components/hero-section";
import { FeaturedCourses } from "@/components/featured-courses";
import { Footer } from "@/components/footer";
import {
  ArchedDoorsBanner,
  NoticesStack3D,
  StatsRoll3D,
  StepsGoldPath,
  TeachersFlipSection,
  WhyChooseUsBook,
  useHomepageData,
} from "@/features/home";

export default function Home() {
  const [showSplash, setShowSplash] = useState(true);
  const homepageData = useHomepageData();

  return (
    <>
      {showSplash && <SplashScreen onComplete={() => setShowSplash(false)} />}
      <main className="min-h-screen bg-[var(--background)]">
        <Navbar />
        <HeroSection />
        <NoticesStack3D liveNotices={homepageData.notices} />
        <FeaturedCourses />
        <WhyChooseUsBook />
        <StatsRoll3D
          coursesCount={homepageData.coursesCount}
          studentsCount={homepageData.studentsCount}
          teachersCount={homepageData.teachersCount}
        />
        <StepsGoldPath />
        <TeachersFlipSection liveTeachers={homepageData.teachers} />
        <ArchedDoorsBanner />
        <Footer />
      </main>
    </>
  );
}
