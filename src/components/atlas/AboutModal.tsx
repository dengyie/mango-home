import React, { useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { UiIcon } from "../awesome-ui/UiIcon";

export interface AboutModalProps {
  open: boolean;
  onClose: () => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({ open, onClose }) => {
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (document.querySelector("[data-command-palette]")) return;
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="About Mango"
          data-about-modal
          className="fixed inset-0 z-[60] flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-[var(--atlas-ink)]/25 backdrop-blur-[2px]"
          />

          <motion.div
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.985 }}
            transition={{ duration: reducedMotion ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-lg rounded-xl border border-[var(--atlas-line-strong)] bg-[var(--atlas-bg-elevated)] p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--atlas-line)] pb-4">
              <div>
                <p className="font-atlas-mono text-[10px] uppercase tracking-[0.18em] text-[var(--atlas-gold-deep)]">
                  INDEPENDENT BUILDER · @DENGYIE
                </p>
                <h2 className="font-editorial-serif mt-1 text-2xl font-medium text-[var(--atlas-ink)]">
                  Mango Studio &amp; Systems
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close about dialog"
                className="inline-flex h-8 w-8 items-center justify-center rounded border border-[var(--atlas-line)] text-[var(--atlas-ink-2)] hover:border-[var(--atlas-ink)] hover:text-[var(--atlas-ink)]"
              >
                <UiIcon name="x" size={16} />
              </button>
            </div>

            <div className="mt-4 space-y-3.5 text-sm leading-relaxed text-[var(--atlas-ink-2)]">
              <p className="font-atlas-mono text-xs text-[var(--atlas-ink)]">
                learning, living, loving · 只写自己平时真正需要用的东西
              </p>
              <p>
                热衷折腾多协议 LLM 网关（<strong className="font-semibold text-[var(--atlas-ink)]">MangoApi / ZCodeHub / CNB2API</strong>）、零信任多机 Agent 控制面（<strong className="font-semibold text-[var(--atlas-ink)]">AgentFleet v6</strong>）、端到端加密跨端网络（<strong className="font-semibold text-[var(--atlas-ink)]">Tetherly / TetherPool / CfDoH</strong>）以及确定性跨平台自动化工具链。
              </p>
              <p>
                重度 Linux / VPS 自托管玩家与 Cloudflare 边缘计算实践者；这幅 <strong className="font-semibold text-[var(--atlas-ink)]">Living Atlas</strong> 以宋代水墨地理拓扑，串联起 GitHub 上 50+ 开源仓库中的 22 个代表性在线系统与核心基座。
              </p>

              <div className="grid grid-cols-3 gap-2 rounded-xl border border-[var(--atlas-line)] bg-[var(--atlas-bg)]/70 px-3 py-2.5 text-center">
                <div>
                  <p className="font-display-sans text-base font-bold text-[var(--atlas-ink)]">29.6k+</p>
                  <p className="font-atlas-mono text-[9.5px] uppercase tracking-wider text-[var(--atlas-ink-3)]">Contributions</p>
                </div>
                <div>
                  <p className="font-display-sans text-base font-bold text-[var(--atlas-ink)]">50+</p>
                  <p className="font-atlas-mono text-[9.5px] uppercase tracking-wider text-[var(--atlas-ink-3)]">Public Repos</p>
                </div>
                <div>
                  <p className="font-display-sans text-base font-bold text-[var(--atlas-ink)]">640+</p>
                  <p className="font-atlas-mono text-[9.5px] uppercase tracking-wider text-[var(--atlas-ink-3)]">GitHub Stars</p>
                </div>
              </div>

              <div className="font-atlas-mono flex flex-wrap gap-1.5 text-[10px] text-[var(--atlas-ink-2)]">
                {["Go", "Rust", "Python", "TypeScript", "Kotlin", "React / Vue", "CF Workers", "Playwright", "EasyTier"].map((tech) => (
                  <span key={tech} className="rounded border border-[var(--atlas-line)] bg-[var(--atlas-surface-solid)] px-2 py-0.5">
                    {tech}
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-2 border-t border-[var(--atlas-line)] pt-3.5 sm:grid-cols-3">
                <a
                  href="https://github.com/dengyie"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-atlas-mono flex items-center justify-between rounded border border-[var(--atlas-line)] bg-[var(--atlas-surface-solid)] px-3 py-2 text-[11px] text-[var(--atlas-ink)] hover:border-[var(--atlas-gold)]"
                >
                  <span>GITHUB</span>
                  <UiIcon name="external-link" size={11} />
                </a>
                <a
                  href="https://blog.mangoqwq.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-atlas-mono flex items-center justify-between rounded border border-[var(--atlas-line)] bg-[var(--atlas-surface-solid)] px-3 py-2 text-[11px] text-[var(--atlas-ink)] hover:border-[var(--atlas-gold)]"
                >
                  <span>BLOG</span>
                  <UiIcon name="external-link" size={11} />
                </a>
                <a
                  href="mailto:dengyietech@gmail.com"
                  className="font-atlas-mono flex items-center justify-between rounded border border-[var(--atlas-line)] bg-[var(--atlas-surface-solid)] px-3 py-2 text-[11px] text-[var(--atlas-ink)] hover:border-[var(--atlas-gold)]"
                >
                  <span>EMAIL</span>
                  <UiIcon name="mail" size={11} />
                </a>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default AboutModal;
