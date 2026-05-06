import { Navigate, Route, Routes } from "react-router-dom";
import { CollectionAnswersPage } from "./pages/CollectionAnswersPage";
import { CollectionDetailPage } from "./pages/CollectionDetailPage";
import { CollectionsPage } from "./pages/CollectionsPage";

export function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/collections" replace />} />
      <Route path="/collections" element={<CollectionsPage />} />
      <Route path="/collections/:slug" element={<CollectionDetailPage />} />
      <Route path="/collections/:slug/answers" element={<CollectionAnswersPage />} />
    </Routes>
  );
}
