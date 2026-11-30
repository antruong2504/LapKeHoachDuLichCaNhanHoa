export const showToast = (message, type = 'error') => {
  if (typeof window === 'undefined' || !message) return;
  window.dispatchEvent(
    new CustomEvent('tripmate:toast', {
      detail: {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        message: String(message),
        type,
      },
    })
  );
};

export const toast = {
  success: (message) => showToast(message, 'success'),
  error: (message) => showToast(message, 'error'),
  info: (message) => showToast(message, 'info'),
};

export default toast;
