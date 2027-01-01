import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router";
import AppLayout from "./ui/AppLayout";
import CatalogPage from "./ui/pages/CatalogPage";
import CharacterSheetPage from "./ui/pages/CharacterSheetPage";
import HomePage from "./ui/pages/HomePage";
import NewCharacterPage from "./ui/pages/NewCharacterPage";
import Placeholder from "./ui/pages/Placeholder";
import PrivacyPage from "./ui/pages/PrivacyPage";
import SettingsPage from "./ui/pages/SettingsPage";
import SubclassesPage from "./ui/pages/SubclassesPage";
import JoinPage from "./ui/pages/tables/JoinPage";
import TablePage from "./ui/pages/tables/TablePage";
import TablesPage from "./ui/pages/tables/TablesPage";
import AttributesTab from "./ui/pages/sheet/AttributesTab";
import CombatTab from "./ui/pages/sheet/CombatTab";
import DetailsTab from "./ui/pages/sheet/DetailsTab";
import FeatsTab from "./ui/pages/sheet/FeatsTab";
import InventoryTab from "./ui/pages/sheet/InventoryTab";
import NotesTab from "./ui/pages/sheet/NotesTab";
import ProgressTab from "./ui/pages/sheet/ProgressTab";
import SpellbookTab from "./ui/pages/sheet/SpellbookTab";
import SummaryTab from "./ui/pages/sheet/SummaryTab";

// El bestiario pesa ~0,5 MB: se descarga solo cuando alguien lo abre.
const BestiaryPage = lazy(() => import("./ui/pages/BestiaryPage"));

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<HomePage />} />
        <Route path="personaje/nuevo" element={<NewCharacterPage />} />

        <Route path="personaje/:id" element={<CharacterSheetPage />}>
          <Route index element={<Navigate to="resumen" replace />} />
          <Route path="resumen" element={<SummaryTab />} />
          <Route path="combate" element={<CombatTab />} />
          <Route path="datos" element={<DetailsTab />} />
          <Route path="atributos" element={<AttributesTab />} />
          <Route path="dotes" element={<FeatsTab />} />
          <Route path="inventario" element={<InventoryTab />} />
          <Route path="hechizos" element={<SpellbookTab />} />
          <Route path="progreso" element={<ProgressTab />} />
          <Route path="notas" element={<NotesTab />} />
        </Route>

        <Route path="mesas" element={<TablesPage />} />
        <Route path="mesa/:id" element={<TablePage />} />
        <Route path="unirse/:code" element={<JoinPage />} />
        <Route path="catalogo" element={<CatalogPage />} />
        <Route
          path="bestiario"
          element={
            <Suspense fallback={<p className="muted">Abriendo el bestiario…</p>}>
              <BestiaryPage />
            </Suspense>
          }
        />
        <Route path="subclases" element={<SubclassesPage />} />
        <Route path="ajustes" element={<SettingsPage />} />
        <Route path="privacidad" element={<PrivacyPage />} />
        <Route path="*" element={<Placeholder title="Página no encontrada" />} />
      </Route>
    </Routes>
  );
}
