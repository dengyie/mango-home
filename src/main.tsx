import React from "react";
import { createRoot } from "react-dom/client";
import "./styles/app.css";
import { initTheme } from "./lib/theme";
import { AppErrorBoundary, PageLoadErrorCard } from "./components/AppErrorBoundary";

async function mountApp() {
  initTheme();
  const rootEl = document.getElementById("root");
  if (!rootEl) return;

  const root = createRoot(rootEl);
  try {
    const { App } = await import("./App");
    root.render(
      <React.StrictMode>
        <AppErrorBoundary>
          <App />
        </AppErrorBoundary>
      </React.StrictMode>
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "页面模块加载失败，请刷新重试";
    root.render(<PageLoadErrorCard message={message} />);
  }
}

void mountApp();
