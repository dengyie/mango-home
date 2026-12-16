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
      if (e.key === "Escape") onClose();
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
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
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

            <div className="mt-4 space-y-4 text-sm leading-relaxed text-[var(--atlas-ink-2)]">
              <p>
                从航天系统研究与亿级移动客户端架构出发，现专注于 AI Agent 编排控制面、多模态协议网关、分布式轻量基础设施以及高质感前端工程。
              </p>
              <p>
                这幅 <strong className="font-semibold text-[var(--atlas-ink)]">Digital Atlas</strong> 以脱敏地理拓扑的方式，串联起散落于全球边缘节点与自建集群之间的 16 个核心开源项目与在线系统。
              </p>

              <div className="grid grid-cols-1 gap-2 border-t border-[var(--atlas-line)] pt-4 sm:grid-cols-3">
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
                  href="https://share.mangoqwq.com/blog/"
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
