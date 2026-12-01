import { useEffect } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";

import { MainLayout } from "@/components/layout/MainLayout";
import { Hero } from "@/components/home/Hero";
import Services from "@/components/services/Services";
import ConfessionGuide from "@/components/services/ConfessionGuide";
import ChoirSongs from "@/components/choir/ChoirSongs";
import { PublicSchemasList } from "@/components/choir/songs/PublicSchemasList";
import { PublicSchemaDetail } from "@/components/choir/songs/PublicSchemaDetail";
import { News } from "@/components/news/News";
import Gallery from "@/components/gallery/Gallery";
import History from "@/components/history/History";
import Priests from "@/components/priests/Priests";
import Pastoral from "@/components/pastoral/Pastoral";
import PastoralGroupPage from "@/components/pastoral/PastoralGroupPage";
import Places from "@/components/places/Places";
import Contact from "@/components/contact/Contact";
import Prayers from "@/components/prayers/Prayers";

import { ProtectedRoute } from "@/components/protected-route/ProtectedRoute";
import { AdminDashboard } from "@/components/admin/AdminDashboard";
import AdminIntentions from "@/components/admin/intentions/AdminIntentions";
import { SongFullDetail } from "@/components/admin/songbook/SongFullDetail";
import { SongForm } from "@/components/admin/songbook/SongForm";
import { SongsList } from "@/components/admin/songbook/SongsList";
import { SchemasList } from "@/components/admin/songbook/SchemasList";
import { SchedulesManager } from "@/components/admin/songbook/SchedulesManager";
import { PastoralGroupsManager } from "@/components/admin/songbook/PastoralGroupsManager";
import { SchemaForm } from "@/components/admin/songbook/SchemaForm";

function HomeContent() {
  return (
    <>
      <Hero />
      <Services />
      <News />
      <Gallery />
      <History />
      <Priests />
      <Pastoral />
      <Prayers />
      <Places />
      <Contact />
    </>
  );
}

function HomePage() {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, []);

  return <HomeContent />;
}

function SectionPage({ sectionId }: { sectionId: string }) {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const section = document.getElementById(sectionId);
      if (section) {
        section.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 150);

    return () => window.clearTimeout(timer);
  }, [sectionId]);

  return <HomeContent />;
}

function App() {
  return (
    <BrowserRouter>
      <MainLayout>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/services" element={<SectionPage sectionId="servicios" />} />
          <Route path="/services/guide-confession" element={<ConfessionGuide />} />
          <Route path="/choir-songs/:serviceHourId" element={<ChoirSongs />} />
          <Route path="/news" element={<SectionPage sectionId="noticias" />} />
          <Route path="/gallery" element={<SectionPage sectionId="galeria" />} />
          <Route path="/history" element={<SectionPage sectionId="historia" />} />
          <Route path="/priests" element={<SectionPage sectionId="parrocos" />} />
          <Route path="/pastoral" element={<SectionPage sectionId="pastoral" />} />
          <Route path="/pastoral/:groupSlug" element={<PastoralGroupPage />} />
          <Route path="/pastoral/:categorySlug/:groupSlug" element={<PastoralGroupPage />} />
          <Route path="/places" element={<SectionPage sectionId="lugares" />} />
          <Route path="/contact" element={<SectionPage sectionId="contacto" />} />
          <Route path="/prayers" element={<SectionPage sectionId="oraciones" />} />

          {/* Rutas Públicas de Cancionero y Esquemas */}
          <Route path="/songs" element={<SongsList />} />
          <Route path="/song/:id" element={<SongFullDetail />} />
          <Route path="/esquemas" element={<PublicSchemasList />} />
          <Route path="/schemas" element={<PublicSchemasList />} />
          <Route path="/esquema/:slug" element={<PublicSchemaDetail />} />
          <Route path="/schema/:slug" element={<PublicSchemaDetail />} />

          <Route path="/admin" element={<AdminDashboard />} />

          <Route element={<ProtectedRoute allowedRoles={["super_admin", "sacristia"]} />}>
            <Route path="/admin-intentions" element={<AdminIntentions />} />
            <Route path="/admin-intenciones" element={<AdminIntentions />} />
          </Route>

          <Route element={<ProtectedRoute allowedRoles={["super_admin", "coro"]} />}>
            <Route path="/admin-songs/new" element={<SongForm />} />
            <Route path="/admin-songs/edit/:id" element={<SongForm />} />
            <Route path="/admin-schemas" element={<SchemasList />} />
            <Route path="/admin-schemas/new" element={<SchemaForm />} />
            <Route path="/admin-schemas/edit/:slug" element={<SchemaForm />} />
            <Route path="/admin-schedules" element={<SchedulesManager />} />
            <Route path="/admin-groups" element={<PastoralGroupsManager />} />
          </Route>
        </Routes>
      </MainLayout>
    </BrowserRouter>
  );
}

export default App;
