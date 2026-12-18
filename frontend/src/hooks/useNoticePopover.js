import { useCallback, useRef } from "react";

export default function useNoticePopover() {
  const action = useRef(null);
  const cleanup = useRef(null);
  const ref = useCallback(root => {
    cleanup.current?.();
    cleanup.current = null;
    if (!root) return;
    const paper = root.querySelector(":scope > .MuiPopover-paper");
    if (!paper) return;
    let hadNotice = false;
    const update = () => {
      const hasNotice = Boolean(paper.querySelector(":scope > [data-workspace-toasts]")?.offsetHeight);
      if (hasNotice || hadNotice) action.current?.updatePosition();
      hadNotice = hasNotice;
    };
    // Host moves need a position update before animation-frame callbacks, which run before ResizeObserver.
    const content = new MutationObserver(update);
    content.observe(paper, { childList: true, subtree: true });
    const size = new ResizeObserver(update);
    size.observe(paper);
    cleanup.current = () => {
      content.disconnect();
      size.disconnect();
    };
  }, []);
  return { action, ref };
}
