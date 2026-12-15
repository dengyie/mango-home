import React from "react";
import { AppErrorBoundary } from "./components/AppErrorBoundary";
import { HomePage } from "./pages/HomePage";

export const App: React.FC = () => (
  <AppErrorBoundary>
    <HomePage />
  </AppErrorBoundary>
);

export default App;
