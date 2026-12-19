// Full screen must be asked for straight after a click (tests open in full screen)
export const goFullScreen = () => {
    const el = document.documentElement;
    const fn = el.requestFullscreen || el.webkitRequestFullscreen;
    if (fn) {
        try {
            const p = fn.call(el);
            if (p && p.catch) p.catch(() => {});
        } catch {
            /* phone browsers may not allow it */
        }
    }
};
export const leaveFullScreen = () => {
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
};
